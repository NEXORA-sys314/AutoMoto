import Header from "@/components/Header";
import Footer from "@/components/Footer";

export const metadata = { title: "מדיניות פרטיות — AutoMoto" };

export default function Page() {
  return (
    <>
      <Header solid />
      <div className="page-head"><div className="container"><h1>מדיניות פרטיות</h1></div></div>
      <section className="section" style={{ paddingBlock: 56 }}>
        <div className="container" style={{ maxWidth: 760, color: "var(--ink-2)", fontSize: 17, lineHeight: 1.8 }}>
          <p>אנו שומרים רק את המידע הנחוץ לשירות: כתובת אימייל והעדפות להתראות, ומודעות שהוזנו. רכבים שמורים נשמרים בדפדפן שלכם בלבד. לא נמכור את המידע שלכם לצד שלישי. נוסח מלא ייכתב עם ייעוץ משפטי לפני השקה.</p>
        </div>
      </section>
      <Footer />
    </>
  );
}
