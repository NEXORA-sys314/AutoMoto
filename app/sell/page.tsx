import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SellForm from "@/components/SellForm";
import { Check } from "@/components/Icons";

export const metadata: Metadata = { title: "מכירת רכב — AutoMoto" };

export default function SellPage() {
  return (
    <>
      <Header solid />
      <div className="page-head"><div className="container"><div className="crumbs"><a href="/">דף הבית</a> / מכירת רכב</div><h1>מוכרים רכב? או מצאתם מודעה?</h1><p>הדביקו טקסט חופשי — מוואטסאפ, Marketplace או יד2 — והמערכת תזהה יצרן, דגם, שנה, מחיר, ק״מ ויד.</p></div></div>
      <section className="section" style={{ paddingBlock: 56 }}>
        <div className="container split">
          <div>
            <h2 style={{ fontSize: 30 }}>תוך שניות, עם הערכת שווי</h2>
            <ul className="alerts__perks" style={{ color: "var(--ink-2)" }}>
              <li><Check /> זיהוי אוטומטי של פרטי הרכב, גם בעברית חופשית</li>
              <li><Check /> השוואה מיידית לשווי השוק</li>
              <li><Check /> זיהוי כפילויות — אותו רכב שפורסם בכמה מקומות</li>
              <li><Check /> חשיפה לקונים שמחפשים בדיוק את הרכב שלכם</li>
            </ul>
          </div>
          <SellForm />
        </div>
      </section>
      <Footer />
    </>
  );
}
