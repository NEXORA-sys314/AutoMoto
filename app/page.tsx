import Link from "next/link";
import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import HeroIgnition, { IgnitionScript } from "@/components/HeroIgnition";
import CarStory from "@/components/story/CarStory";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { getPool } from "@/lib/pool";
import { findDeals } from "@/lib/deals";
import { ils } from "@/lib/i18n";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: "AutoMoto לסוחרי רכב — רכבים מתחת למחיר השוק, לפני כולם" },
  description: "כלי עבודה לסוחרי רכב: סריקה יומית של אלפי מודעות יד שנייה, התראה על רכבים מתחת למחיר השוק, מחשבון שאומר כמה מקסימום לשלם, וניהול מלאי ולידים במקום אחד.",
  alternates: { canonical: "/" },
};

export default async function Home() {
  const pool = await getPool({ includeDemo: false });
  const now = new Date();
  const deals = findDeals(pool, {}, now);
  const sorted = deals.map((d) => d.gross).sort((a, b) => a - b);
  const medianGross = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;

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

      {/* The trader journey, told with one 3D car driven by scroll */}
      <CarStory />

      <Footer />
    </>
  );
}
