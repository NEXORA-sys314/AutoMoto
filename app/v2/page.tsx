import Link from "next/link";
import MarketShell from "@/components/v2/MarketShell";
import HeroIgnition, { IgnitionScript } from "@/components/HeroIgnition";
import { Icon } from "@/components/v2/icons";
import { CARS, DEALS, gapPct, gross, ils, invested, expected } from "@/components/v2/sample";

export default function V2Home() {
  return (
    <MarketShell over>
      {/* Approved hero: same photo and AutoMoto Ignition sequence as the current site */}
      <section className="hero hero--ign v2-hero-ign" suppressHydrationWarning>
        <IgnitionScript />
        <div className="container hero-ign__in">
          <div className="hero-ign__copy" style={{ display: "grid", gap: 16 }}>
            <span className="hero-ign__eyebrow ign-t1" dir="ltr">BUILT FOR CAR DEALERS.</span>
            <h1 style={{ margin: 0 }}><span className="ign-t2">הבית של סוחרי הרכב.</span><em className="ign-t3">המנוע של העסק שלך.</em></h1>
            <p className="hero__lead ign-t4" style={{ margin: 0 }}>כל הכלים לסחור, לנהל ולצמוח. בפלטפורמה מקצועית אחת.</p>
            <div className="ign-t5 v2-hero__ctas">
              <Link href="/v2/pro" className="b b--acc">כניסה לאזור הסוחרים</Link>
              <Link href="/v2/search" className="b">חיפוש רכבים</Link>
            </div>
          </div>
          <div className="hero-ign__scene"><HeroIgnition /></div>
        </div>
      </section>

      <div className="mk-wrap mk-page" style={{ paddingTop: 56, gap: 48 }}>
        <section style={{ display: "grid", gap: 18 }}>
          <div className="sec-head"><div><span className="kicker">שתי חוויות, מותג אחד</span><h2>AutoMoto Pro ו־AutoMoto Market</h2><p>סביבת עבודה מקצועית לסוחרים, ושוק פתוח לכל מי שמחפש או מוכר רכב.</p></div></div>
          <div className="split2">
            <div className="door">
              <h3><Icon name="target" />AutoMoto Pro · לסוחרים</h3>
              <ul>
                <li><Icon name="check" size="sm" />ציד עסקאות מתחת למחיר השוק, מכל המקורות</li>
                <li><Icon name="check" size="sm" />ניתוח עסקה עם מחיר רכישה מקסימלי</li>
                <li><Icon name="check" size="sm" />מלאי, הכנה, פרסום ולידים בתיק רכב אחד</li>
                <li><Icon name="check" size="sm" />AutoMoto AI מכל מסך</li>
              </ul>
              <div><Link href="/v2/pro" className="b b--acc">כניסה לאזור הסוחרים</Link></div>
            </div>
            <div className="door">
              <h3><Icon name="search" />AutoMoto Market · לכולם</h3>
              <ul>
                <li><Icon name="check" size="sm" />כל המודעות במקום אחד, מול שווי השוק</li>
                <li><Icon name="check" size="sm" />חיפוש לפי יצרן, דגם, תקציב ואזור</li>
                <li><Icon name="check" size="sm" />פרסום רכב פרטי עם אימות בעלות</li>
                <li><Icon name="check" size="sm" />סוחרים מאומתים בלבד</li>
              </ul>
              <div style={{ display: "flex", gap: 8 }}><Link href="/v2/search" className="b">חיפוש רכבים</Link><Link href="/v2/sell" className="b b--ghost">מכירת רכב</Link></div>
            </div>
          </div>
        </section>

        <section style={{ display: "grid", gap: 18 }}>
          <div className="sec-head"><div><span className="kicker">מתוך המערכת</span><h2>רכב אחד. תיק אחד. מחזור חיים אחד.</h2><p>מהרגע שמצאת את הרכב בציד, דרך הניתוח, ההכנה והפרסום, ועד שנמכר.</p></div><Link href="/v2/pro" className="link">לסביבת העבודה<Icon name="chevL" size="sm" /></Link></div>
          <div className="preview">
            <div className="preview__bar"><i /><i /><i /><span className="small dim" style={{ marginInlineStart: 8 }}>AutoMoto Pro · ציד עסקאות</span></div>
            <div className="table-wrap"><table className="t">
              <thead><tr><th>רכב</th><th className="end">מבוקש</th><th className="end">שווי שוק</th><th className="end">פער גולמי</th><th>מקור</th></tr></thead>
              <tbody>{DEALS.slice(0, 4).map((d) => (
                <tr key={d.id}><td><div className="carcell"><span className="thumb"><img src={d.img} alt="" /></span><div><strong>{d.make} {d.model} {d.year}</strong><span>{d.city} · {d.ago}</span></div></div></td>
                  <td className="end money">{ils(d.ask)}</td><td className="end money muted">{ils(d.market)}</td><td className="end"><b className="money pos">{ils(gross(d))}</b> <span className="dim small">{gapPct(d)}%</span></td><td><span className="badge">{d.source}</span></td></tr>
              ))}</tbody></table></div>
          </div>
          <div className="stats">
            {CARS.filter((c) => c.status !== "sold").slice(0, 3).map((c) => (
              <div key={c.id} className="stat"><span className="stat__label">{c.make} {c.model} · תיק רכב</span><b className="stat__value money pos">{ils(expected(c))}</b><span className="stat__sub">רווח צפוי · השקעה {ils(invested(c))}</span></div>
            ))}
          </div>
          <p className="small dim">הדמיית עיצוב • נתוני דוגמה</p>
        </section>
      </div>
    </MarketShell>
  );
}
