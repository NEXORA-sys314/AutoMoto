import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import HeroIgnition, { IgnitionScript } from "@/components/HeroIgnition";
import CarStory from "@/components/story/CarStory";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { storyFinale } from "@/lib/storyFinale";

// The closing scene shows live market data: rebuilt in the background at most every 10 minutes.
export const revalidate = 600;
export const dynamic = "force-static";

export const metadata: Metadata = {
  title: { absolute: "AutoMoto לסוחרי רכב — רכבים מתחת למחיר השוק, לפני כולם" },
  description: "כלי עבודה לסוחרי רכב: סריקה יומית של אלפי מודעות יד שנייה, התראה על רכבים מתחת למחיר השוק, מחשבון שאומר כמה מקסימום לשלם, וניהול מלאי ולידים במקום אחד.",
  alternates: { canonical: "/" },
};

export default async function Home() {
  const finale = await storyFinale();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([
        { "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url: SITE_URL, inLanguage: "he" },
        { "@context": "https://schema.org", "@type": "Organization", name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/icon.svg` },
      ]) }} />
      <Header />

      {/* Hero: centred brand and copy over a cinematic front view of a car, headlights switching on */}
      <section className="hero2" suppressHydrationWarning>
        <IgnitionScript />
        <HeroIgnition />
        <div className="hero2__copy">
          <div className="hero2__logo ign-t1" dir="ltr" aria-hidden>AUTO<b>MOTO</b></div>
          <p className="hero2__eyebrow ign-t2" dir="ltr">THE PROFESSIONAL PLATFORM FOR CAR DEALERS<i aria-hidden>/</i></p>
          <h1><span className="ign-t3">הבית של סוחרי הרכב.</span><span className="hero2__accent ign-t4">המנוע של העסק שלך.</span></h1>
          <ul className="hero2__pts ign-t5"><li>ניהול מלאי</li><li>מסחר יעיל</li><li>צמיחה עסקית</li></ul>
          {/* The sign-up / demo CTAs are hidden from the hero for now; their routes (/login?mode=register&role=dealer…) are unchanged. */}
        </div>
      </section>

      {/* The trader journey, told with one 3D car driven by scroll */}
      <CarStory finale={finale} />

      <Footer />
    </>
  );
}
