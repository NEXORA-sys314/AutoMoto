import Link from "next/link";
import { BrandLogo } from "./Header";
import { Facebook, Instagram, Linkedin, Whatsapp } from "./Icons";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__grid">
          <div>
            <BrandLogo />
            <p className="footer__about">AutoMoto סורקת מודעות רכב מיד2, מ־Facebook Marketplace וממגרשים, משווה כל מחיר לשווי השוק ומסמנת לסוחרים את העסקאות שבאמת שוות קנייה.</p>
            <div className="social">
              <a href="#" aria-label="פייסבוק"><Facebook /></a>
              <a href="#" aria-label="אינסטגרם"><Instagram /></a>
              <a href="#" aria-label="לינקדאין"><Linkedin /></a>
              <a href="#" aria-label="וואטסאפ"><Whatsapp /></a>
            </div>
          </div>
          <div>
            <h4>לסוחרים</h4>
            <ul>
              <li><Link href="/dealer">ציד עסקאות</Link></li>
              <li><Link href="/dealer/market">סקירת שוק</Link></li>
              <li><Link href="/dealer/inventory">ניהול מלאי והכנה</Link></li>
              <li><Link href="/dealer/leads">ניהול לידים</Link></li>
              <li><Link href="/login?mode=register&role=dealer&demo=1">צפייה בהדמיה</Link></li>
            </ul>
          </div>
          <div>
            <h4>לקונים</h4>
            <ul>
              <li><Link href="/buyers">מציאת רכב</Link></li>
              <li><Link href="/search?chat=1">העוזר החכם</Link></li>
              <li><Link href="/cars">רכבים לפי יצרן</Link></li>
              <li><Link href="/market">כמה שווה הרכב שלי</Link></li>
              <li><Link href="/sell">מכירת רכב פרטי</Link></li>
              <li><Link href="/buyers#alerts">התראות על עסקאות</Link></li>
            </ul>
          </div>
          <div>
            <h4>יצרנים פופולריים</h4>
            <ul>
              {[["toyota", "טויוטה"], ["hyundai", "יונדאי"], ["kia", "קיה"], ["mazda", "מאזדה"], ["skoda", "סקודה"], ["mitsubishi", "מיצובישי"]].map(([s, he]) => (
                <li key={s}><Link href={`/cars/${s}`}>{he} יד שנייה</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <h4>צור קשר</h4>
            <ul>
              <li><a href="mailto:hello@automoto.co.il">hello@automoto.co.il</a></li>
              <li><span className="num">03-000-0000</span></li>
              <li>תל אביב, ישראל</li>
            </ul>
          </div>
        </div>
        <div className="footer__bottom">
          <span>© {new Date().getFullYear()} AutoMoto. כל הזכויות שמורות. הערכות שווי השוק הן אומדן בלבד.</span>
          <nav aria-label="משפטי">
            <Link href="/terms">תנאי שימוש</Link>
            <Link href="/privacy">מדיניות פרטיות</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
