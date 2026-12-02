import Link from "next/link";
import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CarImage from "@/components/CarImage";
import HeroIgnition, { IgnitionScript } from "@/components/HeroIgnition";
import { Check } from "@/components/Icons";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { getPool } from "@/lib/pool";
import { findDeals, seenAt } from "@/lib/deals";
import { liquidityFor, SPEED_HE } from "@/lib/flip";
import { HERO_IMAGE } from "@/lib/images";
import { ils, kmFmt, makeHe } from "@/lib/i18n";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: "AutoMoto לסוחרי רכב — רכבים מתחת למחיר השוק, לפני כולם" },
  description: "כלי עבודה לסוחרי רכב: סריקה יומית של אלפי מודעות יד שנייה, התראה על רכבים מתחת למחיר השוק, מחשבון שאומר כמה מקסימום לשלם, וניהול מלאי ולידים במקום אחד.",
  alternates: { canonical: "/" },
};

function ago(iso: string, now: number): string {
  const m = Math.max(1, Math.round((now - new Date(iso).getTime()) / 60000));
  if (m < 60) return `לפני ${m} דק׳`;
  if (m < 1440) return `לפני ${Math.round(m / 60)} שע׳`;
  const d = Math.round(m / 1440);
  return d === 1 ? "אתמול" : `לפני ${d} ימים`;
}

export default async function Home() {
  const pool = await getPool({ includeDemo: false });
  const now = new Date();
  const deals = findDeals(pool, {}, now);
  const sorted = deals.map((d) => d.gross).sort((a, b) => a - b);
  const medianGross = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
  // A taste of the feed: good profit, with a photo, the fresher the better.
  const teaser = deals.filter((d) => d.l.imageUrl || d.l.images?.length).slice(0, 40)
    .sort((a, b) => +new Date(seenAt(b.l)) - +new Date(seenAt(a.l))).slice(0, 3)
    .map((d) => ({ ...d, liq: liquidityFor(d.l, pool, now, d.l.id) }));
  const top = teaser[0];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([
        { "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url: SITE_URL, inLanguage: "he" },
        { "@context": "https://schema.org", "@type": "Organization", name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/icon.svg` },
      ]) }} />
      <Header />

      <section className="hero hero--ign" suppressHydrationWarning>
        <IgnitionScript />
        <div className="container hero-ign__in">
          <div className="hero-ign__copy">
            <span className="hero-ign__eyebrow ign-t1" dir="ltr">BUILT FOR CAR DEALERS.</span>
            <h1><span className="ign-t2">הבית של סוחרי הרכב.</span><em className="ign-t3">המנוע של העסק שלך.</em></h1>
            <p className="hero__lead ign-t4">כל הכלים לסחור, לנהל ולצמוח. בפלטפורמה מקצועית אחת.</p>
            <div className="ign-t5">
              <div className="hero__ctas">
                <Link href="/login?mode=register&role=dealer" className="btn btn--primary btn--lg">פתיחת חשבון סוחר</Link>
                <Link href="/login?mode=register&role=dealer&demo=1" className="btn btn--ghost-light btn--lg">צפייה בהדמיה</Link>
              </div>
            </div>
            <div className="hero__trust">
              <div><strong className="num">{pool.length.toLocaleString("he-IL")}</strong><span>מודעות נסרקות עכשיו</span></div>
              <div><strong className="num">{deals.length.toLocaleString("he-IL")}</strong><span>רכבים מתחת לשוק עכשיו</span></div>
              <div><strong className="num">{ils(medianGross)}</strong><span>רווח גולמי חציוני לעסקה</span></div>
            </div>
          </div>
          <div className="hero-ign__scene"><HeroIgnition /></div>
        </div>
      </section>

      {/* Working tools right under the hero: the live deal and the four tools */}
      <div className="container worktools">
        <div className="worktools__panel">
          {top && (
            <div className="deal-peek">
              <div className="deal-peek__head"><span className="tag tag--new">חדש</span><span>{ago(seenAt(top.l), now.getTime())}</span></div>
              <h3>{makeHe(top.l.make)} {top.l.model} {top.l.year}</h3>
              <p>{kmFmt(top.l.km)}{top.l.hand ? ` · יד ${top.l.hand}` : ""}{top.l.city ? ` · ${top.l.city}` : ""}</p>
              <div className="deal-peek__nums">
                <div><span>מבוקש</span><b className="num">{ils(top.l.price)}</b></div>
                <div><span>שווי שוק</span><b className="num">{ils(Math.round(top.m.estimate / 500) * 500)}</b></div>
              </div>
              <div className="deal-peek__profit"><span>רווח גולמי צפוי</span><strong className="num">{ils(top.gross)}</strong><em>{top.pct}% מתחת לשוק · {SPEED_HE[top.liq.speed]}</em></div>
              <Link href="/dealer" className="btn btn--primary btn--block">לכל העסקאות</Link>
            </div>
          )}
          <div className="worktools__tools">
          <div className="worktools__head"><span className="kicker">מהקנייה ועד המכירה</span><h2>כל העסק במקום אחד</h2></div>
          <div className="tools-grid tools-grid--compact">
            <Link href="/dealer" className="tool-card"><span className="tool-card__ic">🎯</span><h3>ציד עסקאות</h3><p>רכבים מתחת לשווי, ממוינים לפי רווח. החיפוש שלכם נשמר, וכל רכב חדש מסומן.</p></Link>
            <Link href="/dealer/calculator" className="tool-card"><span className="tool-card__ic">🧮</span><h3>מחשבון עסקה</h3><p>מחיר מכירה, פחות הכנה, פחות רווח, שווה המחיר המקסימלי לשלם. תוך שנייה.</p></Link>
            <Link href="/dealer/inventory" className="tool-card"><span className="tool-card__ic">🔧</span><h3>מלאי והכנה</h3><p>מה כל רכב עוד צריך, תוכנית עבודה למחר, ורווח אמיתי בסוף כל עסקה.</p></Link>
            <Link href="/dealer/leads" className="tool-card"><span className="tool-card__ic">📞</span><h3>פרסום ולידים</h3><p>פרסום באתר בלחיצה עם תג סוחר מאומת. כל פנייה נשמרת עם תזכורת לחזור.</p></Link>
          </div>
          </div>
        </div>
      </div>

      {teaser.length > 1 && (
        <section className="section">
          <div className="container">
            <div className="section__head">
              <div><span className="kicker">עכשיו באוויר</span><h2>ככה נראה ציד עסקאות</h2></div>
              <Link href="/dealer" className="textlink">לכל {deals.length.toLocaleString("he-IL")} העסקאות ←</Link>
            </div>
            <div className="peek-grid">
              {teaser.map(({ l, m, gross, pct, liq }) => (
                <Link key={l.id} href="/dealer" className="peek-card">
                  <div className="peek-card__img"><CarImage src={l.imageUrl ?? l.images?.[0] ?? HERO_IMAGE} alt="" /></div>
                  <div className="peek-card__body">
                    <span className="peek-card__ago">{ago(seenAt(l), now.getTime())}</span>
                    <h3>{makeHe(l.make)} {l.model} {l.year}</h3>
                    <p>{kmFmt(l.km)}{l.city ? ` · ${l.city}` : ""}</p>
                    <div className="peek-card__nums">
                      <span>מבוקש <b className="num">{ils(l.price)}</b></span>
                      <span>שווי <b className="num">{ils(Math.round(m.estimate / 500) * 500)}</b></span>
                    </div>
                    <div className="peek-card__profit"><b className="num">{ils(gross)}</b> רווח גולמי · {pct}% מתחת · {SPEED_HE[liq.speed]}</div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section section--soft">
        <div className="container principle">
          <div>
            <span className="kicker">העיקרון</span>
            <h2>הרווח נעשה בקנייה, לא במכירה</h2>
            <p>מי שקונה במחיר הנכון יכול למכור בכל רגע ברווח. לכן לכל רכב אנחנו מחשבים כמה הוא שווה בשוק, כמה תעלה ההכנה, וכמה מקסימום לשלם עליו. ככה אתם נותנים מחיר בשיחה הראשונה, וסוגרים לפני שהמוכר מתחיל להתייעץ.</p>
            <ul className="alerts__perks">
              <li><Check /> שווי שוק לפי רכבים דומים שבאוויר עכשיו</li>
              <li><Check /> עלויות הכנה לפי המחירים של המוסך שלכם</li>
              <li><Check /> כמה מהר הדגם נמכר, לפני שקונים</li>
            </ul>
          </div>
          <div className="principle__calc" aria-label="דוגמה לחישוב">
            <div><span>מחיר מכירה צפוי</span><b className="num">₪52,900</b></div>
            <div><span>− הכנה (צבע ל־2 חלקים, טסט, שטיפה)</span><b className="num">₪2,460</b></div>
            <div><span>− הרווח שאתם רוצים</span><b className="num">₪5,000</b></div>
            <div className="principle__total"><span>מחיר קנייה מקסימלי</span><b className="num">₪45,000</b></div>
          </div>
        </div>
      </section>



      <section className="section section--soft">
        <div className="container side-doors">
          <Link href="/sell" className="side-door"><b>מוכרים רכב פרטי?</b><span>פרסמו אותו בחינם, עם אימות בעלות מול משרד התחבורה.</span></Link>
          <Link href="/buyers" className="side-door"><b>מחפשים רכב לעצמכם?</b><span>כל המודעות מול שווי השוק, עם עוזר חכם.</span></Link>
        </div>
      </section>

      <Footer />
    </>
  );
}
