import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SearchPanel from "@/components/SearchPanel";
import AlertsForm from "@/components/AlertsForm";
import ChatWidget from "@/components/ChatWidget";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "רכב יד שנייה למכירה — כל המודעות מול שווי השוק",
  description: "רכבים יד שנייה למכירה מיד2, Facebook Marketplace ומגרשים, במקום אחד. כל רכב מושווה לשווי השוק, עם עוזר חכם שמוצא לכם את העסקה הנכונה.",
  alternates: { canonical: "/buyers" },
};
import CarImage from "@/components/CarImage";
import HeroChat from "@/components/HeroChat";
import PersonalDeals from "@/components/PersonalDeals";
import { Chat, Check, Handshake, Scale, Search } from "@/components/Icons";
import { getPool } from "@/lib/pool";
import { computeInsights } from "@/lib/insights";
import { rankListings } from "@/lib/scoring";
import { CATEGORIES, categoryPrefs } from "@/lib/categories";
import { CATEGORY_IMAGE, HERO_IMAGE } from "@/lib/images";
import { ils } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function BuyersHome() {
  const pool = await getPool();
  const ins = computeInsights(pool);
  const catCounts = Object.fromEntries(CATEGORIES.map((c) => [c.id, rankListings(pool, categoryPrefs(c.id), 1000).length]));

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([
        { "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url: SITE_URL, inLanguage: "he",
          potentialAction: { "@type": "SearchAction", target: `${SITE_URL}/search?chat=1&q={search_term_string}`, "query-input": "required name=search_term_string" } },
        { "@context": "https://schema.org", "@type": "Organization", name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/icon.svg` },
      ]) }} />
      <Header />

      {/* Hero */}
      <section className="hero">
        <div className="hero__media"><CarImage src={HERO_IMAGE} alt="" eager /></div>
        <div className="container hero__in">
          <div className="reveal">
            <span className="eyebrow"><i /> {ins.dealsThisWeek} עסקאות חדשות מתחת לשוק השבוע</span>
            <h1>העסקה הבאה שלך<br /><em>על גלגלים</em></h1>
            <p className="hero__lead">אנחנו סורקים מודעות מיד2, Marketplace וקבוצות וואטסאפ ומשווים כל מחיר לשווי השוק האמיתי. פשוט ספרו לעוזר החכם מה אתם צריכים, והוא ימצא לכם את העסקה.</p>
            <div className="hero__ctas">
              <Link href="/search" className="btn btn--primary btn--lg">מצאתי את הרכב שלי</Link>
              <Link href="/search?chat=1" className="btn btn--ghost-light btn--lg"><Chat /> דברו עם העוזר החכם</Link>
            </div>
            <div className="hero__trust">
              <div><strong className="num">{ins.totalListings.toLocaleString("he-IL")}</strong><span>מודעות פעילות</span></div>
              <div><strong className="num">{ils(ins.avgSavings)}</strong><span>חיסכון ממוצע בעסקה טובה</span></div>
              <div><strong>3</strong><span>מקורות במקום אחד</span></div>
            </div>
          </div>
          <div className="reveal" style={{ animationDelay: ".15s" }}><HeroChat /></div>
        </div>
      </section>

      {/* Search */}
      <div className="container search-wrap"><SearchPanel /></div>

      {/* How it works: one slim strip */}
      <div className="container how-strip" aria-label="איך זה עובד">
        <div className="how-strip__step"><span className="how-strip__ic"><Search size={18} /></span><div><b>מחפשים או מדברים</b><span>סינון או שיחה עם העוזר החכם</span></div></div>
        <div className="how-strip__step"><span className="how-strip__ic"><Scale size={18} /></span><div><b>משווים לשוק</b><span>כל רכב מול שווי השוק שלו</span></div></div>
        <div className="how-strip__step"><span className="how-strip__ic"><Handshake size={18} /></span><div><b>סוגרים עסקה</b><span>פונים למוכר עם נתונים ביד</span></div></div>
      </div>

      <PersonalDeals />

      {/* Categories */}
      <section className="section">
        <div className="container">
          <div className="section__head">
            <div><span className="kicker">גלישה לפי סגנון</span><h2>מה מתאים לך?</h2></div>
          </div>
          <div className="cat-grid">
            {CATEGORIES.map((c) => (
              <Link key={c.id} href={`/search?cat=${c.id}`} className="cat-card">
                <CarImage src={CATEGORY_IMAGE[c.id]} alt="" />
                <div className="cat-card__body">
                  <div><h3>{c.title}</h3><p>{c.blurb}</p></div>
                  <span className="cat-card__count">{catCounts[c.id]} רכבים</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Alerts */}
      <section className="section" id="alerts">
        <div className="container">
          <div className="alerts">
            <div>
              <span className="kicker" style={{ color: "var(--orange)" }}>התראות עסקה</span>
              <h2>אל תפספס את העסקה הבאה שלך</h2>
              <p>העסקאות הטובות נעלמות תוך שעות. הגדירו מה אתם מחפשים ונשלח לכם התראה ברגע שעולה רכב מתחת לשווי השוק.</p>
              <ul className="alerts__perks">
                <li><Check /> התראה מיידית על רכבים מתחת לשוק</li>
                <li><Check /> סריקה של יד2, Marketplace וקבוצות וואטסאפ</li>
                <li><Check /> חינם, בלי התחייבות</li>
              </ul>
            </div>
            <AlertsForm />
          </div>
        </div>
      </section>

      <Footer />
      <ChatWidget />
    </>
  );
}
