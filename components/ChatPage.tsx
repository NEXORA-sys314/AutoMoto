"use client";
import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import DealCard from "./DealCard";
import ChatView from "./chat/ChatView";
import { useChat } from "./chat/useChat";
import { Logo, X } from "./Icons";
import { describePrefsHe } from "./prefsText";

export default function ChatPage({ q }: { q?: string }) {
  const chat = useChat();
  const sentQ = useRef(false);
  useEffect(() => {
    if (q && !sentQ.current) { sentQ.current = true; chat.send(q); }
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const summary = describePrefsHe(chat.prefs);
  const router = useRouter();
  const close = useCallback(() => {
    let internal = false;
    try { internal = !!document.referrer && new URL(document.referrer).origin === window.location.origin; } catch { /* ignore */ }
    if (internal && window.history.length > 1) router.back(); else router.push("/");
  }, [router]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  return (
    <div className="container chat-page">
      <section className="chat-main" aria-label="שיחה עם העוזר">
        <header className="chat-main__head">
          <span className="chat-panel__avatar"><Logo /></span>
          <div><strong>העוזר החכם של AutoMoto</strong><span><i className="online" /> מבוסס AI · מכיר כל מודעה במערכת</span></div>
          <div className="chat-main__actions">
            {chat.turns.length > 0 && <button className="btn btn--ghost btn--sm" onClick={chat.reset}>שיחה חדשה</button>}
            <button className="chat-close" onClick={close} aria-label="סגירת הצ׳אט"><X size={16} /> סגירה</button>
          </div>
        </header>
        <ChatView large turns={chat.turns} busy={chat.busy} onSend={chat.send}
          intro={<p><strong>שלום! אני כאן כדי למצוא לכם את העסקה הנכונה.</strong><br />ספרו לי על התקציב, על מה שהרכב צריך לעשות בשבילכם ועל מה שחשוב לכם. אשאל רק את מה שבאמת צריך, אחפש בכל המודעות ואסביר למה כל רכב שווה בדיקה.</p>} />
      </section>
      <aside className="chat-side" aria-label="התוצאות">
        <div className="chat-side__head">
          <h2>{chat.latest.length ? "הרכבים שהעוזר מצא" : "מה העוזר יודע לעשות"}</h2>
          {summary && <p>מחפשים: {summary}</p>}
        </div>
        {chat.latest.length > 0 ? (
          <div className="chat-side__grid">{chat.latest.map((s) => <DealCard key={s.listing.id} s={s} />)}</div>
        ) : (
          <ul className="capabilities">
            <li><b>מבין שפה חופשית</b>“משהו גדול לילדים, לא יקר באחזקה” מספיק.</li>
            <li><b>משווה לשווי שוק</b>כל רכב מגיע עם הערכת מחיר ופער באחוזים.</li>
            <li><b>מסביר ומזהיר</b>קילומטראז׳ חריג, הרבה ידיים, מחיר מעל השוק.</li>
            <li><b>עוזר במשא ומתן</b>כמה כדאי להציע ומה לבדוק לפני קנייה.</li>
          </ul>
        )}
        <Link href="/search" className="link-arrow" style={{ marginTop: 16 }}>מעדיפים לסנן לבד? לחיפוש המתקדם</Link>
      </aside>
    </div>
  );
}
