import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SellForm from "@/components/SellForm";
import ImportTool from "@/components/ImportTool";
import { Check } from "@/components/Icons";

export const metadata: Metadata = {
  title: "מכירת רכב פרטי — פרסום מודעה מאומתת",
  description: "מפרסמים רכב למכירה ב־AutoMoto: שליפת פרטי הרכב ממשרד התחבורה, הערכת שווי שוק, ואימות בעלות מול רישיון הרכב כדי שהקונים יידעו שהרכב נקי.",
  alternates: { canonical: "/sell" },
};

export default function SellPage() {
  return (
    <>
      <Header solid />
      <div className="page-head">
        <div className="container">
          <div className="crumbs"><a href="/">דף הבית</a> / מכירת רכב</div>
          <h1>מוכרים רכב? מפרסמים מודעה מאומתת</h1>
          <p>ממלאים את פרטי הרכב, מעלים תמונות ומאמתים בעלות מול רישיון הרכב. אחרי בדיקה קצרה המודעה עולה עם תג &quot;בעלות מאומתת&quot;.</p>
        </div>
      </div>
      <section className="section" style={{ paddingBlock: 40 }}>
        <div className="container sell-layout">
          <SellForm />
          <aside className="sell-side">
            <h2>למה לפרסם כאן</h2>
            <ul className="alerts__perks" style={{ color: "var(--ink-2)" }}>
              <li><Check /> פרטי הרכב נשלפים אוטומטית ממשרד התחבורה</li>
              <li><Check /> תג &quot;בעלות מאומתת&quot; שמגדיל את אמון הקונים</li>
              <li><Check /> הערכת שווי שוק מול רכבים דומים</li>
              <li><Check /> חשיפה לקונים שמחפשים בדיוק את הרכב שלכם, גם דרך העוזר החכם</li>
            </ul>
            <div className="sell-side__note">
              <strong>איך שומרים על האתר נקי מרכבים גנובים</strong>
              <p>כל מודעה נבדקת מול מאגר משרד התחבורה (רכב פעיל, לא בביטול סופי) ומול רישיון הרכב: השם ומספר תעודת הזהות של המוכר צריכים להתאים לבעלים הרשומים. רק אחרי זה המודעה מתפרסמת.</p>
            </div>
            <p className="muted" style={{ fontSize: 13 }}>רוצים להעריך שווי לפני שמפרסמים? <a href="/market" style={{ color: "var(--orange-ink)", fontWeight: 600 }}>למחשבון שווי רכב</a></p>
          </aside>
        </div>
      </section>
      <div id="import" className="sell-import">
        <div className="container sell-import__head">
          <span className="kicker">לקונים</span>
          <h2>ייבוא מודעות שמצאתם באתרים אחרים</h2>
          <p>גולשים ביד2, ב־Marketplace או בקבוצות וואטסאפ? בלחיצה אחת המודעות נכנסות ל־AutoMoto עם הערכת שווי וציון עסקה.</p>
        </div>
        <ImportTool />
      </div>
      <Footer />
    </>
  );
}
