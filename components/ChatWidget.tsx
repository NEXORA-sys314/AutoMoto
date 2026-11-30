"use client";
import { useEffect, useRef, useState } from "react";
import type { Preferences, ScoredListing } from "@/lib/types";
import { Chat, Logo, Send, X } from "./Icons";

interface Turn { role: "user" | "assistant"; text: string }
export interface ChatResult { reply: string; preferences: Preferences; listings: ScoredListing[] }

const STARTERS = [
  "רכב משפחתי אוטומטי עד 120 אלף",
  "היברידי אמין לנסיעות לעבודה, 2019 ומעלה",
  "רכב קטן וזול לעיר עד 60 אלף",
  "מה העסקה הכי טובה עכשיו על טויוטה קורולה?",
];

function render(text: string) {
  const esc = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return esc.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/(^|\s)_(.+?)_(?=\s|$)/g, "$1<em>$2</em>").replace(/\n/g, "<br/>");
}

export default function ChatWidget({ prefs = {}, onResult, initialOpen = false, prompt }: {
  prefs?: Preferences; onResult?: (r: ChatResult) => void; initialOpen?: boolean; prompt?: { text: string; nonce: number } | null;
}) {
  const [open, setOpen] = useState(initialOpen);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");
  const [current, setCurrent] = useState<Preferences>(prefs);
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { setCurrent(prefs); }, [prefs]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [turns, busy]);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  useEffect(() => { if (prompt) { setOpen(true); send(prompt.text); } }, [prompt?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  async function send(text: string) {
    if (!text.trim() || busy) return;
    const next: Turn[] = [...turns, { role: "user", text: text.trim() }];
    setTurns(next); setDraft(""); setBusy(true);
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ history: next, preferences: current }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setTurns([...next, { role: "assistant", text: data.reply }]);
      setCurrent(data.preferences ?? current);
      onResult?.(data);
    } catch {
      setTurns([...next, { role: "assistant", text: "אופס, משהו השתבש. נסו שוב בעוד רגע." }]);
    } finally { setBusy(false); }
  }

  if (!open) {
    return <button className="chat-fab" onClick={() => setOpen(true)}><span className="dot" /> <Chat /> העוזר החכם</button>;
  }
  return (
    <section className="chat-panel" role="dialog" aria-label="צ׳אט עם העוזר החכם">
      <header className="chat-panel__head">
        <span className="chat-panel__avatar"><Logo /></span>
        <div><strong>העוזר של AutoMoto</strong><span>ספרו מה אתם צריכים — אמצא את ההתאמה</span></div>
        <button className="chat-panel__close" onClick={() => setOpen(false)} aria-label="סגירה"><X /></button>
      </header>
      <div className="chat-log" aria-live="polite">
        {turns.length === 0 && (
          <div className="starters">
            <p>היי! אני עוזר לכם למצוא את הרכב הנכון במחיר הנכון. אפשר להתחיל ככה:</p>
            {STARTERS.map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}
          </div>
        )}
        {turns.map((t, i) => <div key={i} className={`msg msg--${t.role}`} dir="auto" dangerouslySetInnerHTML={{ __html: render(t.text) }} />)}
        {busy && <div className="msg msg--assistant typing" aria-label="מקליד"><span /><span /><span /></div>}
        <div ref={end} />
      </div>
      <form className="chat-input" onSubmit={(e) => { e.preventDefault(); send(draft); }}>
        <input ref={input} dir="auto" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="לדוגמה: SUV ל־5, אוטומטי, עד 150 אלף" aria-label="הודעה" />
        <button className="btn btn--primary" disabled={busy || !draft.trim()} aria-label="שליחה"><Send /></button>
      </form>
    </section>
  );
}
