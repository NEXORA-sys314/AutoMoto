import { unstable_cache } from "next/cache";
import type { Listing } from "./types";
import { getPool } from "./pool";
import { findDeals, seenAt, type DealRow } from "./deals";
import { showcaseListings } from "./showcase";
import { makeModelIndex } from "./valuation";
import { computeInsights } from "./insights";
import { loadModelStats, loadRepublished, priceDrop, statsFor, type ModelYearStats, type Republished } from "./marketHistory";
import { sellScore, similarIndex, type SellInput } from "./sellability";
import { buildMarket, firstSyncByHost, listedAt } from "./marketOverview";

/**
 * Scoring every listing against the market takes seconds (and loading the pool more on a cold
 * server), so the dealer screens read precomputed results from the shared data cache instead:
 * all deals at the loosest discount the hunt offers (5%), refreshed every 10 minutes in the
 * background. Filters and sorting then run on this short list per request.
 */
const REVALIDATE = 600;
export const LOOSEST_GAP = 5;

export interface CachedDeal {
  id: string; title: string; make: string; model: string; year: number; km: number; hand?: number; price: number;
  city?: string; region?: string; imageUrl?: string; sourceHost?: string; sourceUrl?: string; sellerType?: string;
  seenAt: string; /** When the ad entered the market, if known (see listedAt). */ listedAt?: string; previousPrice?: number; estimate: number; comparables: number; confidence?: number; floor?: number;
  gross: number; pct: number; prep: number; net: number; roi: number; speed: DealRow["speed"]; medianDaysListed: number | null;
  suspicious: boolean; score: number; sample?: boolean;
  /** Sellability 0–100 and the inputs it was computed from (the breakdown is rebuilt from them on screen). */
  sell: number; sellIn: SellInput;
  /** Price cut since the ad was first seen. */
  drop?: { from: number; pct: number };
  /** Looks like a car removed earlier and posted again. */
  republished?: { prevPrice: number; gapDays: number };
  /** Fields for the demo account's sample listings, which have no page elsewhere. */
  fuel?: string; gearbox?: string; images?: string[];
}

interface Extras { first: Map<string, number>; sell: number; sellIn: SellInput; drop?: CachedDeal["drop"]; republished?: CachedDeal["republished"] }
const slim = ({ l, m, gross, pct, prep, net, roi, speed, medianDaysListed, suspicious, score }: DealRow, { first, ...x }: Extras, sample = false): CachedDeal => ({
  id: l.id, title: l.title, make: l.make, model: l.model, year: l.year, km: l.km, hand: l.hand, price: l.price,
  city: l.city, region: l.region, imageUrl: l.imageUrl ?? l.images?.[0], sourceHost: l.sourceHost, sourceUrl: l.sourceUrl,
  sellerType: l.sellerType, seenAt: seenAt(l), listedAt: listedAt(l, first), previousPrice: l.previousPrice,
  estimate: m.estimate, comparables: m.comparables, confidence: m.confidence, floor: m.floor,
  gross, pct, prep, net, roi, speed, medianDaysListed, suspicious, score, ...x,
  ...(sample ? { sample: true, fuel: l.fuel, gearbox: l.gearbox, images: l.images } : {}),
});

async function compute(): Promise<{ real: CachedDeal[]; samples: CachedDeal[] }> {
  const pool = await getPool({ includeDemo: false, strict: true });
  const now = new Date();
  const extra: Listing[] = showcaseListings(pool, now);
  const rows = findDeals(pool, { minGapPct: LOOSEST_GAP }, now, extra);
  const { stats, republished, historyDays } = await history(now);
  const similar = similarIndex(pool, now);
  const first = firstSyncByHost(pool);
  const real: CachedDeal[] = [], samples: CachedDeal[] = [];
  for (const r of rows) {
    const sim = similar(r.l), h = statsFor(stats, r.l);
    const sellIn: SellInput = { price: r.l.price, estimate: r.m.estimate, supply: sim.supply, medianDaysListed: sim.medianDaysListed, history: h, historyDays };
    const rp = republished.get(r.l.id);
    const x: Extras = {
      first,
      sell: sellScore(sellIn).score, sellIn, drop: priceDrop(r.l) ?? undefined,
      republished: rp ? { prevPrice: rp.prevPrice, gapDays: Math.max(0, Math.round((new Date(seenAt(r.l)).getTime() - new Date(rp.prevLastSeen).getTime()) / 86400000)) } : undefined,
    };
    const sample = r.l.id.startsWith("show-");
    (r.l.source === "demo" && sample ? samples : real).push(slim(r, x, sample));
  }
  return { real, samples };
}

/** Market history for scoring; the screens still work (without it) if the database call fails. */
async function history(now: Date): Promise<{ stats: Map<string, ModelYearStats>; republished: Map<string, Republished>; historyDays: number }> {
  const [stats, republished] = await Promise.all([
    loadModelStats().catch((e) => { console.error("model stats:", e); return new Map<string, ModelYearStats>(); }),
    loadRepublished().catch((e) => { console.error("republished:", e); return new Map<string, Republished>(); }),
  ]);
  let since = now.getTime();
  for (const s of stats.values()) if (s.since) since = Math.min(since, new Date(s.since).getTime());
  return { stats, republished, historyDays: Math.floor((now.getTime() - since) / 86400000) };
}
export const cachedHistory = unstable_cache(async () => {
  const h = await history(new Date());
  return { stats: [...h.stats.entries()], historyDays: h.historyDays };
}, ["market-history-v1"], { revalidate: REVALIDATE });

export const cachedDeals = unstable_cache(compute, ["dealer-deals-v3"], { revalidate: REVALIDATE });

/** Make → models, for the filter dropdowns and the calculator. */
export const cachedModelIndex = unstable_cache(async () => makeModelIndex(await getPool({ includeDemo: false, strict: true })), ["model-index-v1"], { revalidate: REVALIDATE });

/** Market overview for the calculator page. */
export const cachedMarketView = unstable_cache(async () => {
  const ins = computeInsights(await getPool({ includeDemo: false, strict: true }));
  return { chart: ins.chart, bestMakes: ins.bestMakes, total: ins.totalListings };
}, ["market-view-v1"], { revalidate: REVALIDATE });

/** The dealer market overview and the makes/models views (lib/marketOverview). */
export const cachedMarket = unstable_cache(async () => {
  const now = new Date();
  const [pool, { real, samples }, h] = await Promise.all([getPool({ includeDemo: false, strict: true }), cachedDeals(), history(now)]);
  return buildMarket(pool, [...real, ...samples], h.stats, h.historyDays, now);
}, ["dealer-market-v2"], { revalidate: REVALIDATE });
