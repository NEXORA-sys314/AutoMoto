import Link from "next/link";
import MarketShell from "@/components/v2/MarketShell";
import { Icon } from "@/components/v2/icons";
import { DEALS, IMG, ils } from "@/components/v2/sample";

export default function CarPage() {
  const d = { ...DEALS[1], model: "Corolla Hybrid", year: 2020, km: 92000, ask: 112000, market: 116500 };
  const thumbs = [IMG.hero, IMG.corolla, IMG.yaris, IMG.octavia, IMG.mazda];
  return (
    <MarketShell>
      <div className="mk-wrap mk-page">
        <div className="small muted"><Link href="/v2/search" className="link"><Icon name="chevR" size="sm" />חזרה לתוצאות</Link> · טויוטה / Corolla</div>
        <div className="car-layout">
          <div style={{ display: "grid", gap: 18 }}>
            <div className="gallery">
              <div className="gallery__main"><img src={IMG.hero} alt="Toyota Corolla Hybrid 2020" /></div>
              <div className="gallery__thumbs">{thumbs.map((t, i) => <img key={i} src={t} alt="" />)}</div>
            </div>
            <section className="panel panel--flush">
              <div className="panel__head"><h2>מפרט</h2></div>
              <div className="specs">
                {[["שנתון", "2020"], ["קילומטראז׳", "92,000"], ["יד", "2"], ["תיבה", "אוטומטית"], ["מנוע", "היברידי · 1,800 סמ״ק"], ["מרכב", "סדאן"], ["צבע", "כסוף"], ["טסט עד", "08/2026"], ["מיקום", "פתח תקווה"]].map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}
              </div>
            </section>
            <section className="panel">
              <div className="panel__head"><h2>על המחיר</h2><span className="badge badge--pos">מחיר הוגן</span></div>
              <div className="panel__body" style={{ display: "grid", gap: 6 }}>
                <span className="muted">שווי שוק מוערך <b className="money" style={{ color: "var(--tx)" }}>{ils(d.market)}</b> לפי 38 רכבים דומים שבאוויר עכשיו.</span>
                <div className="range"><span className="range__band" style={{ insetInlineStart: "25%", insetInlineEnd: "25%" }} /><span className="range__mark" style={{ insetInlineEnd: "44%", background: "var(--acc)" }} /></div>
                <div className="mkt-axis"><span className="money">{ils(d.market * 0.88)}</span><span className="money">{ils(d.market * 1.12)}</span></div>
              </div>
            </section>
            <section className="panel"><div className="panel__head"><h2>פרטי המודעה</h2></div><div className="panel__body muted">רכב שמור, טיפולים במוסך מורשה, צמיגים חדשים. מגיע עם היסטוריית טיפולים מלאה. אפשרות לבדיקה בכל מכון.</div></section>
          </div>
          <aside className="panel price-card">
            <div className="panel__body" style={{ display: "grid", gap: 14 }}>
              <div><h1 style={{ fontSize: 20 }}>Toyota Corolla Hybrid 2020</h1><span className="muted small">92,000 ק״מ · יד 2 · אוטומטית · פתח תקווה</span></div>
              <b className="price-card__price money">{ils(d.ask)}</b>
              <div className="verified"><Icon name="shield" size="sm" />סוחר מאומת · מספר הרישוי נבדק מול משרד התחבורה</div>
              <a className="b b--acc b--block" href="#"><Icon name="phone" size="sm" />יצירת קשר · 050-123-4567</a>
              <a className="b b--block wa" href="#"><Icon name="whatsapp" size="sm" />וואטסאפ</a>
              <div className="divider" />
              <form style={{ display: "grid", gap: 10 }}>
                <strong>השאירו פרטים והסוחר יחזור אליכם</strong>
                <div className="grid2"><input className="input" placeholder="שם" /><input className="input" dir="ltr" placeholder="טלפון" /></div>
                <button className="b b--block">שליחה</button>
              </form>
              <button className="b b--ghost b--block"><Icon name="heart" size="sm" />שמירה</button>
            </div>
          </aside>
        </div>
        <p className="small dim">הדמיית עיצוב • נתוני דוגמה</p>
      </div>
    </MarketShell>
  );
}
