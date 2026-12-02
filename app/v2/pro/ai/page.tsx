"use client";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/v2/icons";
import { DEALS, gross, ils } from "@/components/v2/sample";

export default function AiWorkspace() {
  const [q, setQ] = useState("");
  const picks = DEALS.filter((d) => d.ask <= 40000).slice(0, 3);
  return (
    <div className="ai-ws">
      <aside className="ai-ws__side" aria-label="שיחות">
        <button className="b b--acc b--sm" style={{ justifyContent: "center", marginBottom: 6 }}><Icon name="plus" size="sm" />שיחה חדשה</button>
        <h4>היום</h4>
        <button className="on">אוטומטיים עד 40 אלף</button>
        <button>השוואה: i20 מול Picanto</button>
        <h4>השבוע</h4>
        <button>כמה לשלם על Corolla 2019?</button>
        <button>סיכום לידים פתוחים</button>
        <button>תיאור מודעה ל־Yaris</button>
      </aside>
      <section className="ai-ws__main">
        <div className="ai-ws__log">
          <div className="msg msg--user">מצא רכבים אוטומטיים עד 40 אלף, עד 120 אלף ק״מ</div>
          <div className="msg msg--ai">
            <div className="msg__who"><Icon name="ai" size="sm" />AutoMoto AI</div>
            <p>מצאתי {picks.length} רכבים שמתאימים, מתוך ציד העסקאות הנוכחי, ממוינים לפי פער גולמי:</p>
            <div className="panel panel--flush" style={{ marginTop: 10 }}><div className="table-wrap"><table className="t">
              <thead><tr><th>רכב</th><th className="end">מבוקש</th><th className="end">פער גולמי</th><th className="end"></th></tr></thead>
              <tbody>{picks.map((d) => (
                <tr key={d.id}><td><div className="carcell"><span className="thumb"><img src={d.img} alt="" /></span><div><strong>{d.make} {d.model} {d.year}</strong><span>{d.km.toLocaleString("he-IL")} ק״מ · {d.city}</span></div></div></td>
                  <td className="end money">{ils(d.ask)}</td><td className="end money pos">{ils(gross(d))}</td><td className="end"><Link href={`/v2/pro/analysis?id=${d.id}`} className="b b--sm">ניתוח</Link></td></tr>
              ))}</tbody></table></div></div>
            <div className="msg__note"><Icon name="info" size="sm" />המחירים ושווי השוק מגיעים מהנתונים במערכת. העוזר לא ממציא מחירים.</div>
          </div>
          <div className="msg msg--user">כמה מקסימום לשלם על ה־i20 אם אני רוצה להרוויח 7,000?</div>
          <div className="msg msg--ai">
            <div className="msg__who"><Icon name="ai" size="sm" />AutoMoto AI</div>
            <p>לפי מחשבון העסקה, עם מחיר מכירה צפוי של ₪32,000 והוצאות הכנה של ₪2,000:</p>
            <div className="msg__card"><span className="small muted">מחיר רכישה מרבי</span><span className="msg__big money">₪23,000</span><span className="small muted">המוכר מבקש ₪24,000, כלומר ₪1,000 מעל. כדאי לפתוח ב־₪21,500.</span></div>
            <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}><Link href="/v2/pro/analysis?id=d1" className="b b--sm"><Icon name="calc" size="sm" />פתיחה בניתוח עסקה</Link><button className="b b--sm"><Icon name="plus" size="sm" />העברה למלאי (דורש אישור)</button></div>
          </div>
        </div>
        <div className="ai-ws__input">
          <form className="ai-ws__box" onSubmit={(e) => { e.preventDefault(); setQ(""); }}>
            <textarea rows={2} value={q} onChange={(e) => setQ(e.target.value)} placeholder="שאל על רכב, עסקה, המלאי או הלידים שלך…" aria-label="הודעה" />
            <div className="ai-ws__box-foot">
              <div className="chips">{["השווה שתי הזדמנויות", "מה הסיכונים בעסקה?", "מי מהלידים דורש טיפול?"].map((c) => <button type="button" key={c} className="chip" onClick={() => setQ(c)}>{c}</button>)}</div>
              <button className="b b--acc b--sm"><Icon name="send" size="sm" />שליחה</button>
            </div>
          </form>
          <div className="guard" style={{ marginTop: 8 }}><Icon name="shield" size="sm" />חישובים כספיים מתבצעים במחשבון של המערכת. שינוי נתונים, פרסום או פנייה ללקוח קורים רק אחרי אישור שלך.</div>
        </div>
      </section>
    </div>
  );
}
