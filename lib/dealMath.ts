/**
 * Deal and value math, in code (the assistant calls it, never does the sums itself).
 *
 * Four values for a car:
 *   normal    – market value in sound condition (the market estimate)
 *   current   – normal minus the repairs it needs now; unknown until there is condition data
 *   improved  – after preparation (test, service, detailing): ready cars sell in the upper part of the range
 *   quick     – a price that sells within about two weeks: the lower edge of the normal range
 *
 * A deal: sale − purchase − preparation − time costs (financing, holding) = direct profit;
 * minus the overhead loaded on each car = profit after overhead. Both before tax.
 */

export interface ValueBand { estimate: number; low: number; high: number; floor: number }
export interface FourValues {
  normal: number; current: number | null; improved: number; quick: number;
  notes: { normal: string; current: string; improved: string; quick: string };
}

const r500 = (n: number) => Math.round(n / 500) * 500;
const floor500 = (n: number) => Math.floor(n / 500) * 500;

export function fourValues(v: ValueBand, repairs?: number | null): FourValues {
  const improved = r500(Math.min(v.high, v.estimate * 1.04));
  const quick = r500(Math.max(v.floor, Math.min(v.low, v.estimate * 0.93)));
  const current = repairs !== null && repairs !== undefined && repairs >= 0 ? r500(Math.max(v.floor * 0.8, v.estimate - repairs)) : null;
  return {
    normal: r500(v.estimate), current, improved, quick,
    notes: {
      normal: "שווי שוק לרכב תקין, מרכבים דומים שמוצעים עכשיו (מחירים מבוקשים)",
      current: current === null ? "אין עדיין נתונים על מצב הרכב. השווי יחושב אחרי בדיקה או סימון תיקונים" : `שווי תקין פחות תיקונים נדרשים של ${repairs!.toLocaleString("he-IL")} ₪`,
      improved: "רכב מוכן למכירה (טסט, טיפול, ניקוי ופוליש) נמכר בדרך כלל בחלק העליון של טווח המחירים",
      quick: "מחיר שמושך קונים מהר, בערך תוך שבועיים: הקצה התחתון של טווח המחירים הרגיל",
    },
  };
}

export interface DealInput {
  sale: number;
  /** Price paid (or asked). */
  buy: number;
  prep: number;
  /** Days from purchase to sale. */
  days: number;
  /** Yearly financing rate on the purchase money, e.g. 0.08. */
  financeRate?: number;
  /** Holding cost per day (storage, insurance on the car, depreciation while waiting). */
  dailyCost?: number;
  /** Fixed business costs loaded on each car. */
  overhead?: number;
  targetProfit: number;
}

export interface DealResult {
  finance: number; holding: number; timeCosts: number;
  /** Before overhead and tax. */
  direct: number;
  afterOverhead: number;
  /** Highest purchase price that still leaves the target profit after overhead. */
  maxBuy: number;
  totalCost: number;
}

export function computeDeal(i: DealInput): DealResult {
  const rate = Math.max(0, i.financeRate ?? 0), days = Math.max(0, i.days), daily = Math.max(0, i.dailyCost ?? 0), overhead = Math.max(0, i.overhead ?? 0);
  const finance = Math.round(i.buy * rate * days / 365);
  const holding = Math.round(daily * days);
  const timeCosts = finance + holding;
  const direct = Math.round(i.sale - i.buy - i.prep - timeCosts);
  // sale − buy·(1 + rate·days/365) − prep − holding − overhead = target
  const maxBuy = Math.max(0, floor500((i.sale - i.prep - holding - overhead - i.targetProfit) / (1 + rate * days / 365)));
  return { finance, holding, timeCosts, direct, afterOverhead: direct - overhead, maxBuy, totalCost: i.buy + i.prep + timeCosts };
}

export type ScenarioKey = "pessimistic" | "realistic" | "optimistic";
export const SCENARIO_HE: Record<ScenarioKey, string> = { pessimistic: "פסימי", realistic: "ריאלי", optimistic: "אופטימי" };
export interface Scenario extends DealResult { key: ScenarioKey; sale: number; buy: number; prep: number; days: number; overhead: number }

/**
 * Three outcomes for the same purchase: the realistic one is what the dealer entered; the pessimistic
 * sells at the quick-sale price after 1.5× the days with 20% more preparation; the optimistic sells at
 * the improved value in 0.7× the days with 10% less preparation.
 */
export function scenarios(base: DealInput, values: Pick<FourValues, "quick" | "improved">): Scenario[] {
  const mk = (key: ScenarioKey, sale: number, prepF: number, daysF: number): Scenario => {
    const inp = { ...base, sale, prep: Math.round(base.prep * prepF), days: Math.round(base.days * daysF) };
    return { key, sale, buy: base.buy, prep: inp.prep, days: inp.days, overhead: Math.max(0, base.overhead ?? 0), ...computeDeal(inp) };
  };
  return [
    mk("pessimistic", Math.min(base.sale, values.quick), 1.2, 1.5),
    mk("realistic", base.sale, 1, 1),
    mk("optimistic", Math.max(base.sale, values.improved), 0.9, 0.7),
  ];
}
