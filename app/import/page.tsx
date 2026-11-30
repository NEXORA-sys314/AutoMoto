import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ImportTool from "@/components/ImportTool";

export const metadata: Metadata = { title: "ייבוא מודעות — AutoMoto" };

export default function ImportPage() {
  return (
    <>
      <Header solid />
      <div className="page-head">
        <div className="container">
          <div className="crumbs"><a href="/">דף הבית</a> / ייבוא מודעות</div>
          <h1>כל המודעות במקום אחד: ייבוא לשימוש אישי</h1>
          <p>גולשים כרגיל ביד2, ב־Marketplace, בקבוצות וואטסאפ וטלגרם או באתרי מגרשים. בלחיצה אחת המודעות שעל המסך נכנסות ל־AutoMoto, עם הערכת שווי שוק וציון עסקה, ומופיעות בחיפוש ובשיחה עם העוזר.</p>
        </div>
      </div>
      <ImportTool />
      <Footer />
    </>
  );
}
