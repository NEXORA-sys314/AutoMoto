"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ScoredListing } from "@/lib/types";
import { ils, kmFmt, makeHe } from "@/lib/i18n";
import { listingImage } from "@/lib/images";
import CarImage from "../CarImage";
import { Send } from "../Icons";
import type { Turn } from "./useChat";

export const STARTERS = [
  "רכב משפחתי אוטומטי עד 120 אלף",
  "היברידי אמין לנסיעות לעבודה, 2019 ומעלה",
  "רכב קטן וזול לעיר עד 60 אלף",
  "מה העסקה הכי טובה עכשיו על טויוטה קורולה?",
];

/** Escape, then a little markdown: **bold**, _italic_, bullets, line breaks. */
function render(text: string) {
  const esc = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return esc
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|\s)_(.+?)_(?=\s|$)/g, "$1<em>$2</em>")
    .replace(/^[-*] /gm, "• ")
    .replace(/\n/g, "<br/>");
}

function MiniCard({ s }: { s: ScoredListing }) {
  const l = s.listing;
  const save = Math.round((1 - l.price / s.market.estimate) * 100);
  const mine = l.id.startsWith("mine-");
  const Tag = mine ? "a" : Link;
  return (
    <Tag href={mine ? l.sourceUrl ?? "#" : `/car/${l.id}`} {...(mine ? { target: "_blank", rel: "noreferrer" } : {})} className="mini-car">
      <span className="mini-car__img"><CarImage src={listingImage(l, 300)} alt="" /></span>
      <span className="mini-car__body">
        <strong>{makeHe(l.make)} {l.model} {l.year}</strong>
        <span className="mini-car__meta num">{kmFmt(l.km)}{l.hand ? ` · יד ${l.hand}` : ""}</span>
        <span className="mini-car__price"><b className="num">{ils(l.price)}</b>{save >= 1 && <em>{save}%−</em>}</span>
      </span>
    </Tag>
  );
}

export default function ChatView({ turns, busy, onSend, intro, large = false }: {
  turns: Turn[]; busy: boolean; onSend: (t: string) => void; intro?: React.ReactNode; large?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  // Scroll only the conversation itself, never the page behind it.
  useEffect(() => { const el = log.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" }); }, [turns, busy]);
  useEffect(() => { input.current?.focus({ preventScroll: true }); }, []);
  const send = (t: string) => { if (!t.trim() || busy) return; onSend(t); setDraft(""); };

  return (
    <>
      <div ref={log} className={`chat-log ${large ? "chat-log--large" : ""}`} aria-live="polite">
        {turns.length === 0 && (
          <div className="starters">
            {intro ?? <p>היי! אני עוזר לכם למצוא את הרכב הנכון במחיר הנכון. ספרו לי מה אתם מחפשים, או התחילו מכאן:</p>}
            {STARTERS.map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}
          </div>
        )}
        {turns.map((t, i) => {
          if (t.role === "divider") {
            return <div key={i} className={`chat-divider chat-divider--${t.kind ?? "change"}`} role="separator"><span>{t.text}</span></div>;
          }
          const working = t.role === "assistant" && t.streaming;
          return (
            <div key={i} className={`turn turn--${t.role}`}>
              {working && !!t.steps?.length && (
                <ol className="chat-steps" aria-label="התקדמות">
                  {t.steps.map((st, j) => <li key={j} className={j === t.steps!.length - 1 && !t.text ? "is-active" : "is-done"}>{st}</li>)}
                </ol>
              )}
              {working && !t.text && !t.steps?.length && <div className="msg msg--assistant typing" aria-label="העוזר חושב"><span /><span /><span /></div>}
              {t.text && <div className={`msg msg--${t.role} ${working ? "is-streaming" : ""}`} dir="auto" dangerouslySetInnerHTML={{ __html: render(t.text) }} />}
              {t.listings && t.listings.length > 0 && (
                <div className="mini-cars">{t.listings.map((s, j) => <div key={s.listing.id} className="mini-car-wrap" style={{ animationDelay: `${j * 180}ms` }}><MiniCard s={s} /></div>)}</div>
              )}
            </div>
          );
        })}
      </div>
      <form className="chat-input" onSubmit={(e) => { e.preventDefault(); send(draft); }}>
        <input ref={input} dir="auto" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="כתבו מה אתם מחפשים…" aria-label="הודעה לעוזר" maxLength={1000} />
        <button className="btn btn--primary" disabled={busy || !draft.trim()} aria-label="שליחה"><Send /></button>
      </form>
    </>
  );
}
