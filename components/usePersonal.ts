"use client";
import { useCallback, useEffect, useState } from "react";
import type { Listing } from "@/lib/types";

const KEY = "automoto:personal";
const CODE_KEY = "automoto:sync";
const MAX = 300;

export type SyncState = "off" | "syncing" | "synced" | "error" | "unavailable";

type Snapshot = { items: Listing[]; code: string | null; sync: SyncState };
const listeners = new Set<(s: Snapshot) => void>();
let syncState: SyncState = "off";
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let pulled = false;

const safeGet = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const safeSet = (k: string, v: string | null) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* blocked */ } };

/** Read imported listings straight from storage (for request bodies). */
export function readPersonal(): Listing[] {
  try { const v = JSON.parse(safeGet(KEY) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}
export const readSyncCode = () => safeGet(CODE_KEY);

function snapshot(): Snapshot { return { items: readPersonal(), code: readSyncCode(), sync: syncState }; }
function emit() { const s = snapshot(); listeners.forEach((l) => l(s)); }
function setSync(s: SyncState) { syncState = s; emit(); }

function newCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

async function push() {
  const code = readSyncCode();
  if (!code) return;
  setSync("syncing");
  try {
    const res = await fetch("/api/sync", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, listings: readPersonal() }) });
    if (res.status === 503) return setSync("unavailable");
    setSync(res.ok ? "synced" : "error");
  } catch { setSync("error"); }
}

function schedulePush() {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(push, 600);
}

function writeLocal(list: Listing[]) {
  safeSet(KEY, JSON.stringify(list.slice(0, MAX)));
  emit();
}

function merge(a: Listing[], b: Listing[]): Listing[] {
  const seen = new Set<string>();
  return [...a, ...b].filter((l) => (seen.has(l.id) ? false : (seen.add(l.id), true))).slice(0, MAX);
}

/**
 * Pull the cloud copy. The cloud is the source of truth once a device is
 * linked; `mergeLocal` keeps this device's items too (used when linking).
 */
export async function pullSync(mergeLocal = false) {
  const code = readSyncCode();
  if (!code) return;
  setSync("syncing");
  try {
    const res = await fetch(`/api/sync?code=${encodeURIComponent(code)}`, { cache: "no-store" });
    if (res.status === 503) return setSync("unavailable");
    if (!res.ok) return setSync("error");
    const data = (await res.json()) as { listings: Listing[]; updatedAt: string | null };
    const local = readPersonal();
    if (!data.updatedAt) {
      // Nothing in the cloud yet: upload what this device has.
      if (local.length) await push(); else setSync("synced");
      return;
    }
    const next = mergeLocal ? merge(data.listings, local) : data.listings;
    writeLocal(next);
    if (mergeLocal && next.length !== data.listings.length) await push(); else setSync("synced");
  } catch { setSync("error"); }
}

/** Link this device to an existing sync code (from a link or QR code). */
export async function linkDevice(code: string) {
  if (!/^[A-Za-z0-9]{20,64}$/.test(code)) return false;
  safeSet(CODE_KEY, code);
  await pullSync(true);
  return true;
}

/** Run once per page load: pick up changes made on other devices. */
export function bootSync() {
  if (pulled) return;
  pulled = true;
  if (readSyncCode()) pullSync();
}

/** Listings imported for personal use, synced across the user's devices. */
export function usePersonal() {
  const [state, setState] = useState<Snapshot>({ items: [], code: null, sync: "off" });
  useEffect(() => {
    setState(snapshot());
    listeners.add(setState);
    return () => { listeners.delete(setState); };
  }, []);

  const add = useCallback((incoming: Listing[]) => {
    const current = readPersonal();
    const ids = new Set(current.map((l) => l.id));
    const fresh = incoming.filter((l) => !ids.has(l.id));
    writeLocal([...fresh, ...current]);
    if (!readSyncCode()) safeSet(CODE_KEY, newCode()); // turn sync on with the first import
    schedulePush();
    return fresh.length;
  }, []);
  const remove = useCallback((id: string) => { writeLocal(readPersonal().filter((l) => l.id !== id)); schedulePush(); }, []);
  const clear = useCallback(() => { writeLocal([]); schedulePush(); }, []);
  const disconnect = useCallback(() => { safeSet(CODE_KEY, null); setSync("off"); }, []);

  return { ...state, add, remove, clear, disconnect };
}
