/**
 * The car's prep plan: tasks grouped by kind of work in a sensible order, estimate vs actual,
 * and the alerts the dealer (and the agent) should see about a car in stock. Pure functions.
 */
import { carProfit, prepCost, taskCost, type DealerCar, type PrepTask } from "./dealerTypes";

export type PrepGroup = "mech" | "body" | "clean" | "publish";

/** Work order: mechanical and safety first (it can change the deal), bodywork, then cleaning, then the listing. */
export const PREP_GROUPS: { key: PrepGroup; label: string; hint: string }[] = [
  { key: "mech", label: "מכונאות ובטיחות", hint: "קודם כל: מה שעלול לשנות את העסקה (טסט, בלמים, צמיגים, נורות)." },
  { key: "body", label: "פחחות וצבע", hint: "אחרי המכונאות, כדי לא לצבוע פעמיים." },
  { key: "clean", label: "ניקיון והשבחה", hint: "בסוף העבודה המלוכלכת: פוליש, ניקוי פנים, ריח." },
  { key: "publish", label: "הכנה לפרסום", hint: "צילום, מודעה והעברת בעלות." },
];
export const GROUP_HE = Object.fromEntries(PREP_GROUPS.map((g) => [g.key, g.label])) as Record<PrepGroup, string>;

const PRESET_GROUP: Record<string, PrepGroup> = {
  test: "mech", service: "mech", tires: "mech", brakes: "mech", battery: "mech",
  paint: "body", polish: "clean", wash: "clean", transfer: "publish", ads: "publish", photos: "publish",
};

/** The group of a task: stored, by preset key, or by words in its label. */
export function groupOf(t: Pick<PrepTask, "key" | "label" | "group">): PrepGroup {
  if (t.group && t.group in GROUP_HE) return t.group as PrepGroup;
  if (PRESET_GROUP[t.key]) return PRESET_GROUP[t.key];
  const l = t.label;
  if (/צבע|פח|פגוש|שמשה|שריט|מכה|חלוד|ג׳אנט|ג'אנט/.test(l)) return "body";
  if (/ניקוי|ניקיון|שטיפ|פוליש|ריפוד|ריח|רפש/.test(l)) return "clean";
  if (/פרסום|צילום|תמונ|העברת|מודעה/.test(l)) return "publish";
  return "mech";
}

export interface PlanBudget {
  /** Sum of estimates for every task. */
  estimate: number;
  /** Range of the estimate (tasks without a range count their estimate on both ends). */
  low: number; high: number;
  /** Paid so far (tasks with an actual amount) and what those same tasks were estimated at. */
  spent: number; spentEstimate: number;
  /** spent - spentEstimate (positive = over budget). */
  overrun: number;
  /** Expected total: actual where known, estimate for the rest. */
  forecast: number;
  /** Estimates of tasks not done yet. */
  remaining: number;
  done: number; total: number;
}

export function planBudget(tasks: PrepTask[]): PlanBudget {
  const b: PlanBudget = { estimate: 0, low: 0, high: 0, spent: 0, spentEstimate: 0, overrun: 0, forecast: 0, remaining: 0, done: 0, total: tasks.length };
  for (const t of tasks) {
    const est = t.cost || 0;
    b.estimate += est;
    b.low += t.low ?? est;
    b.high += t.high ?? est;
    if ((t.actual ?? null) !== null) { b.spent += t.actual as number; b.spentEstimate += est; }
    b.forecast += taskCost(t);
    if (t.done) b.done++; else b.remaining += est;
  }
  b.overrun = b.spent - b.spentEstimate;
  return b;
}

export interface PlanGroup { key: PrepGroup; label: string; hint: string; tasks: PrepTask[]; budget: PlanBudget }

/** Tasks in work order: by group, open tasks before done ones, otherwise as entered. Empty groups are left out. */
export function buildPlan(tasks: PrepTask[]): PlanGroup[] {
  return PREP_GROUPS.map((g) => {
    const list = tasks.filter((t) => groupOf(t) === g.key);
    const sorted = [...list.filter((t) => !t.done), ...list.filter((t) => t.done)];
    return { ...g, tasks: sorted, budget: planBudget(list) };
  }).filter((g) => g.tasks.length > 0);
}

/** The next open task in work order. */
export function nextTask(tasks: PrepTask[]): PrepTask | null {
  for (const g of buildPlan(tasks)) { const t = g.tasks.find((x) => !x.done); if (t) return t; }
  return null;
}

/** Days the car has been in stock (since purchase). */
export function daysInStock(c: Pick<DealerCar, "bought_at" | "sold_at" | "status">, now = new Date()): number | null {
  if (!c.bought_at) return null;
  const end = c.status === "sold" && c.sold_at ? new Date(c.sold_at) : now;
  return Math.max(0, Math.floor((end.getTime() - new Date(c.bought_at).getTime()) / 86400000));
}

/** Days a car should take from purchase to ready, before the plan counts as late. */
export const PREP_DAYS = 7;
/** Overrun worth flagging: above this share of the estimate, and above OVERRUN_MIN shekels. */
const OVERRUN_SHARE = 0.1, OVERRUN_MIN = 300;

export interface PriceSuggestion { price: number; drop: number; profitAfter: number; pct: number }

/**
 * A price cut to consider for a car that stays too long: 2% a little past the target, 4% well past it,
 * rounded down to 500, and never below cost. Null when there is no room without a loss.
 */
export function priceSuggestion(c: DealerCar, daysOver: number): PriceSuggestion | null {
  if (!c.target_price || !c.bought_price) return null;
  const pct = daysOver > 15 ? 0.04 : 0.02;
  const price = Math.floor((c.target_price * (1 - pct)) / 500) * 500 - 100;
  const cost = c.bought_price + prepCost(c);
  if (price <= cost || price >= c.target_price) return null;
  return { price, drop: c.target_price - price, profitAfter: price - cost, pct: Math.round(pct * 100) };
}

export type AlertLevel = "bad" | "warn";
export interface CarAlert { key: string; level: AlertLevel; text: string; suggestion?: PriceSuggestion }

/** What deserves the dealer's attention on a car in stock. Sold and tracked cars have none. */
export function carAlerts(c: DealerCar, opts: { targetDays?: number | null; targetProfit?: number | null; leads?: number; now?: Date } = {}): CarAlert[] {
  if (c.status === "sold" || c.status === "tracking") return [];
  const out: CarAlert[] = [];
  const now = opts.now ?? new Date();
  const days = daysInStock(c, now);
  const targetDays = opts.targetDays || 30;
  const b = planBudget(c.tasks);
  const open = c.tasks.filter((t) => !t.done).length;

  if (b.overrun > OVERRUN_MIN && b.overrun > b.spentEstimate * OVERRUN_SHARE) {
    out.push({ key: "overrun", level: "bad", text: `ההכנה חרגה מהתקציב ב־${b.overrun.toLocaleString("he-IL")} ₪ (שולם ${b.spent.toLocaleString("he-IL")} ₪ על משימות שהוערכו ב־${b.spentEstimate.toLocaleString("he-IL")} ₪)` });
  }
  if (days !== null && (c.status === "bought" || c.status === "prep") && days > PREP_DAYS && open > 0) {
    out.push({ key: "prep_delay", level: "warn", text: `${days} ימים מהקנייה ועדיין ${open} משימות פתוחות. היעד הוא עד ${PREP_DAYS} ימים להכנה.` });
  }
  if (days !== null && c.status === "ready" && days > PREP_DAYS + 3) {
    out.push({ key: "ready_idle", level: "warn", text: "הרכב מוכן ועדיין לא פורסם. כל יום בלי מודעה עולה כסף." });
  }
  if (days !== null && days > targetDays) {
    // After a price cut, give the new price a week before suggesting another one.
    const cutAt = (c.overrides as { price_cut_at?: string } | undefined)?.price_cut_at;
    const recentCut = !!cutAt && (now.getTime() - new Date(cutAt).getTime()) / 86400000 < 7;
    const s = c.status === "published" && !recentCut ? priceSuggestion(c, days - targetDays) : null;
    out.push({ key: "long_stock", level: "bad", text: `${days} ימים במלאי, מעל היעד של ${targetDays}.`, suggestion: s ?? undefined });
  }
  if (c.status === "published" && opts.leads === 0 && days !== null && days > 10) {
    out.push({ key: "no_leads", level: "warn", text: "מפורסם בלי אף פנייה. כדאי לבדוק מחיר, תמונות ותיאור." });
  }
  const planned = carProfit(c).planned;
  if (planned !== null && planned < 0) out.push({ key: "loss", level: "bad", text: "במחיר הנוכחי הרכב צפוי להפסד." });
  else if (planned !== null && opts.targetProfit && planned < opts.targetProfit / 2) {
    out.push({ key: "profit_low", level: "warn", text: `הרווח הצפוי (${planned.toLocaleString("he-IL")} ₪) ירד מתחת לחצי מיעד הרווח של העסק.` });
  }
  return out;
}

/** The planned profit frozen when the car was bought, if the purchase came through the calculator. */
export function profitAtPurchase(c: DealerCar): number | null {
  const a = c.assumptions as { afterOverhead?: number; direct?: number } | null | undefined;
  return c.planned_profit ?? a?.direct ?? null;
}
