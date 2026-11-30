import type { Listing, ScoredListing } from "./types";
import { adjustPrice, estimateMarket } from "./market";
import { scoreListing } from "./scoring";
import { findCatalogModel } from "./data/catalog";

export interface ValuationInput { make: string; model: string; year: number; km?: number; hand?: number }

export interface Valuation {
  estimate: number;          // fair asking price
  low: number;               // quick sale
  high: number;              // patient sale
  basis: "comparables" | "depreciation";
  comparables: number;
  similar: ScoredListing[];  // closest cars for sale now
}

function median(xs: number[]) { const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
const q = (xs: number[], p: number) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };

/**
 * Value a car the user owns from the listings currently on the market:
 * same make and model, year within ±4, prices adjusted to the user's year,
 * mileage and hand. Falls back to a depreciation curve for catalogue models.
 */
export function valueCar(input: ValuationInput, pool: Listing[], now = new Date()): Valuation | null {
  const target: Listing = {
    id: "valuation", source: "manual", title: "", make: input.make, model: input.model,
    year: input.year, price: 0, km: input.km ?? 0, hand: input.hand, postedAt: now.toISOString(),
  };
  const same = pool.filter((l) =>
    l.price > 0 && l.make.toLowerCase() === input.make.toLowerCase() && l.model.toLowerCase() === input.model.toLowerCase() && Math.abs(l.year - input.year) <= 4);
  const real = same.filter((l) => !l.id.startsWith("demo-"));
  const comps = real.length >= 3 ? real : same;

  const handAdj = (h?: number) => 1 - ((h ?? 1) - 1) * 0.04;
  let estimate: number, low: number, high: number, basis: Valuation["basis"];
  if (comps.length >= 3) {
    const adjusted = comps.map((c) => (adjustPrice(c, target) * handAdj(input.hand)) / handAdj(c.hand));
    estimate = median(adjusted);
    low = Math.min(q(adjusted, 0.25), estimate * 0.93);
    high = Math.max(q(adjusted, 0.75), estimate * 1.07);
    basis = "comparables";
  } else if (findCatalogModel(input.make, input.model)) {
    const m = estimateMarket(target, [], now);
    ({ estimate, low, high } = m);
    basis = "depreciation";
  } else {
    return null;
  }

  const similar = [...same]
    .sort((a, b) => Math.abs(a.year - input.year) - Math.abs(b.year - input.year) || Math.abs((a.km || 0) - (input.km || 0)) - Math.abs((b.km || 0) - (input.km || 0)))
    .slice(0, 6)
    .map((l) => scoreListing(l, {}, pool, now));

  const r = (n: number) => Math.round(n / 500) * 500;
  return { estimate: r(estimate), low: r(low), high: r(high), basis, comparables: comps.length, similar };
}

/** Makes and their models available in the pool, for the calculator's dropdowns. */
export function makeModelIndex(pool: Listing[]): Record<string, string[]> {
  const map = new Map<string, Map<string, number>>();
  for (const l of pool) {
    const models = map.get(l.make) ?? new Map();
    models.set(l.model, (models.get(l.model) ?? 0) + 1);
    map.set(l.make, models);
  }
  const out: Record<string, string[]> = {};
  for (const [make, models] of [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    out[make] = [...models.entries()].sort((a, b) => b[1] - a[1]).map(([m]) => m);
  }
  return out;
}
