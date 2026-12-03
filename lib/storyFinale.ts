import type { Listing } from "./types";
import type { MakeInsight } from "./insights";
import { computeInsights } from "./insights";
import { findDeals } from "./deals";
import { getPool } from "./pool";

/** What the story's closing scene shows on its right half: the market chart and the six best deals right now. */
export interface FinaleDeal { id: string; make: string; model: string; year: number; km: number; price: number; estimate: number; pct: number; image?: string }
export interface FinaleData { chart: MakeInsight[]; deals: FinaleDeal[] }

export function finaleFrom(pool: Listing[], now = new Date()): FinaleData {
  // The same per-make comparison as the market page chart, and the deal hunt's default ranking.
  const chart = computeInsights(pool, now).chart.slice(0, 5);
  const deals = findDeals(pool, {}, now)
    .filter((r) => r.l.imageUrl || r.l.images?.length)
    .slice(0, 6)
    .map(({ l, m, pct }) => ({
      id: l.id, make: l.make, model: l.model, year: l.year, km: l.km, price: l.price,
      estimate: Math.round(m.estimate / 500) * 500, pct, image: l.imageUrl ?? l.images?.[0],
    }));
  return { chart, deals };
}

export async function storyFinale(): Promise<FinaleData> {
  try { return finaleFrom(await getPool({ includeDemo: false })); }
  catch (e) { console.error("story finale data", e); return { chart: [], deals: [] }; }
}
