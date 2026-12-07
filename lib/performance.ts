import { monthlyFixed, overheadPerCar, SYSTEM_DEFAULTS, type BusinessSettings } from "./business";
import { carProfit, prepCost, type DealerCar } from "./dealerTypes";
import { LEAD_CHANNEL_HE, leadChannel, type CrmLead } from "./leads";
import { makeHe } from "./i18n";

/**
 * Business performance for "העסק שלי" (spec 19), from the dealer's own car files and leads. All figures are
 * worked out here in code. Actual overhead (the monthly fixed costs over the period) and the overhead
 * allocated to deals (overhead per car × cars sold) are kept apart: the net result deducts the actual
 * costs once, and the allocation is shown only for comparison, so nothing is counted twice.
 */

export type Period = "month" | "quarter" | "year" | "all";
export const PERIOD_HE: Record<Period, string> = { month: "החודש", quarter: "3 חודשים", year: "12 חודשים", all: "מההתחלה" };

const DAY = 86400000;
const days = (a?: string | null, b?: string | null) => (a && b ? Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / DAY)) : null);
const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null);

export function periodStart(p: Period, cars: DealerCar[], now = new Date()): Date {
  if (p === "month") return new Date(now.getFullYear(), now.getMonth(), 1);
  if (p === "quarter") return new Date(now.getTime() - 90 * DAY);
  if (p === "year") return new Date(now.getTime() - 365 * DAY);
  const first = cars.map((c) => c.bought_at ?? c.created_at).filter(Boolean).map((d) => Date.parse(d!)).filter(Number.isFinite);
  return new Date(first.length ? Math.min(...first) : now.getTime());
}
/** Months the period covers (at least a part of one), for the fixed costs. */
export const monthsIn = (from: Date, now = new Date()) => Math.max(1, Math.round(((now.getTime() - from.getTime()) / (30.44 * DAY)) * 10) / 10);

export interface Deal {
  id: string; title: string; boughtAt: string | null; soldAt: string; days: number | null;
  buy: number; prep: number; sale: number; profit: number; planned: number | null; gap: number | null;
  /** Where the buyer came from (the lead marked won for this car), if recorded. */
  channel: string | null;
  flags: string[];
}

export interface Performance {
  from: string; months: number;
  sold: number; revenue: number; purchases: number; prep: number; profit: number;
  avgProfit: number | null; avgDays: number | null;
  /** Fixed costs actually incurred in the period (monthly costs × months), and the result after them. */
  fixedActual: number; net: number;
  /** Overhead allocated to the cars sold (per-car overhead × cars): for comparison with the actual costs, not deducted again. */
  allocated: number | null; allocationGap: number | null;
  planned: number; plannedActual: number; compared: number;
  capital: number; stock: number;
  deals: Deal[];
  byModel: { name: string; n: number; profit: number; avgProfit: number; avgDays: number | null }[];
  channels: { channel: string; label: string; leads: number; won: number; profit: number }[];
  goals: { key: string; label: string; target: number; actual: number | null; unit: "cars" | "ils" | "days"; ok: boolean | null; isDefault: boolean }[];
}

export function performance(cars: DealerCar[], leads: CrmLead[], s: BusinessSettings, p: Period, now = new Date()): Performance {
  const fromD = periodStart(p, cars, now), from = fromD.toISOString();
  const months = monthsIn(fromD, now);
  const won = new Map(leads.filter((l) => l.status === "won" && l.car_id).map((l) => [l.car_id!, leadChannel(l)]));
  const targetProfit = s.target_profit ?? SYSTEM_DEFAULTS.target_profit, targetDays = s.target_days ?? SYSTEM_DEFAULTS.target_days;

  const sold = cars.filter((c) => c.status === "sold" && c.sold_at && c.sold_price && c.bought_price && Date.parse(c.sold_at) >= fromD.getTime());
  const deals: Deal[] = sold.map((c) => {
    const pr = carProfit(c), prep = prepCost(c), d = days(c.bought_at, c.sold_at);
    const planned = c.planned_profit ?? pr.planned;
    const profit = pr.actual!;
    const flags: string[] = [];
    if (profit < 0) flags.push("הפסד");
    else if (profit < targetProfit * 0.6) flags.push("רווח נמוך מהיעד");
    if (planned !== null && profit - planned <= -Math.max(1500, Math.abs(planned) * 0.3)) flags.push("רחוק מהתחזית");
    if (d !== null && d > targetDays * 1.5) flags.push("עמד הרבה זמן");
    const planTasks = c.tasks.reduce((t, k) => t + (k.cost || 0), 0);
    if (planTasks > 0 && prep > planTasks * 1.25 && prep - planTasks >= 800) flags.push("חריגה בהכנה");
    return {
      id: c.id, title: `${makeHe(c.make)} ${c.model} ${c.year}`, boughtAt: c.bought_at ?? null, soldAt: c.sold_at!, days: d,
      buy: c.bought_price!, prep, sale: c.sold_price!, profit, planned, gap: planned !== null ? profit - planned : null,
      channel: won.get(c.id) ?? null, flags,
    };
  }).sort((a, b) => Date.parse(b.soldAt) - Date.parse(a.soldAt));

  const sum = (f: (d: Deal) => number) => deals.reduce((t, d) => t + f(d), 0);
  const profit = sum((d) => d.profit);
  const fixedActual = Math.round(monthlyFixed(s) * months);
  const per = overheadPerCar(s);
  const allocated = per !== null ? per * deals.length : null;
  const withPlan = deals.filter((d) => d.planned !== null);

  const models = new Map<string, Deal[]>();
  for (const d of deals) { const k = d.title.replace(/ \d{4}$/, ""); models.set(k, [...(models.get(k) ?? []), d]); }
  const byModel = [...models.entries()].map(([name, ds]) => ({
    name, n: ds.length, profit: ds.reduce((t, d) => t + d.profit, 0), avgProfit: avg(ds.map((d) => d.profit))!, avgDays: avg(ds.map((d) => d.days).filter((x): x is number => x !== null)),
  })).sort((a, b) => b.avgProfit - a.avgProfit);

  const inPeriod = leads.filter((l) => Date.parse(l.created_at) >= fromD.getTime() || (l.status === "won" && deals.some((d) => d.id === l.car_id)));
  const ch = new Map<string, { leads: number; won: number; profit: number }>();
  for (const l of inPeriod) {
    const k = leadChannel(l), e = ch.get(k) ?? { leads: 0, won: 0, profit: 0 };
    e.leads++;
    const deal = l.status === "won" ? deals.find((d) => d.id === l.car_id) : undefined;
    if (deal) { e.won++; e.profit += deal.profit; }
    ch.set(k, e);
  }
  const channels = [...ch.entries()].map(([channel, v]) => ({ channel, label: LEAD_CHANNEL_HE[channel as keyof typeof LEAD_CHANNEL_HE] ?? channel, ...v })).sort((a, b) => b.won - a.won || b.leads - a.leads);

  const stock = cars.filter((c) => c.status !== "sold" && c.status !== "tracking");
  const avgProfit = avg(deals.map((d) => d.profit)), avgDays = avg(deals.map((d) => d.days).filter((x): x is number => x !== null));
  const goals: Performance["goals"] = [];
  if (s.monthly_sales) {
    const perMonth = Math.round((deals.length / months) * 10) / 10;
    goals.push({ key: "sales", label: "מכירות בחודש", target: s.monthly_sales, actual: deals.length ? perMonth : 0, unit: "cars", ok: perMonth >= s.monthly_sales, isDefault: false });
  }
  goals.push({ key: "profit", label: "רווח ממוצע לרכב", target: targetProfit, actual: avgProfit, unit: "ils", ok: avgProfit === null ? null : avgProfit >= targetProfit, isDefault: s.target_profit === null });
  goals.push({ key: "days", label: "ימים במלאי עד מכירה", target: targetDays, actual: avgDays, unit: "days", ok: avgDays === null ? null : avgDays <= targetDays, isDefault: s.target_days === null });

  return {
    from, months, sold: deals.length, revenue: sum((d) => d.sale), purchases: sum((d) => d.buy), prep: sum((d) => d.prep), profit,
    avgProfit, avgDays, fixedActual, net: profit - fixedActual, allocated, allocationGap: allocated !== null ? allocated - fixedActual : null,
    planned: withPlan.reduce((t, d) => t + d.planned!, 0), plannedActual: withPlan.reduce((t, d) => t + d.profit, 0), compared: withPlan.length,
    capital: stock.reduce((t, c) => t + (c.bought_price ?? 0) + prepCost(c), 0), stock: stock.length,
    deals, byModel, channels, goals,
  };
}

const ils = (n: number) => `${n < 0 ? "−" : ""}₪${Math.abs(Math.round(n)).toLocaleString("he-IL")}`;

/**
 * Findings and suggestions from the figures, worked out in code. They only suggest: no setting is ever
 * changed from here, and each says so where it touches a setting.
 */
export function performanceInsights(pf: Performance, s: BusinessSettings): string[] {
  const out: string[] = [];
  if (!pf.sold) return ["עוד אין מכירות בתקופה הזו. כשתסמני רכב כנמכר עם מחיר המכירה, הביצועים יופיעו כאן."];
  if (pf.compared) {
    const gap = pf.plannedActual - pf.planned;
    if (Math.abs(gap) >= 500) {
      const worst = [...pf.deals].filter((d) => d.gap !== null).sort((a, b) => a.gap! - b.gap!)[0];
      out.push(gap < 0
        ? `הרווח בפועל נמוך ב־${ils(-gap)} מהתחזית על ${pf.compared} עסקאות.${worst && worst.gap! < 0 ? ` הפער הגדול ביותר: ${worst.title} (${ils(worst.gap!)}).` : ""}`
        : `הרווח בפועל גבוה ב־${ils(gap)} מהתחזית על ${pf.compared} עסקאות. התחזיות שלך שמרניות.`);
    }
  }
  if (pf.byModel.length >= 2) {
    const best = pf.byModel[0], worst = pf.byModel[pf.byModel.length - 1];
    out.push(`הכי רווחי: ${best.name} (ממוצע ${ils(best.avgProfit)}${best.n > 1 ? ` על ${best.n} רכבים` : ""}). הכי פחות: ${worst.name} (${ils(worst.avgProfit)}).`);
  }
  const overruns = pf.deals.filter((d) => d.flags.includes("חריגה בהכנה"));
  if (overruns.length) out.push(`ב־${overruns.length} עסקאות ההכנה עלתה הרבה יותר מהמתוכנן (${overruns.map((d) => d.title).join(", ")}). כדאי לבדוק את הערכות ההכנה לפני קנייה.`);
  const slow = pf.deals.filter((d) => d.flags.includes("עמד הרבה זמן"));
  if (slow.length) out.push(`${slow.map((d) => d.title).join(", ")} ${slow.length > 1 ? "עמדו" : "עמד"} במלאי הרבה מעבר ליעד. רכב שעומד עולה במימון ובירידת ערך.`);
  const topCh = pf.channels.find((c) => c.won > 0);
  if (topCh) out.push(`הכי הרבה מכירות הגיעו מ${topCh.label} (${topCh.won} מתוך ${topCh.leads} פניות).`);
  const profitGoal = pf.goals.find((g) => g.key === "profit");
  if (profitGoal?.ok === false && profitGoal.actual !== null) out.push(`הרווח הממוצע (${ils(profitGoal.actual)}) מתחת ליעד (${ils(profitGoal.target)}). אפשר לקנות במחיר נמוך יותר, לתמחר גבוה יותר או לעדכן את היעד. לא שיניתי שום הגדרה.`);
  const salesGoal = pf.goals.find((g) => g.key === "sales");
  if (salesGoal?.ok === false) out.push(`קצב המכירות (${salesGoal.actual} בחודש) נמוך מהצפי (${salesGoal.target}). כך התקורה האמיתית לכל רכב גבוהה ממה שהמחשבון מניח.`);
  if (pf.allocationGap !== null && pf.fixedActual > 0 && pf.allocationGap < -1000) out.push(`בתקופה הזו העסקאות ״נשאו״ ${ils(pf.allocated!)} תקורה, אבל ההוצאות הקבועות בפועל היו ${ils(pf.fixedActual)}. כדאי לבדוק את צפי המכירות בהגדרות (לא שיניתי אותו).`);
  if (!s.monthly_sales && pf.fixedActual > 0) out.push("לא הוגדר צפי מכירות בחודש, ולכן אי אפשר לחלק את התקורה לרכב.");
  return out.slice(0, 6);
}
