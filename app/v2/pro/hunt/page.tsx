"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/v2/icons";
import { useAi } from "@/components/v2/ProShell";
import { DEALS, gapPct, gross, ils, km } from "@/components/v2/sample";

const SPEED = { fast: ["נמכר מהר", "pos"], medium: ["קצב בינוני", "warn"], slow: ["נמכר לאט", "neg"] } as const;

export default function Hunt() {
  const ai = useAi();
  const [view, setView] = useState<"cards" | "table">("cards");
  const [sort, setSort] = useState("gross");
  const [importing, setImporting] = useState(false);
  const [nl, setNl] = useState("");
  const rows = useMemo(() => [...DEALS].sort((a, b) => sort === "gross" ? gross(b) - gross(a) : sort === "pct" ? gapPct(b) - gapPct(a) : 0), [sort]);

  return (
    <main className="workspace">
      <div className="ws-head">
        <div><h1>ציד עסקאות</h1><p>רכבים שמוצעים מתחת לשווי השוק, מכל המקורות, במקום אחד.</p></div>
        <div className="ws-head__actions">
          <button className="b" onClick={() => setImporting(!importing)} aria-expanded={importing}><Icon name="link" size="sm" />ייבוא מודעה</button>
          <button className="b" onClick={() => ai.show("ציד עסקאות · 128 תוצאות")}><Icon name="ai" size="sm" className="acc" />השווה הזדמנויות</button>
        </div>
      </div>

      <section className="stats">
        <div className="stat"><span className="stat__label">הזדמנויות כרגע</span><b className="stat__value num">128</b><span className="stat__sub">לפחות 7% מתחת לשוק</span></div>
        <div className="stat"><span className="stat__label">פער ממוצע משווי שוק</span><b className="stat__value num">18%</b><span className="stat__sub">פער גולמי, לפני הכנה</span></div>
        <div className="stat"><span className="stat__label">חדשים מאז הביקור הקודם</span><b className="stat__value num acc">5</b><span className="stat__sub">בחיפוש השמור שלך</span></div>
        <div className="stat"><span className="stat__label">תקציב החיפוש</span><b className="stat__value money">₪50,000</b><span className="stat__sub">נשמר בחשבון</span></div>
      </section>

      {importing && (
        <section className="panel">
          <div className="panel__head"><h2>ייבוא מודעה</h2><button className="b b--ghost b--icon b--sm" onClick={() => setImporting(false)} aria-label="סגירה"><Icon name="x" size="sm" /></button></div>
          <div className="import-panel">
            <div style={{ display: "grid", gap: 12 }}>
              <label className="field"><span>קישור למודעה</span><input className="input" dir="ltr" placeholder="https://www.yad2.co.il/item/…" /></label>
              <label className="field"><span>או הדבקת טקסט המודעה</span><textarea className="input" rows={3} placeholder="מאזדה 3 2017, 142 אלף ק״מ, יד שלישית, 38,000 ₪ …" /></label>
              <div><button className="b b--acc"><Icon name="upload" size="sm" />בדיקה וייבוא</button></div>
            </div>
            <ol className="import-steps">
              <li className="on"><b>1</b>הדבקת קישור או טקסט</li>
              <li><b>2</b>בדיקת הפרטים שזוהו</li>
              <li><b>3</b>הרכב נכנס לציד עם שווי שוק</li>
            </ol>
          </div>
        </section>
      )}

      <section className="panel panel--flush">
        <form className="hunt-bar" onSubmit={(e) => { e.preventDefault(); ai.show(`חיפוש: ${nl}`); }} style={{ gap: 8 }}>
          <div style={{ position: "relative", flex: 1, minWidth: 220 }}>
            <span style={{ position: "absolute", insetInlineStart: 10, top: 10, color: "var(--tx3)" }}><Icon name="ai" size="sm" /></span>
            <input className="input" style={{ paddingInlineStart: 34 }} value={nl} onChange={(e) => setNl(e.target.value)} placeholder="חיפוש בשפה חופשית: ״אוטומט עד 40 אלף, עד 120 אלף ק״מ, באזור המרכז״" />
          </div>
          <button className="b">חיפוש</button>
        </form>
        <div className="filters">
          <label className="field"><span>יצרן</span><select className="select"><option>הכול</option><option>טויוטה</option><option>יונדאי</option><option>קיה</option></select></label>
          <label className="field"><span>דגם</span><select className="select"><option>הכול</option></select></label>
          <label className="field"><span>תקציב עד</span><input className="input input--money" defaultValue="50,000" /></label>
          <label className="field"><span>שנתון מ־</span><select className="select"><option>2015</option><option>2017</option><option>2019</option></select></label>
          <label className="field"><span>ק״מ עד</span><select className="select"><option>150,000</option><option>100,000</option></select></label>
          <label className="field"><span>אזור</span><select className="select"><option>כל הארץ</option><option>מרכז</option><option>צפון</option></select></label>
          <button className="b"><Icon name="save" size="sm" />שמירת העדפות</button>
        </div>
        <div className="hunt-bar">
          <div className="chips" role="group" aria-label="סינון מהיר">
            <button className="chip" aria-pressed="true">לפחות 7% מתחת</button>
            <button className="chip" aria-pressed="false">רק מוכרים פרטיים</button>
            <button className="chip" aria-pressed="false">יד 1–2</button>
            <button className="chip" aria-pressed="false">חדשים היום</button>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <select className="select" style={{ width: 170, height: 32 }} value={sort} onChange={(e) => setSort(e.target.value)} aria-label="מיון">
              <option value="gross">פער גולמי גבוה</option><option value="pct">הכי מתחת לשוק (%)</option><option value="new">הכי חדשים</option>
            </select>
            <div className="seg" role="group" aria-label="תצוגה">
              <button aria-pressed={view === "cards"} onClick={() => setView("cards")}><Icon name="grid" size="sm" />כרטיסים</button>
              <button aria-pressed={view === "table"} onClick={() => setView("table")}><Icon name="table" size="sm" />טבלה</button>
            </div>
          </div>
        </div>

        {view === "cards" ? (
          <div className="deal-cards">
            {rows.map((d) => (
              <article key={d.id} className="dcard">
                <div className="dcard__img"><img src={d.img} alt="" /><span className="badge">{d.source}</span></div>
                <div className="dcard__body">
                  <div className="dcard__title"><strong>{d.make} {d.model} {d.year}</strong><span className="fresh"><i className="dot" />{d.ago}</span></div>
                  <span className="dcard__meta">{km(d.km)} · יד {d.hand} · {d.city} · <span className={SPEED[d.speed][1]}>{SPEED[d.speed][0]}</span></span>
                  <div className="dcard__nums">
                    <div><span>מבוקש</span><b className="money">{ils(d.ask)}</b></div>
                    <div><span>שווי שוק</span><b className="money muted">{ils(d.market)}</b></div>
                    <div><span>פער גולמי</span><b className="money pos">{ils(gross(d))}</b></div>
                  </div>
                </div>
                <div className="dcard__foot">
                  <Link href={`/v2/pro/analysis?id=${d.id}`} className="b b--acc b--sm"><Icon name="calc" size="sm" />ניתוח עסקה</Link>
                  <button className="b b--sm b--icon" aria-label="למודעה המקורית"><Icon name="external" size="sm" /></button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="t">
              <thead><tr><th>רכב</th><th>ק״מ</th><th>יד</th><th>מקור</th><th>עודכן</th><th className="end">מבוקש</th><th className="end">שווי שוק</th><th className="end">פער גולמי</th><th></th></tr></thead>
              <tbody>
                {rows.map((d) => (
                  <tr key={d.id}>
                    <td><div className="carcell"><span className="thumb"><img src={d.img} alt="" /></span><div><strong>{d.make} {d.model}</strong><span>{d.year} · {d.city}</span></div></div></td>
                    <td className="num muted">{d.km.toLocaleString("he-IL")}</td><td className="num">{d.hand}</td><td><span className="badge">{d.source}</span></td><td className="muted small">{d.ago}</td>
                    <td className="end money">{ils(d.ask)}</td><td className="end money muted">{ils(d.market)}</td>
                    <td className="end"><b className="money pos">{ils(gross(d))}</b> <span className="dim small">{gapPct(d)}%</span></td>
                    <td className="end"><Link href={`/v2/pro/analysis?id=${d.id}`} className="b b--sm">ניתוח</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="hunt-bar" style={{ borderTop: "1px solid var(--bd-soft)", borderBottom: 0 }}>
          <span className="small dim">פער גולמי = מחיר מכירה צפוי (3% מתחת לשווי השוק) פחות המחיר המבוקש, לפני עלויות הכנה. הרווח הצפוי מחושב בניתוח העסקה.</span>
          <button className="b b--sm">עוד רכבים</button>
        </div>
      </section>
    </main>
  );
}
