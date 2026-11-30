import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ImportTool from "@/components/ImportTool";

export const metadata: Metadata = { title: "ייבוא מיד2 — AutoMoto" };

export default function ImportPage() {
  return (
    <>
      <Header solid />
      <div className="page-head">
        <div className="container">
          <div className="crumbs"><a href="/">דף הבית</a> / ייבוא מודעות</div>
          <h1>ייבוא מודעות מיד2 לשימוש אישי</h1>
          <p>גולשים ביד2 כרגיל, ובלחיצה אחת המודעות שעל המסך נכנסות ל־AutoMoto: עם הערכת שווי שוק, ציון עסקה, ובחיפוש ובשיחה עם העוזר.</p>
        </div>
      </div>
      <ImportTool />
      <Footer />
    </>
  );
}
