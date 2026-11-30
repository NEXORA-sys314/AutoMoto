import type { Preferences } from "./types";
import { categoryPrefs } from "./categories";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
const n = (v: string | string[] | undefined) => { const x = parseInt(one(v) ?? "", 10); return Number.isFinite(x) && x > 0 ? x : undefined; };

/** URL search params from the homepage search panel -> Preferences. */
export function prefsFromSearchParams(sp: SP): Preferences {
  const p: Preferences = { ...categoryPrefs(one(sp.cat)) };
  const make = one(sp.make), model = one(sp.model);
  if (make) p.makes = [make];
  if (model) p.models = [model];
  if (n(sp.minPrice)) p.minPrice = n(sp.minPrice);
  if (n(sp.maxPrice)) p.maxPrice = n(sp.maxPrice);
  if (n(sp.minYear)) p.minYear = n(sp.minYear);
  if (n(sp.maxKm)) p.maxKm = n(sp.maxKm);
  return p;
}
