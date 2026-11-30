import type { Listing, MarketEstimate } from "./types";
import { findCatalogModel } from "./data/catalog";

const KM_PER_YEAR = 15000;

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Normalize a comparable's price to the target's year/km so medians are fair. */
export function adjustPrice(comp: Listing, target: Listing): number {
  const yearAdj = Math.pow(1 / 0.87, target.year - comp.year);
  // Unknown mileage (0) on either side: no adjustment.
  const kmDiff = comp.km > 0 && target.km > 0 ? (comp.km - target.km) / KM_PER_YEAR : 0; // in "years of driving"
  const kmAdj = 1 + kmDiff * 0.03;
  return comp.price * yearAdj * kmAdj;
}

/**
 * Estimate the fair price for a listing. Uses comparables from the current
 * pool (same make/model, year ±2); falls back to a depreciation curve.
 */
const indexes = new WeakMap<Listing[], Map<string, Listing[]>>();
const keyOf = (l: Pick<Listing, "make" | "model">) => `${l.make.toLowerCase()}|${l.model.toLowerCase()}`;

function byModel(pool: Listing[]): Map<string, Listing[]> {
  let idx = indexes.get(pool);
  if (!idx) {
    idx = new Map();
    for (const l of pool) {
      const k = keyOf(l);
      const arr = idx.get(k);
      if (arr) arr.push(l); else idx.set(k, [l]);
    }
    indexes.set(pool, idx);
  }
  return idx;
}

export function estimateMarket(target: Listing, pool: Listing[], now = new Date()): MarketEstimate {
  const allComps = (byModel(pool).get(keyOf(target)) ?? []).filter(
    (l) => l.id !== target.id && Math.abs(l.year - target.year) <= 2 && l.price > 0,
  );
  // Prefer real listings (imported or ingested) over generated demo data.
  const real = allComps.filter((l) => !l.id.startsWith("demo-"));
  const comps = real.length >= 3 ? real : allComps;
  if (comps.length >= 3) {
    const adjusted = comps.map((c) => adjustPrice(c, target));
    const est = median(adjusted);
    const sorted = adjusted.sort((a, b) => a - b);
    const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
    return {
      estimate: Math.round(est),
      low: Math.round(Math.min(q(0.25), est * 0.93)),
      high: Math.round(Math.max(q(0.75), est * 1.07)),
      comparables: comps.length,
      method: "comparables",
    };
  }
  const cat = findCatalogModel(target.make, target.model);
  const age = Math.max(0, now.getFullYear() - target.year);
  const newPrice = cat?.newPrice ?? target.price * Math.pow(1 / 0.87, age); // unknown model: assume listed price is fair
  const kmExcess = target.km > 0 ? (target.km - age * KM_PER_YEAR) / KM_PER_YEAR : 0;
  const est = newPrice * Math.pow(0.87, age) * (1 - Math.max(-0.05, kmExcess * 0.03)) * (1 - ((target.hand ?? 1) - 1) * 0.04);
  return {
    estimate: Math.round(est),
    low: Math.round(est * 0.88),
    high: Math.round(est * 1.12),
    comparables: comps.length,
    method: "depreciation",
  };
}
