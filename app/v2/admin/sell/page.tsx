import MarketShell from "@/components/v2/MarketShell";
import { Icon } from "@/components/v2/icons";
import { IMG, ils } from "@/components/v2/sample";

const ROWS = [
  { car: "Toyota Corolla 2019", img: IMG.corolla, plate: "123-45-678", seller: "יוסי א.", price: 61000, flags: [] as string[], at: "היום 08:42" },
  { car: "Kia Picanto 2020", img: IMG.picanto, plate: "456-12-903", seller: "מיכל ש.", price: 39000, flags: ["בעלות: ליסינג"], at: "אתמול" },
];

export default function AdminSell() {
  return (
    <MarketShell>
      <div className="mk-wrap mk-page">
        <div className="sec-head"><div><h1>אימות מודעות</h1><p className="muted">השוואת שם ותעודת זהות מול צילום הרישיון, ובדיקת המאגר של משרד התחבורה.</p></div></div>
        <section className="panel panel--flush">
          <div className="hunt-bar">
            <div className="chips"><button className="chip" aria-pressed="true">ממתינות (2)</button><button className="chip" aria-pressed="false">אושרו</button><button className="chip" aria-pressed="false">נדחו</button></div>
            <input className="input" style={{ height: 32, width: 260 }} placeholder="חיפוש לפי רכב או לוחית" />
          </div>
          <div className="table-wrap"><table className="t">
            <thead><tr><th>מודעה</th><th>מספר רישוי</th><th>מוכר</th><th className="end">מחיר</th><th>בדיקות</th><th>התקבל</th><th className="end">פעולה</th></tr></thead>
            <tbody>{ROWS.map((r) => (
              <tr key={r.plate}><td><div className="carcell"><span className="thumb"><img src={r.img} alt="" /></span><strong>{r.car}</strong></div></td><td className="num">{r.plate}</td><td>{r.seller}</td><td className="end money">{ils(r.price)}</td>
                <td>{r.flags.length ? <span className="badge badge--warn">{r.flags[0]}</span> : <span className="badge badge--pos"><Icon name="check" size="sm" />תקין</span>}</td><td className="muted small">{r.at}</td>
                <td className="end"><div className="lead-actions" style={{ justifyContent: "flex-end" }}><button className="b b--sm">רישיון</button><button className="b b--sm b--acc">אישור ופרסום</button><button className="b b--sm">דחייה</button></div></td></tr>
            ))}</tbody></table></div>
        </section>
        <p className="small dim">הדמיית עיצוב • נתוני דוגמה</p>
      </div>
    </MarketShell>
  );
}
