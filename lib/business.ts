import { carProfit, type DealerCar } from "./dealerTypes";

/** A recurring monthly business expense (lot rent, insurance, marketing, or the dealer's own). */
export interface FixedCost { key: string; label: string; monthly: number }

/** One dealer's settings (automoto_business): the defaults every deal and search starts from. */
export interface BusinessSettings {
  fixed_costs: FixedCost[];
  /** Cars the dealer expects to sell a month, to spread the fixed costs over. */
  monthly_sales: number | null;
  target_profit: number | null;
  target_days: number | null;
  prep_level: "basic" | "medium" | "full" | null;
  /** Yearly financing rate on money tied up in a car (0.08 = 8%). */
  finance_rate: number | null;
  /** Holding cost per car per day (storage, insurance, depreciation while waiting). */
  daily_cost: number | null;
  /** Saved buy preferences from the deal hunt (budget, makes, models, years, regions, km). */
  buy_box: Record<string, unknown>;
}

/** Fallbacks when the dealer has not set a value yet. Shown as "ברירת מחדל של המערכת". */
export const SYSTEM_DEFAULTS = { target_profit: 5000, target_days: 30, finance_rate: 0.08, daily_cost: 0 } as const;

export const DEFAULT_FIXED: FixedCost[] = [
  { key: "rent", label: "שכירות מגרש", monthly: 0 },
  { key: "insurance", label: "ביטוח", monthly: 0 },
  { key: "marketing", label: "שיווק ופרסום", monthly: 0 },
];
export const PREP_LEVEL_HE = { basic: "בסיסית (ניקיון וטסט)", medium: "בינונית (גם מכונאות קלה ופחחות)", full: "מלאה (כולל צבע ותיקונים גדולים)" } as const;

export const emptySettings = (): BusinessSettings => ({ fixed_costs: DEFAULT_FIXED.map((c) => ({ ...c })), monthly_sales: null, target_profit: null, target_days: null, prep_level: null, finance_rate: null, daily_cost: null, buy_box: {} });

export const monthlyFixed = (s: Pick<BusinessSettings, "fixed_costs">) => s.fixed_costs.reduce((t, c) => t + (Number.isFinite(c.monthly) && c.monthly > 0 ? c.monthly : 0), 0);

/**
 * Overhead to load on each car: monthly fixed costs ÷ cars expected to sell a month.
 * A suggested way to spread the costs, not an accounting figure. Null when the sales count is missing or zero.
 */
export function overheadPerCar(s: Pick<BusinessSettings, "fixed_costs" | "monthly_sales">): number | null {
  const n = s.monthly_sales ?? 0;
  if (!(n > 0)) return null;
  return Math.round(monthlyFixed(s) / n);
}

const daysBetween = (a?: string | null, b?: string | null) => (a && b ? Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000)) : null);
const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null);

export interface BusinessStats {
  sold: number; soldMonth: number; profit: number; profitMonth: number; avgProfit: number | null;
  avgDays: number | null; capital: number; stock: number;
  /** Sold cars with a planned profit: what was planned and what came in. */
  planned: number; actualVsPlanned: number; compared: number;
}

/** Performance from the dealer's car files. Direct profit (sale − purchase − preparation), before overhead and tax. */
export function businessStats(cars: DealerCar[], now = new Date()): BusinessStats {
  const month = now.toISOString().slice(0, 7);
  const sold = cars.filter((c) => c.status === "sold");
  const stock = cars.filter((c) => c.status !== "sold" && c.status !== "tracking");
  const profits = sold.map((c) => carProfit(c).actual).filter((p): p is number => p !== null);
  const soldMonth = sold.filter((c) => (c.sold_at ?? "").startsWith(month));
  const both = sold.map((c) => carProfit(c)).filter((p) => p.actual !== null && p.planned !== null);
  return {
    sold: sold.length, soldMonth: soldMonth.length,
    profit: profits.reduce((s, p) => s + p, 0),
    profitMonth: soldMonth.map((c) => carProfit(c).actual ?? 0).reduce((s, p) => s + p, 0),
    avgProfit: avg(profits),
    avgDays: avg(sold.map((c) => daysBetween(c.bought_at, c.sold_at)).filter((d): d is number => d !== null)),
    capital: stock.reduce((s, c) => s + (c.bought_price ?? 0) + c.tasks.reduce((t, k) => t + ((k.actual ?? null) !== null ? (k.actual as number) : k.cost || 0), 0), 0),
    stock: stock.length,
    planned: both.reduce((s, p) => s + p.planned!, 0), actualVsPlanned: both.reduce((s, p) => s + p.actual!, 0), compared: both.length,
  };
}
