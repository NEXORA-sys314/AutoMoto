"use client";
import { useEffect, useRef, useState } from "react";

export interface Turn { role: "user" | "assistant"; text: string }

const STARTERS = [
  "Family car, automatic, up to ₪120k",
  "Reliable hybrid for commuting, 2019+",
  "Small cheap city car under 60k",
  "מחפש טויוטה קורולה היברידית עד 100 אלף",
];

/** Minimal markdown: **bold**, _italic_, line breaks. Escapes HTML first. */
function render(text: string) {
  const esc = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return esc.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/(^|\s)_(.+?)_(?=\s|$)/g, "$1<em>$2</em>").replace(/\n/g, "<br/>");
}

export default function Chat({ turns, busy, onSend, onClose }: { turns: Turn[]; busy: boolean; onSend: (t: string) => void; onClose?: () => void }) {
  const [draft, setDraft] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [turns, busy]);
  const send = (t: string) => { if (!t.trim() || busy) return; onSend(t.trim()); setDraft(""); };
  return (
    <section className="chat">
      <header className="chat__head">
        <div><strong>AutoMoto assistant</strong><p className="muted">Tell me what you need — I'll find the match.</p></div>
        {onClose && <button className="icon" onClick={onClose} aria-label="Close chat">✕</button>}
      </header>
      <div className="chat__log">
        {turns.length === 0 && (
          <div className="starters">
            <p className="muted">Try:</p>
            {STARTERS.map((s) => <button key={s} onClick={() => send(s)} dir="auto">{s}</button>)}
          </div>
        )}
        {turns.map((t, i) => (
          <div key={i} className={`msg msg--${t.role}`} dir="auto" dangerouslySetInnerHTML={{ __html: render(t.text) }} />
        ))}
        {busy && <div className="msg msg--assistant typing"><span /><span /><span /></div>}
        <div ref={end} />
      </div>
      <form className="chat__input" onSubmit={(e) => { e.preventDefault(); send(draft); }}>
        <input dir="auto" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="e.g. SUV for 5, automatic, up to 150k" />
        <button disabled={busy || !draft.trim()}>Send</button>
      </form>
    </section>
  );
}
