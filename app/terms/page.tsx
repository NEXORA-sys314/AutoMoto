import Header from "@/components/Header";
import Footer from "@/components/Footer";

export const metadata = { title: "תנאי שימוש", alternates: { canonical: "/terms" } };

export default function Page() {
  return (
    <>
      <Header solid />
      <div className="page-head"><div className="container"><h1>תנאי שימוש</h1></div></div>
      <section className="section" style={{ paddingBlock: 56 }}>
        <div className="container" style={{ maxWidth: 760, color: "var(--ink-2)", fontSize: 17, lineHeight: 1.8 }}>
          <p>AutoMoto מציגה מידע ממודעות שפורסמו על ידי צדדים שלישיים. הערכות שווי השוק וציוני העסקה הם אומדן אלגוריתמי בלבד ואינם מהווים ייעוץ או התחייבות. יש לבדוק כל רכב, כולל בדיקה במכון מורשה, לפני רכישה. נוסח מלא ייכתב עם ייעוץ משפטי לפני השקה.</p>
        </div>
      </section>
      <Footer />
    </>
  );
}
