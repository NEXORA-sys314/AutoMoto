import Link from "next/link";
import Header from "./Header";
import Footer from "./Footer";
import DealCard from "./DealCard";
import type { ScoredListing } from "@/lib/types";
import { SITE_URL } from "@/lib/site";

/** Server-rendered landing page (make or make+model): crawlable list of real cars with prices. */
export default function LandingPage({ crumbs, h1, intro, stats, cars, links, linksTitle, searchHref, jsonLd }: {
  crumbs: { href?: string; label: string }[]; h1: string; intro: string;
  stats: { label: string; value: string }[]; cars: ScoredListing[];
  links: { href: string; label: string; meta?: string }[]; linksTitle: string; searchHref: string; jsonLd: object;
}) {
  return (
    <>
      <Header solid />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org", "@type": "BreadcrumbList",
        itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.label, ...(c.href ? { item: `${SITE_URL}${c.href}` } : {}) })),
      }).replace(/</g, "\\u003c") }} />
      <div className="page-head">
        <div className="container">
          <nav className="crumbs" aria-label="פירורי לחם">{crumbs.map((c, i) => <span key={i}>{i > 0 && " / "}{c.href ? <Link href={c.href}>{c.label}</Link> : c.label}</span>)}</nav>
          <h1>{h1}</h1>
          <p>{intro}</p>
        </div>
      </div>
      <section className="section landing">
        <div className="container">
          {stats.length > 0 && <div className="landing__stats">{stats.map((s) => <div key={s.label}><span>{s.label}</span><strong className="num">{s.value}</strong></div>)}</div>}
          <div className="landing__bar">
            <h2>{cars.length ? "העסקאות הכי משתלמות עכשיו" : "אין כרגע רכבים זמינים"}</h2>
            <Link href={searchHref} className="btn btn--primary btn--sm">לחיפוש וסינון מתקדם</Link>
          </div>
          <div className="results-grid">{cars.map((s) => <DealCard key={s.listing.id} s={s} />)}</div>
          {links.length > 0 && (
            <nav className="landing__links" aria-label={linksTitle}>
              <h2>{linksTitle}</h2>
              <ul>{links.map((l) => <li key={l.href}><Link href={l.href}>{l.label}</Link>{l.meta && <span>{l.meta}</span>}</li>)}</ul>
            </nav>
          )}
        </div>
      </section>
      <Footer />
    </>
  );
}
