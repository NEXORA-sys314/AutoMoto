import { unstable_cache } from "next/cache";
import type { Listing } from "./types";
import { getPool } from "./pool";
import { findDeals, seenAt, type DealRow } from "./deals";
import { showcaseListings } from "./showcase";
import { makeModelIndex } from "./valuation";
import { computeInsights } from "./insights";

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
  seenAt: string; previousPrice?: number; estimate: number; comparables: number; confidence?: number; floor?: number;
  gross: number; pct: number; prep: number; net: number; roi: number; speed: DealRow["speed"]; medianDaysListed: number | null;
  suspicious: boolean; score: number; sample?: boolean;
  /** Fields for the demo account's sample listings, which have no page elsewhere. */
  fuel?: string; gearbox?: string; images?: string[];
}

const slim = ({ l, m, gross, pct, prep, net, roi, speed, medianDaysListed, suspicious, score }: DealRow, sample = false): CachedDeal => ({
  id: l.id, title: l.title, make: l.make, model: l.model, year: l.year, km: l.km, hand: l.hand, price: l.price,
  city: l.city, region: l.region, imageUrl: l.imageUrl ?? l.images?.[0], sourceHost: l.sourceHost, sourceUrl: l.sourceUrl,
  sellerType: l.sellerType, seenAt: seenAt(l), previousPrice: l.previousPrice,
  estimate: m.estimate, comparables: m.comparables, confidence: m.confidence, floor: m.floor,
  gross, pct, prep, net, roi, speed, medianDaysListed, suspicious, score,
  ...(sample ? { sample: true, fuel: l.fuel, gearbox: l.gearbox, images: l.images } : {}),
});

async function compute(): Promise<{ real: CachedDeal[]; samples: CachedDeal[] }> {
  const pool = await getPool({ includeDemo: false });
  const now = new Date();
  const extra: Listing[] = showcaseListings(pool, now);
  const rows = findDeals(pool, { minGapPct: LOOSEST_GAP }, now, extra);
  const real: CachedDeal[] = [], samples: CachedDeal[] = [];
  for (const r of rows) (r.l.source === "demo" && r.l.id.startsWith("show-") ? samples : real).push(slim(r, r.l.id.startsWith("show-")));
  return { real, samples };
}

export const cachedDeals = unstable_cache(compute, ["dealer-deals-v1"], { revalidate: REVALIDATE });

/** Make → models, for the filter dropdowns and the calculator. */
export const cachedModelIndex = unstable_cache(async () => makeModelIndex(await getPool({ includeDemo: false })), ["model-index-v1"], { revalidate: REVALIDATE });

/** Market overview for the calculator page. */
export const cachedMarketView = unstable_cache(async () => {
  const ins = computeInsights(await getPool({ includeDemo: false }));
  return { chart: ins.chart, bestMakes: ins.bestMakes, total: ins.totalListings };
}, ["market-view-v1"], { revalidate: REVALIDATE });
