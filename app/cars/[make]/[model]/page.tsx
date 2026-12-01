import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LandingPage from "@/components/LandingPage";
import { findMake, groupByMake, publicPool } from "@/lib/landing";
import { rankListings } from "@/lib/scoring";
import { SITE_URL, slug } from "@/lib/site";
import { ils, makeHe } from "@/lib/i18n";
import type { Listing } from "@/lib/types";

export const revalidate = 1800;
type P = { params: Promise<{ make: string; model: string }> };

async function resolve(makeSlug: string, modelSlug: string) {
  const pool = await publicPool();
  const groups = groupByMake(pool);
  const g = findMake(groups, makeSlug);
  const m = g?.models.find((x) => slug(x.model) === decodeURIComponent(modelSlug).toLowerCase());
  if (!g || !m) return null;
  const cars = pool.filter((l) => l.make === g.make && l.model === m.model);
  return { pool, g, m, cars };
}
const range = (cars: Listing[]) => { const y = cars.map((c) => c.year); return Math.min(...y) === Math.max(...y) ? `${Math.min(...y)}` : `${Math.min(...y)}–${Math.max(...y)}`; };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { make, model } = await params;
  const r = await resolve(make, model);
  if (!r) return { title: "לא נמצא", robots: { index: false } };
  const name = `${makeHe(r.g.make)} ${r.m.model}`;
  return {
    title: `${name} יד שנייה למכירה — ${r.m.count} רכבים, מחיר ממוצע ${ils(r.m.avg)}`,
    description: `${r.m.count} רכבי ${name} יד שנייה למכירה, שנתונים ${range(r.cars)}, מחירים מ־${ils(r.m.min)}. כל מודעה מושווית לשווי השוק כדי שתדעו אם זו עסקה טובה.`,
    alternates: { canonical: `/cars/${slug(r.g.make)}/${slug(r.m.model)}` },
  };
}

export default async function ModelPage({ params }: P) {
  const { make, model } = await params;
  const r = await resolve(make, model);
  if (!r) notFound();
  const { pool, g, m, cars: all } = r;
  const he = makeHe(g.make), name = `${he} ${m.model}`;
  const cars = rankListings(pool, { makes: [g.make], models: [m.model] }, 24);
  const prices = all.map((c) => c.price);
  const others = g.models.filter((x) => x.model !== m.model);
  return (
    <LandingPage
      crumbs={[{ href: "/", label: "דף הבית" }, { href: "/cars", label: "רכבים לפי יצרן" }, { href: `/cars/${slug(g.make)}`, label: he }, { label: m.model }]}
      h1={`${name} יד שנייה למכירה`}
      intro={`${m.count} רכבי ${name} מוצעים עכשיו למכירה, שנתונים ${range(all)}. המחיר הממוצע ${ils(m.avg)}. בדקו כמה שווה ${name} במחשבון שווי הרכב.`}
      stats={[{ label: "רכבים למכירה", value: String(m.count) }, { label: "מחיר ממוצע", value: ils(m.avg) }, { label: "הכי זול", value: ils(Math.min(...prices)) }, { label: "שנתונים", value: range(all) }]}
      cars={cars}
      linksTitle={`דגמים נוספים של ${he}`}
      links={others.map((x) => ({ href: `/cars/${slug(g.make)}/${slug(x.model)}`, label: `${he} ${x.model}`, meta: `${x.count} · ממוצע ${ils(x.avg)}` }))}
      searchHref={`/search?make=${encodeURIComponent(g.make)}&model=${encodeURIComponent(m.model)}`}
      jsonLd={{ "@context": "https://schema.org", "@type": "Product", name: `${name} יד שנייה`, brand: { "@type": "Brand", name: g.make },
        offers: { "@type": "AggregateOffer", priceCurrency: "ILS", lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: m.count },
        url: `${SITE_URL}/cars/${slug(g.make)}/${slug(m.model)}` }}
    />
  );
}
