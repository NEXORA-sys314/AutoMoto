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
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [turns, busy]);
  useEffect(() => { input.current?.focus(); }, []);
  const send = (t: string) => { if (!t.trim() || busy) return; onSend(t); setDraft(""); };

  return (
    <>
      <div className={`chat-log ${large ? "chat-log--large" : ""}`} aria-live="polite">
        {turns.length === 0 && (
          <div className="starters">
            {intro ?? <p>היי! אני עוזר לכם למצוא את הרכב הנכון במחיר הנכון. ספרו לי מה אתם מחפשים, או התחילו מכאן:</p>}
            {STARTERS.map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}
          </div>
        )}
        {turns.map((t, i) => (
          <div key={i} className={`turn turn--${t.role}`}>
            <div className={`msg msg--${t.role}`} dir="auto" dangerouslySetInnerHTML={{ __html: render(t.text) }} />
            {t.listings && t.listings.length > 0 && (
              <div className="mini-cars">{t.listings.map((s) => <MiniCard key={s.listing.id} s={s} />)}</div>
            )}
          </div>
        ))}
        {busy && <div className="msg msg--assistant typing" aria-label="העוזר מקליד"><span /><span /><span /></div>}
        <div ref={end} />
      </div>
      <form className="chat-input" onSubmit={(e) => { e.preventDefault(); send(draft); }}>
        <input ref={input} dir="auto" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="כתבו מה אתם מחפשים…" aria-label="הודעה לעוזר" maxLength={1000} />
        <button className="btn btn--primary" disabled={busy || !draft.trim()} aria-label="שליחה"><Send /></button>
      </form>
    </>
  );
}
