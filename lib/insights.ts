import type { Listing, ScoredListing } from "./types";
import { scoreListing } from "./scoring";

export interface MakeInsight { make: string; avgAsking: number; avgMarket: number; avgDiscountPct: number; count: number }

export interface Insights {
  totalListings: number;
  dealsThisWeek: number;
  avgSavings: number; // ILS, among good/great deals
  avgSavingsPct: number;
  bestMakes: MakeInsight[];
  chart: MakeInsight[];
  hotDeals: ScoredListing[];
}

export function computeInsights(pool: Listing[], now = new Date()): Insights {
  const scored = pool.filter((l) => l.price > 0).map((l) => scoreListing(l, {}, pool, now));
  const weekAgo = now.getTime() - 7 * 86400000;
  const deals = scored.filter((s) => s.dealRating === "great" || s.dealRating === "good");
  const weekDeals = deals.filter((s) => new Date(s.listing.postedAt).getTime() >= weekAgo);
  const savings = deals.map((s) => s.market.estimate - s.listing.price);
  const avgSavings = savings.length ? savings.reduce((a, b) => a + b, 0) / savings.length : 0;
  const avgSavingsPct = deals.length ? deals.reduce((a, s) => a + (1 - s.listing.price / s.market.estimate) * 100, 0) / deals.length : 0;

  const byMake = new Map<string, ScoredListing[]>();
  for (const s of scored) byMake.set(s.listing.make, [...(byMake.get(s.listing.make) ?? []), s]);
  const makes: MakeInsight[] = [...byMake.entries()]
    .filter(([, xs]) => xs.length >= 3)
    .map(([make, xs]) => {
      const avgAsking = xs.reduce((a, s) => a + s.listing.price, 0) / xs.length;
      const avgMarket = xs.reduce((a, s) => a + s.market.estimate, 0) / xs.length;
      return { make, avgAsking, avgMarket, avgDiscountPct: (1 - avgAsking / avgMarket) * 100, count: xs.length };
    });
  const bestMakes = [...makes].sort((a, b) => b.avgDiscountPct - a.avgDiscountPct).slice(0, 5);
  const chart = [...makes].sort((a, b) => b.count - a.count).slice(0, 7);

  const hotDeals = [...deals].sort((a, b) => b.dealScore - a.dealScore || b.matchScore - a.matchScore).slice(0, 8);

  return { totalListings: pool.length, dealsThisWeek: weekDeals.length, avgSavings, avgSavingsPct, bestMakes, chart, hotDeals };
}
