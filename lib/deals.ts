import type { Listing, MarketEstimate } from "./types";
import { estimateMarket } from "./market";
import { canonKey, canonMake } from "./carNames";
import { estimatePrep } from "./flip";

export type DealSort = "roi" | "profit" | "pct" | "new";
export interface DealFilters {
  maxPrice?: number; minPrice?: number; makes?: string[]; minYear?: number; maxYear?: number; maxKm?: number;
  regions?: string[]; privateOnly?: boolean; minGapPct?: number; sort?: DealSort;
  /** Specific models as canonKey()s ("kia|picanto"), so "Picanto", "פיקנטו" and "PICANTO" all match. */
  models?: string[];
}
export interface DealRow {
  l: Listing; m: MarketEstimate;
  /** Typical sale price (3% under the market estimate) minus the asking price. */
  gross: number; pct: number;
  /** Estimated preparation and selling costs, and what is left after them. */
  prep: number; net: number;
  /** Net profit per shekel put in (purchase + preparation), in %. */
  roi: number;
  speed: "fast" | "medium" | "slow" | "unknown"; medianDaysListed: number | null;
  /** Ranking score: return on spend, discounted for shaky valuations and slow-selling models. */
  score: number;
  /** Asking under the cheapest believable price for such a car: check it before buying. */
  suspicious: boolean;
}

const lc = (s: string) => s.toLowerCase();
export const seenAt = (l: Listing) => l.firstSeen ?? l.postedAt;
/** The smallest net profit worth the time and risk of a flip. */
export const MIN_NET = 3000;
const SPEED_FACTOR = { fast: 1.1, medium: 1, slow: 0.8, unknown: 0.9 } as const;

function median(xs: number[]) { const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }

/** Days similar cars (same model, year ±2) have been on sale, from one pass over the pool. */
function speedIndex(pool: Listing[], now: Date) {
  const byKey = new Map<string, { year: number; days: number }[]>();
  for (const l of pool) {
    const from = [l.postedAt, l.firstSeen].filter(Boolean).map((d) => (now.getTime() - new Date(d!).getTime()) / 86400000).filter((d) => Number.isFinite(d) && d >= 0);
    if (!from.length) continue;
    const k = canonKey(l), arr = byKey.get(k);
    const v = { year: l.year, days: Math.max(...from) };
    if (arr) arr.push(v); else byKey.set(k, [v]);
  }
  const memo = new Map<string, { speed: DealRow["speed"]; med: number | null }>();
  return (l: Listing) => {
    const k = canonKey(l), mk = `${k}|${l.year}`;
    let r = memo.get(mk);
    if (!r) {
      const ds = (byKey.get(k) ?? []).filter((x) => Math.abs(x.year - l.year) <= 2).map((x) => x.days);
      if (ds.length < 3) r = { speed: "unknown", med: null };
      else { const med = Math.round(median(ds)); r = { speed: med <= 14 ? "fast" : med <= 35 ? "medium" : "slow", med }; }
      memo.set(mk, r);
    }
    return r;
  };
}

/**
 * Used cars listed under their market value, ranked by default by return on spend:
 *   net = typical sale price − asking price − preparation costs
 *   roi = net ÷ (asking price + preparation)
 * so a ₪40k car that nets ₪8k ranks above a ₪200k car that nets ₪10k. The ROI is discounted when
 * the valuation rests on few or disagreeing comparables, and for models that sell slowly.
 * Left out: new cars, valuations from fewer than 4 comparables or with low confidence, nets under
 * MIN_NET, and asks under 55% of the estimate (usually a monthly payment, a down payment, a wreck or a typo).
 * `extra` listings are scored the same way but never used as comparables.
 */
export function findDeals(pool: Listing[], f: DealFilters = {}, now = new Date(), extra: Listing[] = []): DealRow[] {
  const minGap = (f.minGapPct ?? 7) / 100;
  const makes = f.makes?.map((m) => lc(canonMake(m)));
  // A make with models picked is narrowed to those models; a make without any stays whole.
  const models = f.models?.length ? new Set(f.models) : null;
  const narrowed = new Set([...(models ?? [])].map((k) => k.split("|")[0]));
  const speedOf = speedIndex(pool, now);
  const rows: DealRow[] = [];
  // `extra` are candidates valued against the pool without joining it (the demo account's sample listings).
  for (const l of extra.length ? [...pool, ...extra] : pool) {
    if (l.price < 5000 || l.id.startsWith("demo-")) continue;
    if (l.km <= 500 && l.year >= now.getFullYear() - 1) continue; // a new car
    if (f.maxPrice && l.price > f.maxPrice) continue;
    if (f.minPrice && l.price < f.minPrice) continue;
    if (makes?.length && !makes.includes(lc(canonMake(l.make)))) continue;
    if (models && narrowed.has(canonKey(l).split("|")[0]) && !models.has(canonKey(l))) continue;
    if (f.minYear && l.year < f.minYear) continue;
    if (f.maxYear && l.year > f.maxYear) continue;
    if (f.maxKm && l.km > f.maxKm) continue;
    if (f.regions?.length && (!l.region || !f.regions.includes(l.region))) continue;
    if (f.privateOnly && l.sellerType === "dealer") continue;
    const m = estimateMarket(l, pool, now);
    if (m.method !== "comparables" || m.comparables < 4 || (m.confidence ?? 1) < 0.3) continue;
    const ratio = l.price / m.estimate;
    if (ratio < 0.55 || ratio > 1 - minGap) continue;
    const sale = m.estimate * 0.97;
    const prep = estimatePrep(l, now);
    const net = Math.round(sale - l.price - prep);
    if (net < MIN_NET) continue;
    const roi = net / (l.price + prep);
    const sp = speedOf(l);
    // A price under the believable floor usually hides something (fault, accident, a down payment as the price):
    // rank it as if it cost the floor, a little lower still, so the list opens with deals that can really close.
    const suspicious = !!m.floor && l.price < m.floor;
    const rankRoi = suspicious ? 0.8 * (sale - m.floor! - prep) / (m.floor! + prep) : roi;
    // Unknown mileage is a risk the valuation can't see: rank those lower.
    const score = rankRoi * (0.4 + 0.6 * (m.confidence ?? 0.5)) * SPEED_FACTOR[sp.speed] * (l.km > 500 ? 1 : 0.75);
    rows.push({
      l, m, gross: Math.round(sale - l.price), pct: Math.round((1 - ratio) * 100), prep, net,
      roi: Math.round(roi * 1000) / 10, speed: sp.speed, medianDaysListed: sp.med, score,
      suspicious,
    });
  }
  const sort = f.sort ?? "roi";
  rows.sort((a, b) =>
    sort === "new" ? +new Date(seenAt(b.l)) - +new Date(seenAt(a.l))
    : sort === "pct" ? b.pct - a.pct
    : sort === "profit" ? b.net - a.net
    : b.score - a.score);
  return rows;
}

export interface DealSummary { count: number; avgBuy: number; avgSale: number; avgPrep: number; avgNet: number; avgRoi: number }

/** Averages over the deals found: what such a car costs to buy, sells for, and needs in preparation. */
export function summarizeDeals(rows: DealRow[]): DealSummary | null {
  if (!rows.length) return null;
  const avg = (f: (r: DealRow) => number) => Math.round(rows.reduce((s, r) => s + f(r), 0) / rows.length);
  return {
    count: rows.length, avgBuy: avg((r) => r.l.price), avgSale: avg((r) => r.m.estimate * 0.97), avgPrep: avg((r) => r.prep),
    avgNet: avg((r) => r.net), avgRoi: Math.round((rows.reduce((s, r) => s + r.roi, 0) / rows.length) * 10) / 10,
  };
}
