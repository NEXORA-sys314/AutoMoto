"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import AgentChat from "./AgentChat";

/** The assistant on every dealer screen: a floating button that opens the chat over the page. */
export default function AgentBubble({ demo }: { demo: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      {open && (
        <section className="agent-pop" role="dialog" aria-label="העוזר של AutoMoto">
          <header className="agent-pop__head">
            <strong>✦ העוזר</strong>
            <Link href="/dealer/agent" className="textlink" onClick={() => setOpen(false)}>מסך מלא</Link>
            <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="סגירה">✕</button>
          </header>
          <AgentChat demo={demo} onNavigate={() => setOpen(false)} />
        </section>
      )}
      <button type="button" className={`agent-fab ${open ? "on" : ""}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? "סגירת העוזר" : "פתיחת העוזר"}>
        {open ? "✕" : <><span aria-hidden>✦</span> העוזר</>}
      </button>
    </>
  );
}
