import Link from "next/link";
import { Brand } from "./Header";
import { Facebook, Instagram, Linkedin, Whatsapp } from "./Icons";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__grid">
          <div>
            <Brand />
            <p className="footer__about">AutoMoto אוספת מודעות רכב מיד2, מ־Facebook Marketplace ומקבוצות וואטסאפ, משווה כל מחיר לשווי השוק ומציגה לכם רק את העסקאות שבאמת שוות בדיקה.</p>
            <div className="social">
              <a href="#" aria-label="פייסבוק"><Facebook /></a>
              <a href="#" aria-label="אינסטגרם"><Instagram /></a>
              <a href="#" aria-label="לינקדאין"><Linkedin /></a>
              <a href="#" aria-label="וואטסאפ"><Whatsapp /></a>
            </div>
          </div>
          <div>
            <h4>ניווט</h4>
            <ul>
              <li><Link href="/search">מציאת רכב</Link></li>
              <li><Link href="/cars">רכבים לפי יצרן</Link></li>
              <li><Link href="/market">מחשבון שווי רכב</Link></li>
              <li><Link href="/sell">מכירת רכב</Link></li>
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
            <h4>על הפלטפורמה</h4>
            <ul>
              <li><Link href="/#alerts">התראות על עסקאות</Link></li>
              <li><Link href="/sell#import">ייבוא מודעות מכל אתר</Link></li>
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
