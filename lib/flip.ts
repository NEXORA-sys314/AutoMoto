import type { Listing } from "./types";
import { canonKey } from "./carNames";

/**
 * Dealer deal math ("profit is made at the purchase"):
 *   max purchase price = expected sale price − preparation costs − target profit.
 */

export interface CostItem { key: string; label: string; amount: number; qty?: number; unit?: string }

/** Starting estimates for typical preparation work. Dealers edit them to their own garage prices. */
export const COST_PRESETS: CostItem[] = [
  { key: "paint", label: "צבע / פחחות", amount: 900, unit: "לחלק" },
  { key: "test", label: "טסט והכנה לטסט", amount: 600 },
  { key: "service", label: "טיפול תקופתי", amount: 900 },
  { key: "tires", label: "צמיגים", amount: 400, unit: "לצמיג" },
  { key: "brakes", label: "בלמים", amount: 700 },
  { key: "battery", label: "מצבר", amount: 450 },
  { key: "polish", label: "פוליש וניקוי יסודי", amount: 450 },
  { key: "wash", label: "שטיפה", amount: 60 },
  { key: "transfer", label: "העברת בעלות וסידורים", amount: 300 },
  { key: "ads", label: "פרסום", amount: 200 },
];

/**
 * Rough preparation and selling cost for a used car before anyone has seen it: test, service,
 * polish, transfer and ads for every car; brakes and half a set of tyres past 80k km; a battery
 * and some bodywork from 7 years old. Used to rank deals; the calculator uses the dealer's own figures.
 */
export function estimatePrep(car: Pick<Listing, "year" | "km">, now = new Date()): number {
  const base = ["test", "service", "polish", "wash", "transfer", "ads"].reduce((s, k) => s + (COST_PRESETS.find((c) => c.key === k)?.amount ?? 0), 0);
  const age = now.getFullYear() - car.year;
  return base + (car.km >= 80000 ? 1500 : 0) + (age >= 7 ? 1350 : 0);
}

export const itemTotal = (c: CostItem) => c.amount * (c.qty ?? 1);

export interface FlipResult {
  costs: number;
  maxBuy: number;
  /** Profit at the asking price, when a listing is given. */
  profitAtAsk?: number;
  /** How far the asking price is above the max purchase price (negative = room to spare). */
  gapToAsk?: number;
  marginPct: number;
}

const floor500 = (n: number) => Math.floor(n / 500) * 500;

export function computeFlip(sale: number, items: CostItem[], targetProfit: number, ask?: number): FlipResult {
  const costs = items.reduce((s, c) => s + itemTotal(c), 0);
  const maxBuy = Math.max(0, floor500(sale - costs - targetProfit));
  return {
    costs,
    maxBuy,
    profitAtAsk: ask ? Math.round(sale - costs - ask) : undefined,
    gapToAsk: ask ? Math.round(ask - maxBuy) : undefined,
    marginPct: sale > 0 ? Math.round((targetProfit / sale) * 100) : 0,
  };
}

/** A sensible default target: 8% of the sale price, at least ₪3,000, on a round number. */
export const defaultProfit = (sale: number) => Math.max(3000, Math.round((sale * 0.08) / 500) * 500);

const days = (from: string | undefined, now: Date) => (from ? Math.max(0, (now.getTime() - new Date(from).getTime()) / 86400000) : NaN);
function median(xs: number[]) { const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }

export interface Liquidity {
  /** Similar cars for sale right now (same model, year ±2). */
  supply: number;
  /** Median days those listings have been up. Long = slow to sell. */
  medianDaysListed: number | null;
  speed: "fast" | "medium" | "slow" | "unknown";
}

/** How quickly a model sells, read from how long similar listings stay up. */
export function liquidityFor(car: Pick<Listing, "make" | "model" | "year">, pool: Listing[], now = new Date(), excludeId?: string): Liquidity {
  const key = canonKey(car);
  const comps = pool.filter((l) => l.id !== excludeId && !l.id.startsWith("demo-") && Math.abs(l.year - car.year) <= 2 && canonKey(l) === key);
  // Listed since the earlier of the posting date and when we first saw it.
  const ages = comps
    .map((l) => [days(l.postedAt, now), days(l.firstSeen, now)].filter((d) => Number.isFinite(d)))
    .filter((ds) => ds.length > 0)
    .map((ds) => Math.max(...ds));
  if (ages.length < 3) return { supply: comps.length, medianDaysListed: null, speed: "unknown" };
  const med = Math.round(median(ages));
  return { supply: comps.length, medianDaysListed: med, speed: med <= 14 ? "fast" : med <= 35 ? "medium" : "slow" };
}

export const SPEED_HE: Record<Liquidity["speed"], string> = { fast: "נמכר מהר", medium: "קצב בינוני", slow: "נמכר לאט", unknown: "אין מספיק נתונים" };
