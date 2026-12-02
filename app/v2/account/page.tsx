import MarketShell from "@/components/v2/MarketShell";
import { Icon } from "@/components/v2/icons";
import { DEALS, ils } from "@/components/v2/sample";

export default function Account() {
  return (
    <MarketShell>
      <div className="mk-wrap mk-page">
        <div className="sec-head"><div><h1>אזור אישי</h1><p className="muted">משתמש לדוגמה · user@example.com</p></div></div>
        <div className="acc-layout">
          <nav className="panel vnav" aria-label="החשבון שלי">
            <a aria-current="page" href="#"><Icon name="user" size="sm" />פרופיל</a>
            <a href="#"><Icon name="search" size="sm" />העדפות חיפוש</a>
            <a href="#"><Icon name="heart" size="sm" />רכבים שמורים</a>
            <a href="#"><Icon name="bell" size="sm" />התראות</a>
            <a href="#"><Icon name="settings" size="sm" />הגדרות</a>
            <div className="divider" />
            <a href="#"><Icon name="logout" size="sm" />התנתקות</a>
          </nav>
          <div style={{ display: "grid", gap: 18 }}>
            <section className="panel">
              <div className="panel__head"><h2>פרופיל</h2></div>
              <div className="panel__body grid2">
                <label className="field"><span>שם</span><input className="input" defaultValue="משתמש לדוגמה" /></label>
                <label className="field"><span>אימייל</span><input className="input" dir="ltr" defaultValue="user@example.com" /></label>
                <label className="field"><span>טלפון</span><input className="input" dir="ltr" /></label>
                <label className="field"><span>עיר</span><input className="input" /></label>
              </div>
              <div className="panel__body" style={{ paddingTop: 0 }}><button className="b b--acc">שמירה</button></div>
            </section>
            <section className="panel panel--flush">
              <div className="panel__head"><h2>רכבים שמורים</h2><span className="badge">3</span></div>
              <div className="table-wrap"><table className="t"><tbody>{DEALS.slice(0, 3).map((d) => (
                <tr key={d.id}><td><div className="carcell"><span className="thumb"><img src={d.img} alt="" /></span><div><strong>{d.make} {d.model} {d.year}</strong><span>{d.city}</span></div></div></td><td className="end money">{ils(d.ask)}</td><td className="end"><a className="link" href="/v2/car">למודעה</a></td></tr>
              ))}</tbody></table></div>
            </section>
          </div>
        </div>
        <p className="small dim">הדמיית עיצוב • נתוני דוגמה</p>
      </div>
    </MarketShell>
  );
}
