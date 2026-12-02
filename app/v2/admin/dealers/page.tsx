import MarketShell from "@/components/v2/MarketShell";
import { Icon } from "@/components/v2/icons";

const ROWS = [
  { name: "מגרש השרון", id: "514238911", contact: "דני לוי", phone: "050-411-2233", city: "נתניה", status: "pending", at: "היום 10:20" },
  { name: "אוטו פלוס", id: "037412589", contact: "רונית כהן", phone: "052-998-1010", city: "חיפה", status: "pending", at: "אתמול" },
  { name: "מגרש הדגמה", id: "000000018", contact: "סוחר לדוגמה", phone: "050-123-4567", city: "תל אביב", status: "approved", at: "28.11" },
];

export default function AdminDealers() {
  return (
    <MarketShell>
      <div className="mk-wrap mk-page">
        <div className="sec-head"><div><h1>אימות סוחרים</h1><p className="muted">בדיקת מספר עוסק / ח.פ. ופרטי קשר לפני פתיחת כלי הסוחרים.</p></div></div>
        <section className="panel panel--flush">
          <div className="hunt-bar">
            <div className="chips"><button className="chip" aria-pressed="true">ממתינים (2)</button><button className="chip" aria-pressed="false">אושרו</button><button className="chip" aria-pressed="false">נדחו</button></div>
            <div style={{ position: "relative", width: 260 }}><input className="input" style={{ height: 32 }} placeholder="חיפוש לפי שם או מספר עוסק" /></div>
          </div>
          <div className="table-wrap"><table className="t">
            <thead><tr><th>עסק</th><th>מספר עוסק / ח.פ.</th><th>איש קשר</th><th>עיר</th><th>התקבל</th><th>סטטוס</th><th className="end">פעולה</th></tr></thead>
            <tbody>{ROWS.map((r) => (
              <tr key={r.id}><td><b>{r.name}</b></td><td className="num">{r.id}</td><td>{r.contact}<div className="small dim" dir="ltr" style={{ textAlign: "end" }}>{r.phone}</div></td><td className="muted">{r.city}</td><td className="muted small">{r.at}</td>
                <td>{r.status === "pending" ? <span className="badge badge--warn">ממתין</span> : <span className="badge badge--pos">מאומת</span>}</td>
                <td className="end">{r.status === "pending" ? <div className="lead-actions" style={{ justifyContent: "flex-end" }}><button className="b b--sm b--acc"><Icon name="check" size="sm" />אישור</button><button className="b b--sm">דחייה</button></div> : <button className="b b--sm">ביטול אישור</button>}</td></tr>
            ))}</tbody></table></div>
        </section>
        <p className="small dim">הדמיית עיצוב • נתוני דוגמה · הכניסה למסך מוגנת בסיסמת ניהול כמו היום</p>
      </div>
    </MarketShell>
  );
}
