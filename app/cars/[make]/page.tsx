import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LandingPage from "@/components/LandingPage";
import { findMake, groupByMake, publicPool } from "@/lib/landing";
import { rankListings } from "@/lib/scoring";
import { SITE_URL, slug } from "@/lib/site";
import { ils, makeHe } from "@/lib/i18n";

export const revalidate = 1800;
type P = { params: Promise<{ make: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { make } = await params;
  const g = findMake(groupByMake(await publicPool()), make);
  if (!g) return { title: "לא נמצא", robots: { index: false } };
  const he = makeHe(g.make);
  return {
    title: `${he} יד שנייה למכירה — ${g.count} רכבים`,
    description: `${g.count} רכבי ${he} יד שנייה למכירה: ${g.models.slice(0, 5).map((m) => m.model).join(", ")} ועוד. השוואה לשווי השוק, מחירים מ־${ils(Math.min(...g.models.map((m) => m.min)))}.`,
    alternates: { canonical: `/cars/${slug(g.make)}` },
  };
}

export default async function MakePage({ params }: P) {
  const { make } = await params;
  const pool = await publicPool();
  const g = findMake(groupByMake(pool), make);
  if (!g) notFound();
  const he = makeHe(g.make);
  const cars = rankListings(pool, { makes: [g.make] }, 24);
  const avg = Math.round(pool.filter((l) => l.make === g.make).reduce((a, l) => a + l.price, 0) / g.count);
  return (
    <LandingPage
      crumbs={[{ href: "/", label: "דף הבית" }, { href: "/cars", label: "רכבים לפי יצרן" }, { label: he }]}
      h1={`${he} יד שנייה למכירה`}
      intro={`${g.count.toLocaleString("he-IL")} רכבי ${he} שמוצעים עכשיו למכירה, מיד2, Marketplace ומגרשים. כל רכב מושווה לשווי השוק של דגמים זהים.`}
      stats={[{ label: "רכבים למכירה", value: g.count.toLocaleString("he-IL") }, { label: "מחיר ממוצע", value: ils(avg) }, { label: "דגמים", value: String(g.models.length) }]}
      cars={cars}
      linksTitle={`כל הדגמים של ${he}`}
      links={g.models.map((m) => ({ href: `/cars/${slug(g.make)}/${slug(m.model)}`, label: `${he} ${m.model}`, meta: `${m.count} · ממוצע ${ils(m.avg)}` }))}
      searchHref={`/search?make=${encodeURIComponent(g.make)}`}
      jsonLd={{ "@context": "https://schema.org", "@type": "CollectionPage", name: `${he} יד שנייה למכירה`, url: `${SITE_URL}/cars/${slug(g.make)}`,
        mainEntity: { "@type": "ItemList", numberOfItems: cars.length, itemListElement: cars.map((s, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}/car/${s.listing.id}` })) } }}
    />
  );
}
