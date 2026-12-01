"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Listing, ScoredListing } from "@/lib/types";
import DealCard from "./DealCard";
import SyncPanel from "./SyncPanel";
import { readPersonal, usePersonal } from "./usePersonal";

type Status = { kind: "idle" | "busy" | "ok" | "err"; msg?: string };

const PLATFORMS = [
  { name: "יד2", how: "עמוד תוצאות חיפוש או מודעה בודדת. גללו כדי לטעון עוד מודעות." },
  { name: "Facebook Marketplace", how: "חפשו רכבים ב־Marketplace או פתחו קבוצת רכב, גללו, ולחצו על הכפתור." },
  { name: "וואטסאפ ווב", how: "ב־web.whatsapp.com פתחו קבוצת רכבים, גללו למעלה כדי לטעון הודעות, ולחצו." },
  { name: "טלגרם", how: "ב־web.telegram.org פתחו ערוץ או קבוצת רכבים ולחצו. הודעות שאינן מכירה מסוננות." },
  { name: "אתרי מגרשים ולוחות", how: "כל אתר של סוחר, יבואן או לוח מודעות: עמוד המלאי או מודעה בודדת." },
];

function bookmarkletCode(origin: string) {
  return `javascript:(function(){var o='${origin}';var w=window.open(o+'/sell?via=bookmark#import','automoto_import');if(!w){alert('יש לאפשר חלונות קופצים');return;}var m=document.querySelector('meta[property="og:image"]');var d={type:'automoto-import',url:location.href,title:document.title,image:m?m.content:'',text:document.body.innerText.slice(0,60000)};var n=0;var t=setInterval(function(){try{w.postMessage(d,o)}catch(e){}if(++n>40)clearInterval(t)},500);window.addEventListener('message',function(e){if(e.origin===o&&e.data==='automoto-ack')clearInterval(t)});})();`;
}

export default function ImportTool() {
  const { items, add, clear } = usePersonal();
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [scored, setScored] = useState<ScoredListing[]>([]);
  const bm = useRef<HTMLAnchorElement>(null);
  const seen = useRef(new Set<string>());

  // React blocks javascript: URLs in JSX, so set the bookmarklet href directly.
  useEffect(() => { bm.current?.setAttribute("href", bookmarkletCode(window.location.origin)); }, []);

  const runImport = useCallback(async (pageText: string, pageUrl?: string, image?: string) => {
    setStatus({ kind: "busy", msg: "קורא את העמוד ומזהה מודעות…" });
    try {
      const res = await fetch("/api/import", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: pageText, url: pageUrl, image }) });
      const data = (await res.json()) as { listings?: Listing[]; error?: string; host?: string };
      if (!res.ok) throw new Error(data.error);
      const found = data.listings ?? [];
      const added = add(found);
      setStatus(found.length
        ? { kind: "ok", msg: `נמצאו ${found.length} מודעות${data.host ? ` ב־${data.host}` : ""}, ${added} חדשות נוספו לרשימה שלך.` }
        : { kind: "err", msg: "לא זוהו מודעות רכב בעמוד. ודאו שאתם בעמוד תוצאות או מודעה, וגללו כדי לטעון מודעות." });
    } catch (e) {
      setStatus({ kind: "err", msg: e instanceof Error && e.message ? e.message : "הייבוא נכשל, נסו שוב." });
    }
  }, [add]);

  // Receive pages sent by the bookmarklet.
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      const d = e.data as { type?: string; text?: string; url?: string; image?: string };
      if (d?.type !== "automoto-import" || typeof d.text !== "string") return;
      (e.source as Window | null)?.postMessage("automoto-ack", e.origin);
      const key = `${d.url}|${d.text.length}|${d.text.slice(0, 200)}`;
      if (seen.current.has(key)) return;
      seen.current.add(key);
      runImport(d.text, d.url, typeof d.image === "string" ? d.image : undefined);
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [runImport]);

  // Score imported listings against the market.
  useEffect(() => {
    if (!items.length) { setScored([]); return; }
    fetch("/api/listings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ preferences: {}, limit: 100, personal: readPersonal() }) })
      .then((r) => r.json())
      .then((d: { results: ScoredListing[] }) => setScored(d.results.filter((s) => s.listing.id.startsWith("mine-"))))
      .catch(() => setScored([]));
  }, [items]);

  return (
    <div className="container import">
      <section aria-labelledby="platforms-h">
        <h2 id="platforms-h" className="import__h">עובד בכל אתר שבו מוכרים רכבים</h2>
        <div className="platforms">
          {PLATFORMS.map((p) => (
            <div key={p.name} className="platform">
              <strong>{p.name}</strong>
              <span>{p.how}</span>
            </div>
          ))}
        </div>
      </section>
      <div className="import__grid">
        <section className="import-card">
          <span className="import-card__n">1</span>
          <h2>כפתור ייבוא בדפדפן</h2>
          <p>גררו את הכפתור הכתום לסרגל הסימניות. בכל אתר שמציג רכבים למכירה, לחצו עליו, והמודעות שעל המסך ייכנסו ל־AutoMoto עם הערכת שווי.</p>
          <a ref={bm} className="btn btn--primary bookmarklet" href="#" onClick={(e) => { e.preventDefault(); setStatus({ kind: "err", msg: "אל תלחצו כאן. גררו את הכפתור לסרגל הסימניות, ולחצו עליו כשאתם באתר עם רכבים." }); }} draggable>
            ➜ ייבוא ל־AutoMoto
          </a>
          <ul className="import-tips">
            <li>לא רואים את סרגל הסימניות? <b>Ctrl+Shift+B</b> (ב־Mac: <b>⌘+Shift+B</b>).</li>
            <li>בעמוד תוצאות, גללו קודם למטה כדי לטעון יותר מודעות.</li>
            <li>אם הדפדפן חוסם חלון קופץ, אשרו אותו פעם אחת.</li>
          </ul>
        </section>
        <section className="import-card">
          <span className="import-card__n">2</span>
          <h2>או: העתק־הדבק</h2>
          <p>בכל אתר או צ׳אט מסמנים הכול (<b>Ctrl+A</b>), מעתיקים (<b>Ctrl+C</b>) ומדביקים כאן. בטלפון אפשר להעתיק גם הודעה בודדת מקבוצת וואטסאפ.</p>
          <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) runImport(text, url || undefined); }} className="import-form">
            <textarea dir="auto" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="הדביקו כאן את תוכן העמוד…" />
            <input type="url" dir="ltr" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="קישור לעמוד (לא חובה)" />
            <button className="btn btn--dark" disabled={!text.trim() || status.kind === "busy"}>ייבוא</button>
          </form>
        </section>
      </div>

      {status.msg && (
        <div role="status" className={`import-status import-status--${status.kind}`}>
          {status.kind === "busy" && <span className="spinner" aria-hidden />}{status.msg}
        </div>
      )}

      <SyncPanel />

      <section className="import-results">
        <div className="results-bar">
          <div>
            <h2>הרכבים שייבאתם ({items.length})</h2>
            <p style={{ margin: 0, color: "var(--ink-3)", fontSize: 14 }}>מסונכרנים בין המכשירים שלך, ומופיעים גם בחיפוש ובשיחה עם העוזר החכם.</p>
          </div>
          {items.length > 0 && <button className="btn btn--ghost btn--sm" onClick={() => { if (confirm("למחוק את כל הרכבים שייבאתם?")) clear(); }}>מחיקת הכול</button>}
        </div>
        {scored.length > 0
          ? <div className="results-grid">{scored.map((s) => <DealCard key={s.listing.id} s={s} />)}</div>
          : <div className="empty-state"><h3>עדיין לא ייבאתם רכבים</h3><p>השתמשו בכפתור או בהעתק־הדבק למעלה.</p></div>}
      </section>
    </div>
  );
}
