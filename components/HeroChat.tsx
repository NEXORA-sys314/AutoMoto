"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo, Send } from "./Icons";

const CHIPS = ["משפחתי עד 120 אלף", "חשמלי ראשון", "רכב לעיר עד 60 אלף", "SUV אמין ל־5"];

/** Hero chat entry: the first message opens the search page with the assistant docked beside the results. */
export default function HeroChat() {
  const router = useRouter();
  const [text, setText] = useState("");
  const go = (t: string) => { if (t.trim()) router.push(`/search?chat=1&q=${encodeURIComponent(t.trim())}`); };
  return (
    <div className="hero-chat">
      <div className="hero-chat__head">
        <span className="hero-chat__avatar"><Logo /></span>
        <div><strong>העוזר החכם של AutoMoto</strong><span><i className="online" /> מחובר · עונה תוך שניות</span></div>
      </div>
      <div className="hero-chat__demo" aria-hidden>
        <div className="msg msg--user">מחפש רכב משפחתי אוטומטי, עד 120 אלף, משהו אמין</div>
        <div className="msg msg--assistant">מצאתי 3 התאמות מעולות. הכי בולטת: <strong>טויוטה קורולה 2021</strong>, יד 1, ב־₪9,000 מתחת לשווי השוק. רוצה שאשווה בינן?</div>
      </div>
      <form className="hero-chat__form" onSubmit={(e) => { e.preventDefault(); go(text); }}>
        <input dir="auto" value={text} onChange={(e) => setText(e.target.value)} placeholder="ספרו לי מה אתם מחפשים…" aria-label="מה אתם מחפשים?" maxLength={500} />
        <button className="btn btn--primary" aria-label="התחלת שיחה" disabled={!text.trim()}><Send /></button>
      </form>
      <div className="hero-chat__chips">
        {CHIPS.map((c) => <button key={c} type="button" onClick={() => go(c)}>{c}</button>)}
      </div>
    </div>
  );
}
