import type { Listing, MarketEstimate } from "./types";
import { estimateMarket } from "./market";

export interface DealFilters {
  maxPrice?: number; minPrice?: number; makes?: string[]; minYear?: number; maxYear?: number; maxKm?: number;
  regions?: string[]; privateOnly?: boolean; minGapPct?: number; sort?: "profit" | "pct" | "new";
}
export interface DealRow { l: Listing; m: MarketEstimate; gross: number; pct: number }

const lc = (s: string) => s.toLowerCase();
export const seenAt = (l: Listing) => l.firstSeen ?? l.postedAt;

/**
 * Cars listed under their market value, ranked by gross profit:
 * typical selling price (3% under the market estimate) minus the asking price.
 * Only cars valued from at least 4 real comparables; asks under half the estimate are left out
 * (usually a monthly payment, a down payment, a wreck or a typo).
 */
export function findDeals(pool: Listing[], f: DealFilters = {}, now = new Date()): DealRow[] {
  const minGap = (f.minGapPct ?? 7) / 100;
  const makes = f.makes?.map(lc);
  const rows: DealRow[] = [];
  for (const l of pool) {
    if (l.price < 5000 || l.id.startsWith("demo-")) continue;
    if (f.maxPrice && l.price > f.maxPrice) continue;
    if (f.minPrice && l.price < f.minPrice) continue;
    if (makes?.length && !makes.includes(lc(l.make))) continue;
    if (f.minYear && l.year < f.minYear) continue;
    if (f.maxYear && l.year > f.maxYear) continue;
    if (f.maxKm && l.km > f.maxKm) continue;
    if (f.regions?.length && (!l.region || !f.regions.includes(l.region))) continue;
    if (f.privateOnly && l.sellerType === "dealer") continue;
    const m = estimateMarket(l, pool, now);
    if (m.method !== "comparables" || m.comparables < 4) continue;
    const ratio = l.price / m.estimate;
    if (ratio < 0.5 || ratio > 1 - minGap) continue;
    rows.push({ l, m, gross: Math.round(m.estimate * 0.97 - l.price), pct: Math.round((1 - ratio) * 100) });
  }
  const sort = f.sort ?? "profit";
  rows.sort((a, b) => sort === "new" ? +new Date(seenAt(b.l)) - +new Date(seenAt(a.l)) : sort === "pct" ? b.pct - a.pct : b.gross - a.gross);
  return rows;
}
