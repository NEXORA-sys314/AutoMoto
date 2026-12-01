import type { MetadataRoute } from "next";
import { getPool } from "@/lib/pool";
import { SITE_URL, slug } from "@/lib/site";

export const revalidate = 3600;

/** Main pages, make/model landing pages and every live car page. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const pages: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/search`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE_URL}/cars`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/market`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/sell`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
  ];
  const pool = (await getPool({ includeDemo: false })).filter((l) => !l.id.startsWith("demo-") && !l.id.startsWith("mine-"));
  const makes = new Map<string, Set<string>>();
  for (const l of pool) { const m = makes.get(l.make) ?? new Set(); m.add(l.model); makes.set(l.make, m); }
  for (const [make, models] of makes) {
    pages.push({ url: `${SITE_URL}/cars/${slug(make)}`, lastModified: now, changeFrequency: "daily", priority: 0.8 });
    for (const model of models) pages.push({ url: `${SITE_URL}/cars/${slug(make)}/${slug(model)}`, lastModified: now, changeFrequency: "daily", priority: 0.7 });
  }
  for (const l of pool.slice(0, 40000)) {
    pages.push({ url: `${SITE_URL}/car/${l.id}`, lastModified: new Date(l.firstSeen ?? l.postedAt), changeFrequency: "weekly", priority: 0.5 });
  }
  return pages;
}
