import type { SourceAdapter } from "./index";
import type { Listing } from "../types";

/**
 * Yad2 has no public API and its terms prohibit automated scraping, so this
 * adapter does NOT scrape yad2.co.il. It reads a JSON feed you are licensed to
 * use (a data partner, a Yad2 business agreement, or your own export) from
 * YAD2_FEED_URL. Expected shape: an array of objects with Listing fields.
 */
export const yad2Source: SourceAdapter = {
  id: "yad2",
  name: "Yad2",
  mode: "pull",
  enabled: () => Boolean(process.env.YAD2_FEED_URL),
  howItWorks: "Pulls from a licensed JSON feed (YAD2_FEED_URL). Users can also paste any Yad2 ad text.",
  async fetchListings(): Promise<Listing[]> {
    const res = await fetch(process.env.YAD2_FEED_URL!, { headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(`Feed returned ${res.status}`);
    const rows = (await res.json()) as Partial<Listing>[];
    return rows
      .filter((r) => r.make && r.model && r.year && r.price)
      .map((r, i) => ({
        ...r,
        id: r.id ? `yad2-${r.id}` : `yad2-feed-${i}`,
        source: "yad2",
        title: r.title ?? `${r.make} ${r.model} ${r.year}`,
        km: r.km ?? 0,
        postedAt: r.postedAt ?? new Date().toISOString(),
      })) as Listing[];
  },
};
