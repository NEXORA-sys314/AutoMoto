import { canonKey, canonMake } from "./carNames";
import type { Listing } from "./types";
import type { CachedDeal } from "./dealCache";
import { matchesDeal, type DealFilter } from "./dealQuery";
import { priceDrop, statsFor, type ModelYearStats } from "./marketHistory";
import { sellScore, similarIndex } from "./sellability";

/**
 * The dealer's market overview (spec 17) and the makes/models views under it (spec 24), computed from
 * the listings pool, the cached deals and the market history. Everything here is asking prices from ads,
 * never sale prices, and an ad that left the market is never counted as a sale.
 */

export const NEW_DAYS = 7;
export const HIGH_SELL = 70;
export const KM_BANDS = [
  { key: "lt60", label: "עד 60 אלף", max: 60000 },
  { key: "60-120", label: "60–120 אלף", max: 120000 },
  { key: "120-180", label: "120–180 אלף", max: 180000 },
  { key: "180+", label: "מעל 180 אלף", max: Infinity },
] as const;

/** The first day each source was collected: ads already there on the first sync have an unknown age. */
export function firstSyncByHost(pool: Pick<Listing, "firstSeen" | "sourceHost" | "source">[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const l of pool) {
    const t = l.firstSeen ? Date.parse(l.firstSeen) : NaN;
    const h = l.sourceHost ?? l.source;
    if (Number.isFinite(t) && t < (m.get(h) ?? Infinity)) m.set(h, t);
  }
  return m;
}
/**
 * When an ad entered the market, as far as we know: the day it was first seen, if that came after the
 * source's first collection (with two days' grace for the first bulk load). Otherwise unknown (undefined),
 * and never counted as new: an ad's own date is not reliable across sources.
 */
export function listedAt(l: Pick<Listing, "firstSeen" | "sourceHost" | "source">, first: Map<string, number>): string | undefined {
  const t = l.firstSeen ? Date.parse(l.firstSeen) : NaN, f = first.get(l.sourceHost ?? l.source);
  return Number.isFinite(t) && f !== undefined && t > f + 2 * 86400000 ? l.firstSeen : undefined;
}
export const isNew = (iso: string | undefined, now: Date, days = NEW_DAYS) => !!iso && now.getTime() - Date.parse(iso) <= days * 86400000;

/** A price change within the last `days` days, from the ad's price history (percent, negative = cut). */
export function recentChange(l: Pick<Listing, "price" | "priceHistory">, now: Date, days = 14): number | null {
  const h = l.priceHistory ?? [];
  if (h.length < 2) return null;
  const since = now.getTime() - days * 86400000;
  const before = [...h].filter((p) => Date.parse(p.at) < since).pop() ?? h[0];
  const changedSince = h.some((p) => Date.parse(p.at) >= since && p.price !== before.price);
  if (!changedSince || !before.price || before.price === l.price) return null;
  return Math.round((l.price / before.price - 1) * 1000) / 10;
}

function q(sorted: number[], p: number) {
  if (!sorted.length) return 0;
  const i = (sorted.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return Math.round(sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo));
}
const r500 = (x: number) => Math.round(x / 500) * 500;

export interface YearBand { y: number; n: number; low: number; med: number; high: number }
export interface KmBand { band: string; n: number; med: number }
export interface ModelRow {
  key: string; make: string; model: string;
  /** Ads for sale now. */
  n: number; med: number; low: number; high: number; yMin: number; yMax: number; kmMed: number;
  /** Opportunities (at least 7% under market value) and their averages. */
  opps: number; gap: number | null; net: number | null;
  /** Sellability index 0–100 at the model's typical year and price. */
  sell: number;
  /** Ads that left the market in the last 14 days relative to those still listed, as a demand proxy (not sales). */
  exitRate: number | null; lifeMed: number | null; historyN: number;
  /** Share of ads with a price cut, and ads whose price changed in the last 14 days (average change %). */
  dropShare: number; chgN: number; chgAvg: number | null;
  newN: number;
  years?: YearBand[]; km?: KmBand[];
}
/** Listings by model and year, for re-counting the secondary metrics against a buy profile: [model, year, n, new, drops, chgN, chgSum×10, median]. */
export type Cell = [number, number, number, number, number, number, number, number];
export type Opp = Pick<CachedDeal, "id" | "make" | "model" | "year" | "km" | "price" | "estimate" | "region" | "sellerType" | "sell" | "pct" | "net" | "seenAt" | "sample"> & { listedAt?: string; drop: boolean; img: boolean };

export interface MarketData {
  asOf: string;
  /** History collected so far (days) and since when; the trend and demand figures depend on it. */
  historyDays: number; since: string | null;
  total: number; sources: { host: string; n: number }[];
  median: number;
  models: ModelRow[]; cells: Cell[]; opps: Opp[];
}

const HOST_HE: Record<string, string> = { "yad2.co.il": "יד2", "carwiz.co.il": "Carwiz", "freesbe.com": "Freesbe", "facebook.com": "Marketplace" };
export const hostHe = (h: string) => HOST_HE[h] ?? h;

export function buildMarket(pool: Listing[], deals: CachedDeal[], stats: Map<string, ModelYearStats>, historyDays: number, now = new Date()): MarketData {
  const real = pool.filter((l) => l.price > 0 && !l.id.startsWith("demo-") && !l.id.startsWith("show-"));
  const first = firstSyncByHost(real);
  const similar = similarIndex(real, now);
  const byKey = new Map<string, Listing[]>();
  for (const l of real) { const k = canonKey(l); const a = byKey.get(k); if (a) a.push(l); else byKey.set(k, [l]); }
  const gen = matchesDeal({ minGapPct: 7 });
  const oppsByKey = new Map<string, CachedDeal[]>();
  for (const d of deals) if (!d.sample && gen(d)) { const k = canonKey(d); oppsByKey.set(k, [...(oppsByKey.get(k) ?? []), d]); }

  const models: ModelRow[] = [], cells: Cell[] = [];
  let since: string | null = null;
  for (const s of stats.values()) if (s.since && (!since || s.since < since)) since = s.since;

  for (const [key, ls] of byKey) {
    const prices = ls.map((l) => l.price).sort((a, b) => a - b);
    const years = ls.map((l) => l.year).sort((a, b) => a - b);
    const kms = ls.map((l) => l.km).filter((k) => k > 0).sort((a, b) => a - b);
    const midYear = q(years, 0.5);
    const name = ls.reduce<Record<string, number>>((m, l) => ((m[l.model] = (m[l.model] ?? 0) + 1), m), {});
    const model = Object.entries(name).sort((a, b) => b[1] - a[1])[0][0];
    const os = oppsByKey.get(key) ?? [];
    const h = statsFor(stats, { make: ls[0].make, model, year: midYear }, 30);
    const sim = similar({ make: ls[0].make, model, year: midYear });
    const med = q(prices, 0.5);
    const changes = ls.map((l) => recentChange(l, now)).filter((c): c is number => c !== null);
    const row: ModelRow = {
      key, make: canonMake(ls[0].make), model, n: ls.length, med: r500(med), low: r500(q(prices, 0.25)), high: r500(q(prices, 0.75)),
      yMin: years[0], yMax: years[years.length - 1], kmMed: q(kms, 0.5),
      opps: os.length, gap: os.length ? Math.round((os.reduce((t, d) => t + d.pct, 0) / os.length) * 10) / 10 : null,
      net: os.length ? r500(q(os.map((d) => d.net).sort((a, b) => a - b), 0.5)) : null,
      sell: Math.round(sellScore({ price: med, estimate: med, supply: sim.supply, medianDaysListed: sim.medianDaysListed, history: h, historyDays }).score),
      exitRate: h.active + h.removed >= 4 ? Math.round((h.removed / Math.max(1, h.active + h.removed)) * 100) : null,
      lifeMed: h.lifeMed, historyN: h.active + h.removed,
      dropShare: Math.round((ls.filter((l) => priceDrop(l)).length / ls.length) * 100),
      chgN: changes.length, chgAvg: changes.length ? Math.round((changes.reduce((a, b) => a + b, 0) / changes.length) * 10) / 10 : null,
      newN: ls.filter((l) => isNew(listedAt(l, first), now)).length,
    };
    if (ls.length >= 5) {
      const byYear = new Map<number, number[]>();
      for (const l of ls) byYear.set(l.year, [...(byYear.get(l.year) ?? []), l.price]);
      row.years = [...byYear.entries()].filter(([, p]) => p.length >= 2).sort((a, b) => b[0] - a[0]).map(([y, p]) => {
        const s = p.sort((a, b) => a - b);
        return { y, n: s.length, low: r500(q(s, 0.25)), med: r500(q(s, 0.5)), high: r500(q(s, 0.75)) };
      });
      row.km = KM_BANDS.map((b, i) => {
        const min = i ? KM_BANDS[i - 1].max : 0;
        const p = ls.filter((l) => l.km > 0 && l.km > min && l.km <= b.max).map((l) => l.price).sort((a, c) => a - c);
        return { band: b.label, n: p.length, med: r500(q(p, 0.5)) };
      }).filter((b) => b.n >= 2);
    }
    const mi = models.push(row) - 1;
    const byY = new Map<number, Listing[]>();
    for (const l of ls) byY.set(l.year, [...(byY.get(l.year) ?? []), l]);
    for (const [y, yl] of byY) {
      const ch = yl.map((l) => recentChange(l, now)).filter((c): c is number => c !== null);
      cells.push([mi, y, yl.length, yl.filter((l) => isNew(listedAt(l, first), now)).length, yl.filter((l) => priceDrop(l)).length, ch.length,
        Math.round(ch.reduce((a, b) => a + b, 0) * 10), r500(q(yl.map((l) => l.price).sort((a, b) => a - b), 0.5))]);
    }
  }
  models.sort((a, b) => b.n - a.n);
  // Re-point the cells after sorting.
  const unsorted = [...byKey.keys()];
  const idx = new Map(models.map((m, i) => [m.key, i]));
  for (const c of cells) c[0] = idx.get(unsorted[c[0]])!;

  const hosts = real.reduce<Record<string, number>>((m, l) => { const h = l.sourceHost ?? l.source; m[h] = (m[h] ?? 0) + 1; return m; }, {});
  const opps: Opp[] = deals.filter((d) => d.sample || gen(d)).sort((a, b) => b.score - a.score).slice(0, 2500).map((d) => ({
    id: d.id, make: d.make, model: d.model, year: d.year, km: d.km, price: d.price, estimate: d.estimate, region: d.region, sellerType: d.sellerType,
    sell: d.sell, pct: d.pct, net: d.net, seenAt: d.seenAt, sample: d.sample, listedAt: d.listedAt, drop: !!d.drop, img: !!d.imageUrl,
  }));
  return {
    asOf: now.toISOString(), historyDays, since, total: real.length,
    sources: Object.entries(hosts).filter(([, n]) => n >= 5).sort((a, b) => b[1] - a[1]).map(([host, n]) => ({ host, n })),
    median: r500(q(real.map((l) => l.price).sort((a, b) => a - b), 0.5)),
    models, cells, opps,
  };
}

/* ---------------- On screen: the general market or the dealer's own (by the saved buy profile) ---------------- */

export interface Profile extends DealFilter { makes?: string[]; models?: string[] }
export const hasProfile = (p: Profile | null | undefined) => !!p && !!(p.makes?.length || p.models?.length || p.maxPrice || p.minPrice || p.minYear || p.maxYear || p.maxKm || p.regions?.length);

/** Does a model (and optionally a year and typical price) fall inside the profile? Price and km are checked on the model/year median. */
export function inProfile(p: Profile, m: Pick<ModelRow, "key" | "make">, year?: number, price?: number): boolean {
  if (p.makes?.length && !p.makes.map((x) => canonMake(x).toLowerCase()).includes(m.make.toLowerCase())) return false;
  const narrowed = new Set((p.models ?? []).map((k) => k.split("|")[0]));
  if (p.models?.length && narrowed.has(m.key.split("|")[0]) && !p.models.includes(m.key)) return false;
  if (year !== undefined && ((p.minYear && year < p.minYear) || (p.maxYear && year > p.maxYear))) return false;
  if (price !== undefined && ((p.maxPrice && price > p.maxPrice) || (p.minPrice && price < p.minPrice))) return false;
  return true;
}

export interface Headline {
  opps: number; newOpps: number; dropOpps: number;
  listings: number; newListings: number; drops: number; highSell: number;
  chgN: number; chgAvg: number | null;
}

export function headline(d: MarketData, profile: Profile | null, demo: boolean, now = new Date()): Headline {
  const f = matchesDeal({ ...(profile ?? {}), minGapPct: profile?.minGapPct ?? 7 });
  // Same set as the hunt: real dealers see real ads; the demo also gets the samples, and only ads with a photo.
  const opps = d.opps.filter((o) => (demo ? o.img : !o.sample) && f(o as unknown as CachedDeal));
  let listings = 0, newListings = 0, drops = 0, chgN = 0, chgSum = 0;
  for (const c of d.cells) {
    if (profile && !inProfile(profile, d.models[c[0]], c[1], c[7])) continue;
    listings += c[2]; newListings += c[3]; drops += c[4]; chgN += c[5]; chgSum += c[6] / 10;
  }
  return {
    opps: opps.length, newOpps: opps.filter((o) => isNew(o.listedAt, now)).length, dropOpps: opps.filter((o) => o.drop).length,
    listings, newListings, drops, highSell: opps.filter((o) => o.sell >= HIGH_SELL).length,
    chgN, chgAvg: chgN ? Math.round((chgSum / chgN) * 10) / 10 : null,
  };
}

export interface MakeRow { make: string; n: number; models: number; opps: number; gap: number | null; net: number | null; sell: number }
export function makesOf(models: ModelRow[]): MakeRow[] {
  const m = new Map<string, ModelRow[]>();
  for (const r of models) m.set(r.make, [...(m.get(r.make) ?? []), r]);
  return [...m.entries()].map(([make, rs]) => {
    const n = rs.reduce((t, r) => t + r.n, 0), opps = rs.reduce((t, r) => t + r.opps, 0);
    const withGap = rs.filter((r) => r.gap !== null);
    return {
      make, n, models: rs.length, opps,
      gap: opps ? Math.round((withGap.reduce((t, r) => t + r.gap! * r.opps, 0) / opps) * 10) / 10 : null,
      net: opps ? r500(withGap.reduce((t, r) => t + (r.net ?? 0) * r.opps, 0) / opps) : null,
      sell: Math.round(rs.reduce((t, r) => t + r.sell * r.n, 0) / n),
    };
  });
}

export type ModelSort = "n" | "sell" | "demand" | "opps" | "net" | "trend";
export const MODEL_SORT_HE: Record<ModelSort, string> = { n: "היצע (מודעות)", sell: "סחירות", demand: "ביקוש משוער", opps: "הזדמנויות", net: "פוטנציאל רווח", trend: "הורדות מחיר" };
export function sortModels(rs: ModelRow[], s: ModelSort): ModelRow[] {
  const v = (r: ModelRow) => s === "n" ? r.n : s === "sell" ? r.sell : s === "demand" ? (r.exitRate ?? -1) : s === "opps" ? r.opps : s === "net" ? (r.net ?? -1) : r.dropShare;
  return [...rs].sort((a, b) => v(b) - v(a) || b.n - a.n);
}

/** Short findings worked out in code from the figures (never guessed), for the overview's "insights" box. */
export function insights(d: MarketData, h: Headline, profile: Profile | null, demo: boolean): { text: string; href?: string }[] {
  const out: { text: string; href?: string }[] = [];
  const models = profile ? d.models.filter((m) => inProfile(profile, m)) : d.models;
  const mine = profile ? "&mine=1" : "";
  const topOpp = [...models].filter((m) => m.opps >= 2).sort((a, b) => b.opps - a.opps)[0];
  if (topOpp) out.push({ text: `הכי הרבה הזדמנויות כרגע: ${topOpp.model} (${topOpp.opps}), בממוצע ${topOpp.gap}% מתחת לשווי השוק.`, href: `/dealer?models=${encodeURIComponent(topOpp.key)}&makes=${encodeURIComponent(topOpp.make)}${mine}` });
  if (h.dropOpps) out.push({ text: `${h.dropOpps} מההזדמנויות כבר הורידו מחיר. מוכר שהוריד פעם אחת פתוח בדרך כלל למשא ומתן.`, href: `/dealer?only=drop${mine}` });
  const liquid = [...models].filter((m) => m.n >= 8 && m.opps >= 1).sort((a, b) => b.sell - a.sell)[0];
  if (liquid && liquid !== topOpp) out.push({ text: `${liquid.model} הוא מהדגמים הסחירים בשוק (מדד ${liquid.sell}) ויש בו ${liquid.opps} הזדמנויות.`, href: `/dealer?models=${encodeURIComponent(liquid.key)}&makes=${encodeURIComponent(liquid.make)}${mine}` });
  const cutting = [...models].filter((m) => m.n >= 10).sort((a, b) => b.dropShare - a.dropShare)[0];
  if (cutting && cutting.dropShare >= 30) out.push({ text: `ב־${cutting.model} ${cutting.dropShare}% מהמודעות כבר הורידו מחיר. כדאי להיזהר במחיר המכירה הצפוי.` });
  if (h.newOpps) out.push({ text: `${h.newOpps} הזדמנויות עלו בשבוע האחרון. הזדמנויות טובות נעלמות מהר.`, href: `/dealer?only=new${mine}` });
  if (profile === null && demo) out.push({ text: "אפשר לעבור ל״השוק שלי״ ולראות רק מה שמתאים לפרופיל הקנייה." });
  return out.slice(0, 4);
}
