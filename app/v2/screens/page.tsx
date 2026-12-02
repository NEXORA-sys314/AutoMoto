import Link from "next/link";
import MarketShell from "@/components/v2/MarketShell";

const PRO: [string, string, string][] = [
  ["/v2/pro", "סקירה כללית", "/dealer/overview"], ["/v2/pro/hunt", "ציד עסקאות + ייבוא מודעה", "/dealer"], ["/v2/pro/analysis", "ניתוח עסקה + השוואת שוק", "/dealer/calculator"],
  ["/v2/pro/inventory", "המלאי שלי + תיק רכב", "/dealer/inventory"], ["/v2/pro/sales", "מכירות ולידים", "/dealer/leads"], ["/v2/pro/ai", "AutoMoto AI", "/dealer/ai"], ["/v2/pro/settings", "הגדרות וחשבון", "/account"],
];
const MARKET: [string, string, string][] = [
  ["/v2", "עמוד הבית", "/"], ["/v2/search", "חיפוש רכבים (כולל יצרן ודגם)", "/search, /cars, /buyers"], ["/v2/car", "עמוד רכב", "/car/[id]"], ["/v2/sell", "מכירת רכב", "/sell"],
  ["/v2/login", "התחברות והרשמה", "/login"], ["/v2/account", "אזור אישי", "/account"], ["/v2/admin/dealers", "אימות סוחרים", "/admin/dealers"], ["/v2/admin/sell", "אימות מודעות", "/admin/sell"],
  ["/v2/privacy", "מדיניות פרטיות", "/privacy"], ["/v2/terms", "תנאי שימוש", "/terms"],
];

export default function Screens() {
  return (
    <MarketShell>
      <div className="mk-wrap mk-page">
        <div className="sec-head"><div><span className="kicker">AUTOMOTO V2 · הדמיית עיצוב</span><h1>כל המסכים</h1><p className="muted">נתוני דוגמה בלבד. החיבור לנתונים האמיתיים יבוא אחרי אישור העיצוב. מתחת לכל מסך: הכתובת שהוא יחליף.</p></div></div>
        <h2 style={{ fontSize: 16 }}>AutoMoto Pro · סביבת הסוחרים</h2>
        <div className="screens">{PRO.map(([h, l, old]) => <Link key={h} href={h}><b>{l}</b><span>{old}</span></Link>)}</div>
        <h2 style={{ fontSize: 16 }}>AutoMoto Market · האתר הציבורי</h2>
        <div className="screens">{MARKET.map(([h, l, old]) => <Link key={h} href={h}><b>{l}</b><span>{old}</span></Link>)}</div>
      </div>
    </MarketShell>
  );
}
