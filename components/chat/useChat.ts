"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Preferences, ScoredListing } from "@/lib/types";
import { readPersonal } from "../usePersonal";
import { readShowDemo } from "../useShowDemo";
import { describePrefsHe } from "../prefsText";

/**
 * A chat turn. "divider" separates searches: kind "new" starts a fresh conversation
 * (earlier turns stay visible but are no longer sent), "change" marks changed criteria.
 */
export interface Turn {
  role: "user" | "assistant" | "divider";
  text: string;
  listings?: ScoredListing[];
  kind?: "new" | "change";
  /** Live progress steps while the assistant works. */
  steps?: string[];
  streaming?: boolean;
}
export interface ChatResult { reply: string; preferences: Preferences; listings: ScoredListing[]; mode: "claude" | "fallback" }

type ChatEvent =
  | { t: "status"; text: string }
  | { t: "text"; delta: string }
  | { t: "reset" }
  | { t: "prefs"; preferences: Preferences }
  | { t: "done"; result: ChatResult };

const KEY = "automoto:chat";
const sig = (p: Preferences) => describePrefsHe(p);

/** Turns since the last "new conversation" divider. */
function currentSegment(turns: Turn[]): Turn[] {
  let start = 0;
  turns.forEach((t, i) => { if (t.role === "divider" && t.kind === "new") start = i + 1; });
  return turns.slice(start);
}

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

  const commit = useCallback((next: Turn[]) => { turnsRef.current = next; setTurns(next); }, []);
  const persist = useCallback(() => {
    try { sessionStorage.setItem(KEY, JSON.stringify({ turns: turnsRef.current.slice(-40), prefs: prefsRef.current })); } catch { /* ignore */ }
  }, []);

  // Restore the conversation when moving between pages in the same tab.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
      if (saved?.turns?.length && !turnsRef.current.length) {
        commit((saved.turns as Turn[]).map((t) => ({ ...t, streaming: false })));
        if (saved.prefs && !Object.keys(initialPrefs).length) { prefsRef.current = saved.prefs; setPrefs(saved.prefs); }
        const last = [...currentSegment(saved.turns)].reverse().find((t: Turn) => t.listings?.length);
        if (last?.listings) setLatest(last.listings);
      }
    } catch { /* storage unavailable */ }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const updatePrefs = useCallback((p: Preferences) => { prefsRef.current = p; setPrefs(p); }, []);

  const send = useCallback(async (text: string) => {
    const t = text.trim();
    if (!t || busyRef.current) return;
    const before = sig(prefsRef.current);
    const hadResults = currentSegment(turnsRef.current).some((x) => x.listings?.length);
    commit([...turnsRef.current, { role: "user", text: t }, { role: "assistant", text: "", steps: [], streaming: true }]);
    busyRef.current = true; setBusy(true);

    // Update the in-progress assistant turn (always the last one).
    const patch = (fn: (a: Turn) => Turn) => {
      const all = turnsRef.current.slice();
      all[all.length - 1] = fn(all[all.length - 1]);
      commit(all);
    };
    let dividerAdded = false;
    const markChange = (p: Preferences) => {
      const after = sig(p);
      if (dividerAdded || !hadResults || !after || after === before) return;
      dividerAdded = true;
      // Insert the divider just before the user's message that changed the search.
      const all = turnsRef.current.slice();
      all.splice(all.length - 2, 0, { role: "divider", kind: "change", text: `חיפוש חדש: ${after}` });
      commit(all);
    };

    try {
      const history = currentSegment(turnsRef.current)
        .filter((x) => (x.role === "user" || x.role === "assistant") && x.text && !x.streaming)
        .map(({ role, text }) => ({ role, text }));
      const res = await fetch("/api/chat", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ history, preferences: prefsRef.current, personal: readPersonal(), includeDemo: readShowDemo() }),
      });
      if (!res.ok || !res.body) throw new Error(String(res.status));

      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      let result: ChatResult | null = null;
      const handle = (e: ChatEvent) => {
        switch (e.t) {
          case "status": patch((a) => ({ ...a, steps: [...(a.steps ?? []), e.text].slice(-4) })); break;
          case "text": patch((a) => ({ ...a, text: a.text + e.delta })); break;
          case "reset": patch((a) => ({ ...a, text: "" })); break;
          case "prefs": markChange(e.preferences); break;
          case "done": result = e.result; break;
        }
      };
      for (;;) {
        const { value, done } = await reader.read();
        if (value) buf += dec.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
          if (line) { try { handle(JSON.parse(line) as ChatEvent); } catch { /* skip malformed line */ } }
        }
        if (done) break;
      }
      if (!result) throw new Error("stream ended early");
      const r: ChatResult = result;
      markChange(r.preferences ?? prefsRef.current);
      patch((a) => ({ role: "assistant", text: r.reply, listings: r.listings?.slice(0, 3), steps: a.steps, streaming: false }));
      updatePrefs(r.preferences ?? prefsRef.current);
      setLatest(r.listings ?? []);
      onResultRef.current?.(r);
    } catch {
      patch(() => ({ role: "assistant", text: "אופס, משהו השתבש. נסו שוב בעוד רגע.", streaming: false }));
    } finally {
      busyRef.current = false; setBusy(false);
      persist();
    }
  }, [commit, persist, updatePrefs]);

  /** Start a new conversation: earlier messages stay above a divider but are no longer sent. */
  const reset = useCallback(() => {
    if (busyRef.current) return;
    const cur = turnsRef.current;
    if (cur.length && !(cur[cur.length - 1].role === "divider" && cur[cur.length - 1].kind === "new")) {
      commit([...cur, { role: "divider", kind: "new", text: "שיחה חדשה" }]);
    }
    setLatest([]);
    updatePrefs({});
    persist();
  }, [commit, persist, updatePrefs]);

  return { turns, busy, prefs, latest, send, reset, setPrefs: updatePrefs };
}
