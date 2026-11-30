"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Preferences, ScoredListing } from "@/lib/types";
import { readPersonal } from "../usePersonal";
import { readShowDemo } from "../useShowDemo";

export interface Turn { role: "user" | "assistant"; text: string; listings?: ScoredListing[] }
export interface ChatResult { reply: string; preferences: Preferences; listings: ScoredListing[]; mode: "claude" | "fallback" }

const KEY = "automoto:chat";

/** Shared chat state: conversation, preferences, sending. Persists per tab. */
export function useChat(initialPrefs: Preferences = {}, onResult?: (r: ChatResult) => void) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [prefs, setPrefs] = useState<Preferences>(initialPrefs);
  const [latest, setLatest] = useState<ScoredListing[]>([]);
  const turnsRef = useRef<Turn[]>([]);
  const busyRef = useRef(false);
  const prefsRef = useRef(prefs);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  // Restore the conversation when moving between pages in the same tab.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
      if (saved?.turns?.length && !turnsRef.current.length) {
        turnsRef.current = saved.turns; setTurns(saved.turns);
        if (saved.prefs && !Object.keys(initialPrefs).length) { prefsRef.current = saved.prefs; setPrefs(saved.prefs); }
        const last = [...saved.turns].reverse().find((t: Turn) => t.listings?.length);
        if (last) setLatest(last.listings);
      }
    } catch { /* storage unavailable */ }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const updatePrefs = useCallback((p: Preferences) => { prefsRef.current = p; setPrefs(p); }, []);

  const send = useCallback(async (text: string) => {
    const t = text.trim();
    if (!t || busyRef.current) return;
    const next: Turn[] = [...turnsRef.current, { role: "user", text: t }];
    turnsRef.current = next; setTurns(next);
    busyRef.current = true; setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ history: next.map(({ role, text }) => ({ role, text })), preferences: prefsRef.current, personal: readPersonal(), includeDemo: readShowDemo() }),
      });
      const data = (await res.json()) as ChatResult & { error?: string };
      if (!res.ok) throw new Error(data.error);
      const done: Turn[] = [...next, { role: "assistant", text: data.reply, listings: data.listings?.slice(0, 3) }];
      turnsRef.current = done; setTurns(done);
      updatePrefs(data.preferences ?? prefsRef.current);
      setLatest(data.listings ?? []);
      onResultRef.current?.(data);
      try { sessionStorage.setItem(KEY, JSON.stringify({ turns: done.slice(-30), prefs: data.preferences })); } catch { /* ignore */ }
    } catch {
      const failed: Turn[] = [...next, { role: "assistant", text: "אופס, משהו השתבש. נסו שוב בעוד רגע." }];
      turnsRef.current = failed; setTurns(failed);
    } finally { busyRef.current = false; setBusy(false); }
  }, [updatePrefs]);

  const reset = useCallback(() => {
    turnsRef.current = []; setTurns([]); setLatest([]);
    try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
  }, []);

  return { turns, busy, prefs, latest, send, reset, setPrefs: updatePrefs };
}
