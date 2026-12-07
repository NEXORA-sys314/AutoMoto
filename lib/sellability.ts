import { canonKey } from "./carNames";
import type { Listing } from "./types";
import type { ModelYearStats } from "./marketHistory";

/**
 * Sellability index 0–100: how easily and quickly a car is likely to sell compared with similar cars.
 * It is not the deal's profitability and not a probability of sale. Four factors, each 0–100:
 *   demand    – share of similar ads removed in the last 14 days against those still up (removal ≠ sale)
 *   price     – asking price against the market estimate
 *   supply    – how many similar cars compete right now
 *   duration  – median days similar ads have been up
 * Initial weights below; they are a first version, to be calibrated against real outcomes.
 * A missing factor is left out and the others are re-weighted.
 */
export const SELL_WEIGHTS = { demand: 0.25, price: 0.3, supply: 0.2, duration: 0.25 } as const;
export type SellFactorKey = keyof typeof SELL_WEIGHTS;

export interface SellFactor { key: SellFactorKey; label: string; score: number; detail: string }
export interface SellScore {
  score: number; label: string; level: "high" | "good" | "medium" | "low";
  factors: SellFactor[];
  confidence: "high" | "medium" | "low";
  /** Days to sell, only with enough history; otherwise null (the UI says there isn't enough data). */
  timeToSell: { low: number; high: number } | null;
  /** How many similar cars the index rests on (up now + removed lately). */
  basis: number;
}

export interface SellInput {
  price: number; estimate?: number | null;
  /** Similar cars for sale now (same model, year ±2), excluding this one. */
  supply: number;
  medianDaysListed: number | null;
  history?: ModelYearStats | null;
  /** Days of history collected so far (for the time-to-sell estimate). */
  historyDays?: number;
}

/** Straight-line interpolation through (x, y) points, clamped at both ends. */
function interp(x: number, pts: [number, number][]): number {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    if (x <= x1) return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
  }
  return pts[pts.length - 1][1];
}

export const SELL_LEVEL_HE = { high: "סחירות גבוהה", good: "סחירות טובה", medium: "סחירות בינונית", low: "סחירות נמוכה" } as const;
export const SELL_CONF_HE = { high: "ביטחון גבוה", medium: "ביטחון בינוני", low: "ביטחון נמוך" } as const;
/** Days of history needed before a time-to-sell range is shown. */
export const MIN_HISTORY_DAYS = 30;

export function sellScore(i: SellInput): SellScore {
  const f: SellFactor[] = [];
  const h = i.history;
  if (h && h.active + h.removed >= 4) {
    const turnover = h.removed / Math.max(1, h.active);
    f.push({ key: "demand", label: "ביקוש", score: interp(turnover, [[0, 10], [0.15, 40], [0.35, 70], [0.6, 100]]),
      detail: `${h.removed} מודעות דומות ירדו ב־14 הימים האחרונים מול ${h.active} שעדיין באוויר (ירידת מודעה לא בהכרח אומרת שהרכב נמכר)` });
  }
  if (i.estimate && i.estimate > 0) {
    const r = i.price / i.estimate;
    f.push({ key: "price", label: "מחיר ביחס לשוק", score: interp(r, [[0.85, 100], [0.95, 80], [1, 60], [1.1, 20], [1.2, 0]]),
      detail: r <= 1 ? `${Math.round((1 - r) * 100)}% מתחת לשווי השוק` : `${Math.round((r - 1) * 100)}% מעל שווי השוק` });
  }
  f.push({ key: "supply", label: "היצע מתחרים", score: interp(i.supply, [[2, 100], [8, 75], [20, 50], [50, 25], [120, 8]]),
    detail: i.supply ? `${i.supply} רכבים דומים מוצעים עכשיו (אותו דגם, שנה ±2)` : "אין כרגע רכבים דומים למכירה" });
  if (i.medianDaysListed !== null) {
    f.push({ key: "duration", label: "משך פרסום", score: interp(i.medianDaysListed, [[5, 100], [14, 80], [35, 45], [60, 20], [90, 5]]),
      detail: `מודעה דומה נמצאת באוויר בממוצע ${i.medianDaysListed} ימים` });
  }
  const w = f.reduce((s, x) => s + SELL_WEIGHTS[x.key], 0);
  const score = Math.round(f.reduce((s, x) => s + x.score * SELL_WEIGHTS[x.key], 0) / w);
  for (const x of f) x.score = Math.round(x.score);
  const level = score >= 75 ? "high" : score >= 55 ? "good" : score >= 35 ? "medium" : "low";
  const basis = i.supply + (h?.removed ?? 0);
  const confidence = f.length === 4 && basis >= 15 ? "high" : f.length >= 3 && basis >= 6 ? "medium" : "low";
  // Time to sell from how long removed ads of similar cars stayed up – only with enough history behind it.
  let timeToSell: SellScore["timeToSell"] = null;
  if (h && h.lifeMed !== null && h.lifeN >= 8 && (i.historyDays ?? 0) >= MIN_HISTORY_DAYS) {
    const adj = i.estimate ? interp(i.price / i.estimate, [[0.9, 0.75], [1, 1], [1.1, 1.4]]) : 1;
    timeToSell = { low: Math.max(3, Math.round(h.lifeMed * 0.7 * adj)), high: Math.max(7, Math.round(h.lifeMed * 1.4 * adj)) };
  }
  return { score, label: SELL_LEVEL_HE[level], level, factors: f, confidence, timeToSell, basis };
}

/** Supply and median days listed of similar cars (same model, year ±2), from one pass over the pool. */
export function similarIndex(pool: Listing[], now = new Date()) {
  const byKey = new Map<string, { id: string; year: number; days: number | null }[]>();
  for (const l of pool) {
    if (l.id.startsWith("demo-") || l.id.startsWith("show-")) continue;
    const ds = [l.postedAt, l.firstSeen].filter(Boolean).map((d) => (now.getTime() - new Date(d!).getTime()) / 86400000).filter((d) => Number.isFinite(d) && d >= 0);
    const k = canonKey(l), arr = byKey.get(k) ?? [];
    arr.push({ id: l.id, year: l.year, days: ds.length ? Math.max(...ds) : null });
    byKey.set(k, arr);
  }
  return (car: Pick<Listing, "make" | "model" | "year"> & { id?: string }) => {
    const sim = (byKey.get(canonKey(car)) ?? []).filter((x) => x.id !== car.id && Math.abs(x.year - car.year) <= 2);
    const days = sim.map((x) => x.days).filter((d): d is number => d !== null).sort((a, b) => a - b);
    return { supply: sim.length, medianDaysListed: days.length >= 3 ? Math.round(days[Math.floor(days.length / 2)]) : null };
  };
}
