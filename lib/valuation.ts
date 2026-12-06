import type { Fuel, Gearbox, Listing, ScoredListing } from "./types";
import { estimateMarket } from "./market";
import { canonKey, canonMake } from "./carNames";
import { scoreListing } from "./scoring";

export type Ownership = "private" | "leasing" | "company" | "rental";
export type Accidents = "none" | "minor" | "major";
export type Condition = "excellent" | "good" | "fair";
export type ColorGroup = "common" | "uncommon";

export interface ValuationInput {
  make: string; model: string; year: number; km?: number; hand?: number;
  color?: string; ownership?: Ownership; accidents?: Accidents; condition?: Condition;
  gearbox?: Gearbox; fuel?: Fuel;
}

/** A car on the market, for plotting next to the user's car. */
export interface MarketPoint { id: string; price: number; km: number; year: number; hand?: number; close: boolean }

export interface Valuation {
  estimate: number;          // fair asking price
  low: number;               // quick sale
  high: number;              // patient sale
  /** comparables: similar cars for sale; depreciation: the model's price line; pricelist: official new price, aged. */
  basis: "comparables" | "depreciation" | "pricelist";
  /** basis "pricelist": the model's list price when new (ILS) and its model year. */
  newPrice?: number;
  newPriceYear?: number;
  comparables: number;
  similar: ScoredListing[];  // closest cars for sale now
  /** Asking price likely to attract buyers: a little under the typical ask, on a round number. */
  recommended: number;
  /** Share of comparable cars asking more than the recommended price (0..100). */
  cheaperThanPct: number;
  /** Price effects of the extra details, for the explanation. */
  adjustments: { label: string; pct: number }[];
  points: MarketPoint[];
  /** The cheapest believable asking price for this car: below it a listing is suspicious (fault, accident, bait). */
  floor: number;
}

// White, silver, grey and black sell best in Israel; other colours take longer to sell.
const COMMON_COLORS = ["לבן", "כסוף", "כסף", "אפור", "שחור", "white", "silver", "grey", "gray", "black"];
export const isCommonColor = (c?: string) => !c || COMMON_COLORS.some((x) => c.toLowerCase().includes(x));

function detailAdjustments(input: ValuationInput): { label: string; pct: number }[] {
  const out: { label: string; pct: number }[] = [];
  if (input.ownership === "leasing") out.push({ label: "עבר ליסינג", pct: -6 });
  if (input.ownership === "company") out.push({ label: "עבר בעלות חברה", pct: -4 });
  if (input.ownership === "rental") out.push({ label: "עבר השכרה", pct: -9 });
  if (input.accidents === "minor") out.push({ label: "תאונה קלה בעבר", pct: -5 });
  if (input.accidents === "major") out.push({ label: "תאונה משמעותית בעבר", pct: -15 });
  if (input.condition === "excellent") out.push({ label: "מצב מצוין", pct: 3 });
  if (input.condition === "fair") out.push({ label: "מצב בינוני, דורש טיפול", pct: -7 });
  if (input.color && !isCommonColor(input.color)) out.push({ label: `צבע ${input.color} — פחות מבוקש`, pct: -3 });
  if (input.gearbox === "manual") out.push({ label: "תיבה ידנית", pct: -7 });
  return out;
}

/** A price buyers notice: just under a round thousand (87,900 rather than 88,400). */
export function attractivePrice(v: number): number {
  if (v < 10000) return Math.round(v / 100) * 100;
  return Math.floor(v / 1000) * 1000 - 100;
}


/**
 * Value a car the user owns from the listings currently on the market:
 * same make and model, year within ±4, prices adjusted to the user's year,
 * mileage and hand. Falls back to a depreciation curve for catalogue models.
 */
export function valueCar(input: ValuationInput, pool: Listing[], now = new Date()): Valuation | null {
  const target: Listing = {
    id: "valuation", source: "manual", title: "", make: input.make, model: input.model,
    year: input.year, price: 0, km: input.km ?? 0, hand: input.hand, fuel: input.fuel, postedAt: now.toISOString(),
  };
  const key = canonKey(input);
  let same = pool.filter((l) => l.price > 0 && Math.abs(l.year - input.year) <= 4 && canonKey(l) === key);
  // Prefer the same engine type when there are enough of them (a hybrid and a petrol Corolla differ).
  if (input.fuel) { const f = same.filter((l) => l.fuel === input.fuel); if (f.length >= 3) same = f; }
  const real = same.filter((l) => !l.id.startsWith("demo-"));
  const comps = real.length >= 3 ? real : same;

  let estimate: number, low: number, high: number, floor: number, basis: Valuation["basis"];
  let newPrice: number | undefined, newPriceYear: number | undefined;
  const m = comps.length >= 3 ? estimateMarket(target, pool, now) : null;
  if (m && m.method === "comparables") {
    // Same engine as the dealer tools: unified names, no new cars or duplicates, per-model depreciation.
    ({ estimate, low, high } = m);
    floor = m.floor ?? estimate * 0.8;
    basis = "comparables";
  } else {
    // Too few cars like it for sale: the model's price line, or its official new price aged at market rates.
    const m = estimateMarket(target, pool, now);
    if (!m.confidence || m.estimate <= 0) return null;
    ({ estimate, low, high } = m);
    floor = m.floor ?? estimate * 0.8;
    basis = m.method === "pricelist" ? "pricelist" : "depreciation";
    newPrice = m.newPrice; newPriceYear = m.newPriceYear;
  }

  const adjustments = detailAdjustments(input);
  const factor = adjustments.reduce((m, a) => m * (1 + a.pct / 100), 1);
  estimate *= factor; low *= factor; high *= factor; floor *= factor;

  const similar = [...same]
    .sort((a, b) => Math.abs(a.year - input.year) - Math.abs(b.year - input.year) || Math.abs((a.km || 0) - (input.km || 0)) - Math.abs((b.km || 0) - (input.km || 0)))
    .slice(0, 6)
    .map((l) => scoreListing(l, {}, pool, now));

  const r = (n: number) => Math.round(n / 500) * 500;
  // Listings are asking prices; pricing ~3% under the typical ask draws buyers in.
  const recommended = attractivePrice(Math.max(low, estimate * 0.97));
  const points: MarketPoint[] = comps.map((c) => ({ id: c.id, price: c.price, km: c.km, year: c.year, hand: c.hand, close: Math.abs(c.year - input.year) <= 1 }));
  const close = comps.filter((c) => Math.abs(c.year - input.year) <= 1);
  const ref = close.length >= 3 ? close : comps;
  const cheaperThanPct = ref.length ? Math.round((ref.filter((c) => c.price > recommended).length / ref.length) * 100) : 0;
  return { estimate: r(estimate), low: r(low), high: r(high), basis, newPrice, newPriceYear, comparables: comps.length, similar, recommended, cheaperThanPct, adjustments, points, floor: r(floor) };
}

/** Makes and their models available in the pool, for the calculator's dropdowns. */
export function makeModelIndex(pool: Listing[]): Record<string, string[]> {
  // One entry per model even when sites spell it differently ("Elantra" / "אלנטרה"): the commonest spelling.
  const map = new Map<string, Map<string, { n: number; names: Map<string, number> }>>();
  for (const l of pool) {
    const make = canonMake(l.make), k = canonKey(l);
    const models = map.get(make) ?? new Map();
    const e = models.get(k) ?? { n: 0, names: new Map() };
    e.n++; e.names.set(l.model, (e.names.get(l.model) ?? 0) + 1);
    models.set(k, e); map.set(make, models);
  }
  const out: Record<string, string[]> = {};
  for (const [make, models] of [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    out[make] = [...models.values()].sort((a, b) => b.n - a.n).map((e) => [...e.names.entries()].sort((a, b) => b[1] - a[1])[0][0]);
  }
  return out;
}
