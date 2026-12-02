"use client";
import { useState } from "react";
import { Icon, type IconName } from "@/components/v2/icons";

const SECTIONS: [string, string, IconName][] = [["business", "פרטי העסק", "shield"], ["costs", "מחירי מוסך", "wrench"], ["alerts", "התראות", "bell"], ["account", "חשבון ואבטחה", "user"]];

export default function Settings() {
  const [s, setS] = useState("business");
  return (
    <main className="workspace">
      <div className="ws-head"><div><h1>הגדרות וחשבון</h1><p>פרטי העסק, מחירי ההכנה שלך והתראות.</p></div></div>
      <div className="acc-layout">
        <nav className="panel vnav" aria-label="הגדרות">
          {SECTIONS.map(([k, l, ic]) => <button key={k} aria-current={s === k ? "page" : undefined} onClick={() => setS(k)}><Icon name={ic} size="sm" />{l}</button>)}
          <div className="divider" />
          <button><Icon name="logout" size="sm" />התנתקות</button>
        </nav>
        <section className="panel">
          {s === "business" && (<>
            <div className="panel__head"><h2>פרטי העסק</h2><span className="badge badge--pos"><Icon name="shield" size="sm" />סוחר מאומת</span></div>
            <div className="panel__body grid2">
              <label className="field"><span>שם העסק</span><input className="input" defaultValue="מגרש הדגמה" /></label>
              <label className="field"><span>מספר עוסק / ח.פ.</span><input className="input" dir="ltr" defaultValue="000000018" disabled /></label>
              <label className="field"><span>איש קשר</span><input className="input" defaultValue="סוחר לדוגמה" /></label>
              <label className="field"><span>טלפון למודעות</span><input className="input" dir="ltr" defaultValue="050-123-4567" /></label>
              <label className="field"><span>עיר</span><input className="input" defaultValue="תל אביב" /></label>
            </div>
            <div className="panel__body" style={{ paddingTop: 0 }}><button className="b b--acc">שמירה</button></div>
          </>)}
          {s === "costs" && (<>
            <div className="panel__head"><h2>מחירי מוסך</h2><span className="small dim">משמשים בניתוח עסקה ובמשימות ההכנה</span></div>
            <div className="panel__body cost-rows">
              {[["צבע / פחחות (לחלק)", 900], ["טסט והכנה לטסט", 600], ["טיפול תקופתי", 900], ["צמיג", 400], ["בלמים", 700], ["מצבר", 450], ["פוליש וניקוי יסודי", 450], ["העברת בעלות", 300]].map(([l, v]) => (
                <div key={l} className="cost-row"><label>{l}</label><input className="input input--money" defaultValue={(v as number).toLocaleString("he-IL")} /></div>
              ))}
            </div>
          </>)}
          {s === "alerts" && (<>
            <div className="panel__head"><h2>התראות</h2></div>
            <div className="panel__body" style={{ display: "grid", gap: 12 }}>
              <label className="check"><input type="checkbox" defaultChecked />רכב חדש בחיפוש השמור</label>
              <label className="check"><input type="checkbox" defaultChecked />ליד חדש על רכב שלי</label>
              <label className="check"><input type="checkbox" defaultChecked />תזכורת לחזור ללקוח</label>
              <label className="check"><input type="checkbox" />סיכום יומי בערב</label>
            </div>
          </>)}
          {s === "account" && (<>
            <div className="panel__head"><h2>חשבון ואבטחה</h2></div>
            <div className="panel__body grid2">
              <label className="field"><span>אימייל</span><input className="input" dir="ltr" defaultValue="demo@example.com" /></label>
              <label className="field"><span>סיסמה חדשה</span><input className="input" type="password" placeholder="לפחות 8 תווים" /></label>
            </div>
          </>)}
        </section>
      </div>
    </main>
  );
}
