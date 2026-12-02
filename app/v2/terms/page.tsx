import MarketShell from "@/components/v2/MarketShell";

/** Same text as the current /terms page (content unchanged; design only). */
export default function Terms() {
  return (
    <MarketShell>
      <div className="mk-wrap mk-page">
        <article className="panel doc"><div className="panel__body" style={{ padding: "28px 32px" }}>
          <h1>תנאי שימוש</h1>
          <p style={{ marginTop: 14 }}>AutoMoto מציגה מידע ממודעות שפורסמו על ידי צדדים שלישיים. הערכות שווי השוק וציוני העסקה הם אומדן אלגוריתמי בלבד ואינם מהווים ייעוץ או התחייבות. יש לבדוק כל רכב, כולל בדיקה במכון מורשה, לפני רכישה. נוסח מלא ייכתב עם ייעוץ משפטי לפני השקה.</p>
        </div></article>
      </div>
    </MarketShell>
  );
}
