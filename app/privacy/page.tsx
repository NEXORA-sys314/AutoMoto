import Header from "@/components/Header";
import Footer from "@/components/Footer";

export const metadata = { title: "מדיניות פרטיות", alternates: { canonical: "/privacy" } };

export default function Page() {
  return (
    <>
      <Header solid />
      <div className="page-head"><div className="container"><h1>מדיניות פרטיות</h1></div></div>
      <section className="section" style={{ paddingBlock: 56 }}>
        <div className="container" style={{ maxWidth: 760, color: "var(--ink-2)", fontSize: 17, lineHeight: 1.8 }}>
          <p>אנו שומרים רק את המידע הנחוץ לשירות: כתובת אימייל והעדפות להתראות, ומודעות שהוזנו. רכבים שמורים נשמרים בדפדפן שלכם בלבד. לא נמכור את המידע שלכם לצד שלישי.</p>
          <h2 style={{ fontSize: 22, color: "var(--ink)" }}>מוכרים שמפרסמים רכב</h2>
          <p>כדי למנוע מכירת רכבים גנובים, מוכר שמפרסם רכב מוסר שם מלא, מספר תעודת זהות, טלפון, אימייל וצילום של רישיון הרכב. הפרטים משמשים רק לאימות הבעלות: השוואה לבעלים הרשומים ברישיון ובדיקת מספר הרישוי מול המאגר הפתוח של משרד התחבורה (רכב פעיל ולא בביטול סופי).</p>
          <p>מספר תעודת הזהות, האימייל וצילום הרישיון לא מוצגים לאף אחד מלבד צוות האתר שבודק את המודעה, ונשמרים במאגר מוגן. במודעה עצמה מוצגים רק השם הפרטי של המוכר, ומספר הטלפון רק אם המוכר בחר להציג אותו. אפשר לבקש מחיקה של הפרטים בכל עת בפנייה אלינו.</p>
          <p>נוסח מלא ייכתב עם ייעוץ משפטי לפני השקה.</p>
        </div>
      </section>
      <Footer />
    </>
  );
}
