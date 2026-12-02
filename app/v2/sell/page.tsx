"use client";
import { useState } from "react";
import MarketShell from "@/components/v2/MarketShell";
import { Icon } from "@/components/v2/icons";

const STEPS = ["פרטי רכב", "פרטי מודעה", "אימות ותמונות", "שליחה"];

export default function Sell() {
  const [step, setStep] = useState(0);
  return (
    <MarketShell>
      <div className="mk-wrap mk-page">
        <div className="sec-head"><div><h1>מכירת רכב</h1><p className="muted">פרסום חינם, עם אימות בעלות מול משרד התחבורה כדי שקונים יוכלו לסמוך על המודעה.</p></div></div>
        <div className="car-layout">
          <section className="panel">
            <div className="panel__head"><h2>{STEPS[step]}</h2><span className="small dim">שלב {step + 1} מתוך 4</span></div>
            <div className="panel__body" style={{ display: "grid", gap: 16 }}>
              {step === 0 && (<>
                <div className="field"><span>מספר רישוי</span><div className="plate"><i>IL</i><input defaultValue="123-45-678" aria-label="מספר רישוי" /></div></div>
                <div className="panel" style={{ background: "var(--bg)" }}><div className="panel__body" style={{ display: "flex", gap: 10, alignItems: "center" }}><Icon name="check" className="pos" /><span>נמצא במשרד התחבורה: <b>טויוטה Corolla 2019</b> · כסוף · טסט בתוקף עד 08/2026</span></div></div>
                <div className="grid3">
                  <label className="field"><span>יצרן</span><input className="input" defaultValue="טויוטה" disabled /></label>
                  <label className="field"><span>דגם</span><input className="input" defaultValue="Corolla" disabled /></label>
                  <label className="field"><span>שנתון</span><input className="input" defaultValue="2019" disabled /></label>
                  <label className="field"><span>ק״מ</span><input className="input input--money" placeholder="120,000" /></label>
                  <label className="field"><span>יד</span><select className="select"><option>2</option></select></label>
                  <label className="field"><span>תיבה</span><select className="select"><option>אוטומטית</option></select></label>
                </div>
              </>)}
              {step === 1 && (<>
                <div className="grid2">
                  <label className="field"><span>מחיר מבוקש</span><input className="input input--money" defaultValue="61,000" /></label>
                  <label className="field"><span>עיר</span><input className="input" placeholder="פתח תקווה" /></label>
                </div>
                <div className="panel" style={{ background: "var(--bg)" }}><div className="panel__body small muted">שווי שוק מוערך לרכב כזה: <b className="money" style={{ color: "var(--tx)" }}>₪61,000</b> · מחיר מושך שיביא פניות: <b className="money acc">₪59,900</b></div></div>
                <label className="field"><span>תיאור</span><textarea className="input" rows={4} placeholder="מצב הרכב, טיפולים, תוספות…" /></label>
              </>)}
              {step === 2 && (<>
                <div className="field"><span>תמונות הרכב (3–12)</span><div className="photos"><label className="photo-add"><span><Icon name="upload" size="sm" /> העלאת תמונות</span><input type="file" hidden multiple accept="image/*" /></label></div></div>
                <div className="grid2">
                  <label className="field"><span>שם מלא</span><input className="input" /></label>
                  <label className="field"><span>תעודת זהות</span><input className="input" dir="ltr" /></label>
                  <label className="field"><span>טלפון</span><input className="input" dir="ltr" /></label>
                  <label className="field"><span>אימייל</span><input className="input" dir="ltr" /></label>
                </div>
                <div className="field"><span>צילום רישיון הרכב</span><label className="photo-add" style={{ aspectRatio: "auto", height: 80 }}><span><Icon name="doc" size="sm" /> העלאת צילום</span><input type="file" hidden accept="image/*" /></label></div>
              </>)}
              {step === 3 && (<>
                <label className="check"><input type="checkbox" />אני הבעלים הרשום של הרכב</label>
                <label className="check"><input type="checkbox" />קראתי את מדיניות הפרטיות</label>
                <div className="panel" style={{ background: "var(--bg)" }}><div className="panel__body small muted">המודעה תיבדק ידנית מול רישיון הרכב ותעלה לאתר תוך יום עסקים. תעודת הזהות וצילום הרישיון לא מוצגים לאף אחד.</div></div>
              </>)}
              <div style={{ display: "flex", gap: 8, justifyContent: "space-between" }}>
                <button className="b" disabled={step === 0} onClick={() => setStep(step - 1)}>חזרה</button>
                <button className="b b--acc" onClick={() => setStep(Math.min(3, step + 1))}>{step === 3 ? "שליחה לבדיקה" : "המשך"}</button>
              </div>
            </div>
          </section>
          <aside className="panel price-card">
            <div className="panel__head"><h2>פרסום מודעה</h2></div>
            <ol className="steps" style={{ padding: 8 }}>{STEPS.map((s, i) => <li key={s} className={i === step ? "on" : i < step ? "done" : ""}><b>{i < step ? "✓" : `0${i + 1}`}</b>{s}</li>)}</ol>
            <div className="panel__body small muted" style={{ borderTop: "1px solid var(--bd-soft)" }}><Icon name="shield" size="sm" /> בדיקה מול משרד התחבורה מונעת פרסום של רכב גנוב או מושבת.</div>
          </aside>
        </div>
        <p className="small dim">הדמיית עיצוב • נתוני דוגמה · ייבוא מודעות מאתרים אחרים עבר לציד העסקאות באזור הסוחרים</p>
      </div>
    </MarketShell>
  );
}
