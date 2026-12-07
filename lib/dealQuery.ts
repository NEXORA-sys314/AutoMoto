import { canonKey, canonMake } from "./carNames";
import type { CachedDeal } from "./dealCache";

/** Deal-hunt filters, shared by the screen and the assistant. */
export interface DealFilter {
  maxPrice?: number; minPrice?: number; makes?: string[]; models?: string[]; minYear?: number; maxYear?: number; maxKm?: number;
  regions?: string[]; privateOnly?: boolean; minGapPct?: number; sort?: "roi" | "profit" | "pct" | "new" | "sell"; minSell?: number;
  /** Only ads that cut their price / were listed in the last `newDays` days (links from the market overview). */
  dropOnly?: boolean; newDays?: number;
}
type F = DealFilter;
const lc = (s: string) => s.toLowerCase();

/** The same filters as findDeals, applied to the cached deal list. */
export function matchesDeal(f: F) {
  const minGap = (f.minGapPct ?? 7) / 100;
  const makes = f.makes?.map((m) => lc(canonMake(m)));
  const models = f.models?.length ? new Set(f.models) : null;
  const narrowed = new Set([...(models ?? [])].map((k) => k.split("|")[0]));
  return (d: CachedDeal) => {
    if (d.price / d.estimate > 1 - minGap) return false;
    if (f.maxPrice && d.price > f.maxPrice) return false;
    if (f.minPrice && d.price < f.minPrice) return false;
    if (makes?.length && !makes.includes(lc(canonMake(d.make)))) return false;
    const key = canonKey(d);
    if (models && narrowed.has(key.split("|")[0]) && !models.has(key)) return false;
    if (f.minYear && d.year < f.minYear) return false;
    if (f.maxYear && d.year > f.maxYear) return false;
    if (f.maxKm && d.km > f.maxKm) return false;
    if (f.regions?.length && (!d.region || !f.regions.includes(d.region))) return false;
    if (f.privateOnly && d.sellerType === "dealer") return false;
    if (f.minSell && d.sell < f.minSell) return false;
    if (f.dropOnly && !d.drop) return false;
    if (f.newDays && (!d.listedAt || Date.now() - Date.parse(d.listedAt) > f.newDays * 86400000)) return false;
    return true;
  };
}

export function sortDeals(rows: CachedDeal[], sort: NonNullable<F["sort"]>) {
  return rows.sort((a, b) =>
    sort === "new" ? +new Date(b.seenAt) - +new Date(a.seenAt)
    : sort === "sell" ? b.sell - a.sell || b.score - a.score
    : sort === "pct" ? b.pct - a.pct
    : sort === "profit" ? b.net - a.net
    : b.score - a.score);
}

export function summarizeDeals(rows: CachedDeal[]) {
  if (!rows.length) return null;
  const avg = (f: (r: CachedDeal) => number) => Math.round(rows.reduce((s, r) => s + f(r), 0) / rows.length);
  return {
    count: rows.length, avgBuy: avg((r) => r.price), avgSale: avg((r) => r.estimate * 0.97), avgPrep: avg((r) => r.prep),
    avgNet: avg((r) => r.net), avgRoi: Math.round((rows.reduce((s, r) => s + r.roi, 0) / rows.length) * 10) / 10,
  };
}
