import Link from "next/link";
import MarketShell from "@/components/v2/MarketShell";
import { Icon } from "@/components/v2/icons";

export default function Login() {
  return (
    <MarketShell foot={false}>
      <div className="auth">
        <div className="auth__img"><img src="/hero/car-on.webp" alt="" /></div>
        <form className="auth__form">
          <div><h1>כניסה לחשבון</h1><p className="muted">סוחרים, קונים ומוכרים פרטיים.</p></div>
          <label className="field"><span>אימייל</span><input className="input" type="email" dir="ltr" placeholder="you@example.com" /></label>
          <label className="field"><span>סיסמה</span><input className="input" type="password" defaultValue="password" /></label>
          <button className="b b--acc b--block">התחברות</button>
          <div style={{ display: "flex", justifyContent: "space-between" }}><Link href="#" className="link">שכחתי סיסמה</Link><Link href="#" className="link">יצירת חשבון חדש</Link></div>
          <div className="divider" />
          <Link href="/v2/pro" className="b b--block"><Icon name="target" size="sm" />צפייה בהדמיה של אזור הסוחרים</Link>
        </form>
      </div>
    </MarketShell>
  );
}
