import { canonMake, canonModel } from "./carNames";
import PRICES from "./data/priceList.json";

/**
 * New-car prices for every model sold in Israel since 2000, from the Ministry of Transport price list
 * ("יבואנים ומחירוני רכב חדש", data.gov.il). Lets the market model value a car even when no similar
 * car is for sale: its price when new, aged with the rates learned from the listings.
 * Rebuild with scripts/build-price-list.ts.
 */
type Entry = { name: string; years: Record<string, [number, number, number]> };
const DATA = PRICES as unknown as Record<string, Record<string, Entry>>;

export interface NewPrice {
  /** Median list price of the model's versions for that model year. */
  price: number;
  min: number;
  max: number;
  /** The model year the price is from (the nearest one listed). */
  year: number;
  name: string;
}

function entryFor(make: string, model: string): Entry | undefined {
  const models = DATA[canonMake(make)];
  if (!models) return undefined;
  const k = canonModel(make, model);
  if (!k) return undefined;
  if (models[k]) return models[k];
  // "glc300e" → "glc"; "corolla" → "corollacross" only when nothing closer exists.
  let best: [string, number] | undefined;
  for (const key of Object.keys(models)) {
    const shared = k.startsWith(key) && key.length >= 2 ? key.length * 2 : key.startsWith(k) && k.length >= 3 ? k.length : 0;
    if (shared && (!best || shared > best[1] || (shared === best[1] && key.length < best[0].length))) best = [key, shared];
  }
  return best && models[best[0]];
}

export function newPriceFor(make: string, model: string, year: number): NewPrice | undefined {
  const e = entryFor(make, model);
  if (!e) return undefined;
  const years = Object.keys(e.years).map(Number);
  const near = years.reduce((b, y) => (Math.abs(y - year) < Math.abs(b - year) ? y : b), years[0]);
  if (Math.abs(near - year) > 4) return undefined;
  // List prices rise ~2% a year: move a neighbouring year's price to the asked one.
  const f = Math.pow(1.02, year - near);
  const [price, min, max] = e.years[near];
  return { price: Math.round(price * f), min: Math.round(min * f), max: Math.round(max * f), year: near, name: e.name };
}

/** Makes and models in the price list (cars from `since` on), for the calculator's dropdowns. */
export function priceListModels(since = 2008): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [make, models] of Object.entries(DATA)) {
    const names = Object.values(models).filter((e) => Object.keys(e.years).some((y) => +y >= since)).map((e) => e.name);
    if (names.length) out[make] = names.sort((a, b) => a.localeCompare(b));
  }
  return out;
}

/**
 * The calculator's make → models list: the models on the market first (as they are spelled there),
 * then every other model in the price list, so any car can be valued.
 */
export function withPriceList(index: Record<string, string[]>, since = 2008): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [make, models] of Object.entries(index)) out[make] = [...models];
  for (const [make, names] of Object.entries(priceListModels(since))) {
    const have = new Set((out[make] ?? []).map((m) => canonModel(make, m)));
    const extra = names.filter((n) => { const k = canonModel(make, n); return k && !have.has(k) && (have.add(k), true); });
    if (extra.length) out[make] = [...(out[make] ?? []), ...extra];
  }
  return out;
}
