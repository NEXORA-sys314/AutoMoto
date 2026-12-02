"use client";
import Link from "next/link";
import { useState } from "react";
import MarketShell from "@/components/v2/MarketShell";
import { Icon } from "@/components/v2/icons";
import { DEALS, ils, km } from "@/components/v2/sample";

const MAKES = ["טויוטה", "יונדאי", "קיה", "מאזדה", "סקודה"];

export default function Search() {
  const [view, setView] = useState<"cards" | "table">("cards");
  const [makes, setMakes] = useState<string[]>([]);
  const toggle = (m: string) => setMakes(makes.includes(m) ? makes.filter((x) => x !== m) : [...makes, m]);
  return (
    <MarketShell>
      <div className="mk-wrap mk-page">
        <div className="sec-head"><div><h1>חיפוש רכבים</h1><p className="muted">11,778 מודעות מיד2, Marketplace ומגרשים, כל אחת מול שווי השוק שלה.</p></div></div>
        <div className="search-layout">
          <aside className="panel sfilters" aria-label="סינון">
            <div className="panel__head"><h2>סינון</h2><button className="b b--ghost b--sm">ניקוי</button></div>
            <div className="panel__body" style={{ display: "grid", gap: 14 }}>
              <label className="field"><span>חיפוש חופשי</span><input className="input" placeholder="למשל: היברידי משפחתי עד 90 אלף" /></label>
              <div className="field"><span>יצרן</span><div className="chips">{MAKES.map((m) => <button key={m} className="chip" aria-pressed={makes.includes(m)} onClick={() => toggle(m)}>{m}</button>)}</div></div>
              <label className="field"><span>דגם</span><select className="select"><option>כל הדגמים</option></select></label>
              <div className="grid2"><label className="field"><span>מחיר מ־</span><input className="input input--money" placeholder="₪" /></label><label className="field"><span>עד</span><input className="input input--money" placeholder="₪" /></label></div>
              <div className="grid2"><label className="field"><span>שנתון מ־</span><select className="select"><option>הכול</option><option>2018</option></select></label><label className="field"><span>ק״מ עד</span><select className="select"><option>הכול</option><option>100,000</option></select></label></div>
              <label className="field"><span>אזור</span><select className="select"><option>כל הארץ</option><option>מרכז</option></select></label>
              <label className="check"><input type="checkbox" />רק מתחת לשווי השוק</label>
              <button className="b b--acc b--block"><Icon name="search" size="sm" />הצגת תוצאות</button>
            </div>
          </aside>
          <section className="panel panel--flush">
            <div className="hunt-bar">
              <strong>2,340 תוצאות</strong>
              <div style={{ display: "flex", gap: 8 }}>
                <select className="select" style={{ width: 160, height: 32 }} aria-label="מיון"><option>הכי משתלם</option><option>מחיר עולה</option><option>חדשים</option></select>
                <div className="seg"><button aria-pressed={view === "cards"} onClick={() => setView("cards")}><Icon name="grid" size="sm" /></button><button aria-pressed={view === "table"} onClick={() => setView("table")}><Icon name="table" size="sm" /></button></div>
              </div>
            </div>
            {view === "cards" ? (
              <div className="deal-cards">
                {DEALS.map((d) => (
                  <Link key={d.id} href="/v2/car" className="dcard">
                    <div className="dcard__img"><img src={d.img} alt="" />{d.ask < d.market * 0.93 && <span className="badge badge--pos" style={{ background: "rgba(11,13,16,.8)" }}>מתחת לשוק</span>}</div>
                    <div className="dcard__body">
                      <div className="dcard__title"><strong>{d.make} {d.model} {d.year}</strong><b className="money">{ils(d.ask)}</b></div>
                      <span className="dcard__meta">{km(d.km)} · יד {d.hand} · {d.city}</span>
                      <span className="small dim">שווי שוק <span className="money">{ils(d.market)}</span> · {d.source}</span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="table-wrap"><table className="t">
                <thead><tr><th>רכב</th><th>שנתון</th><th>ק״מ</th><th>יד</th><th className="end">מחיר</th><th className="end">שווי שוק</th><th></th></tr></thead>
                <tbody>{DEALS.map((d) => (
                  <tr key={d.id}><td><div className="carcell"><span className="thumb"><img src={d.img} alt="" /></span><div><strong>{d.make} {d.model}</strong><span>{d.city}</span></div></div></td><td className="num">{d.year}</td><td className="num muted">{d.km.toLocaleString("he-IL")}</td><td className="num">{d.hand}</td><td className="end money">{ils(d.ask)}</td><td className="end money muted">{ils(d.market)}</td><td className="end"><Link href="/v2/car" className="link">למודעה</Link></td></tr>
                ))}</tbody></table></div>
            )}
          </section>
        </div>
        <p className="small dim">עמודי יצרן ודגם נשארים לגוגל (למשל /cars/toyota), בלי קישור בתפריט הראשי. הדמיית עיצוב • נתוני דוגמה</p>
      </div>
    </MarketShell>
  );
}
