"use client";
import { useCallback, useEffect, useState } from "react";
import type { Listing } from "@/lib/types";

const KEY = "automoto:personal";
const MAX = 300;
const listeners = new Set<(l: Listing[]) => void>();

/** Read imported listings straight from storage (for request bodies). */
export function readPersonal(): Listing[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}

function write(list: Listing[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX))); } catch { /* storage full or blocked */ }
  listeners.forEach((l) => l(list));
}

/** Listings imported for personal use; kept only in this browser. */
export function usePersonal() {
  const [items, setItems] = useState<Listing[]>([]);
  useEffect(() => { setItems(readPersonal()); listeners.add(setItems); return () => { listeners.delete(setItems); }; }, []);
  const add = useCallback((incoming: Listing[]) => {
    const current = readPersonal();
    const ids = new Set(current.map((l) => l.id));
    const fresh = incoming.filter((l) => !ids.has(l.id));
    write([...fresh, ...current]);
    return fresh.length;
  }, []);
  const remove = useCallback((id: string) => write(readPersonal().filter((l) => l.id !== id)), []);
  const clear = useCallback(() => write([]), []);
  return { items, add, remove, clear };
}
