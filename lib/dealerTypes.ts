/** Rows of the dealer's own tables (automoto_dealer_cars / automoto_leads), read and written by the dealer under RLS. */

/** One line of the car's prep plan. `cost` is the estimate; `actual` is what was really paid, once known. */
export interface PrepTask {
  id: string; key: string; label: string; cost: number; done: boolean;
  /** mech | body | clean | publish (inferred when missing). */
  group?: string;
  /** Estimate range, when the estimate came from the repair table. */
  low?: number; high?: number;
  actual?: number | null;
  doneAt?: string | null;
}

/** One car file from first interest to sale. "tracking" files are deals under consideration, not stock. */
export type CarStatus = "tracking" | "bought" | "prep" | "ready" | "published" | "sold";
export const CAR_STATUS_HE: Record<CarStatus, string> = { tracking: "במעקב", bought: "נרכש", prep: "בהכנה והשבחה", ready: "מוכן לפרסום", published: "מפורסם", sold: "נמכר" };
/** The inventory board's stages (everything after the purchase). */
export const STOCK_STATUSES: CarStatus[] = ["bought", "prep", "ready", "published", "sold"];

/** The ad as it was when the car was first tracked, and the deal-hunt figures at that moment. */
export interface CarSource {
  title?: string; price: number; estimate?: number; net?: number; roi?: number; pct?: number; prep?: number;
  url?: string; imageUrl?: string; seenAt?: string; sellerType?: string; previousPrice?: number;
  comparables?: number; speed?: string; medianDaysListed?: number | null; suspicious?: boolean;
  /** A demo sample listing (no public page). */
  sample?: boolean; trackedAt: string;
}

export interface DealerCar {
  id: string; listing_id?: string | null;
  make: string; model: string; year: number; km?: number | null; hand?: number | null; plate?: string | null;
  color?: string | null; fuel?: string | null; gearbox?: string | null; city?: string | null;
  photos: string[]; description?: string | null;
  bought_price?: number | null; bought_at?: string | null; target_price?: number | null; planned_profit?: number | null;
  status: CarStatus; tasks: PrepTask[];
  sold_price?: number | null; sold_at?: string | null; notes?: string | null; public_id?: string | null;
  source?: CarSource | null; analysis?: Record<string, unknown> | null;
  /** Values set for this deal only, over the business defaults. */
  overrides?: Record<string, unknown>;
  /** The assumptions the deal was calculated with, frozen when it closes. */
  assumptions?: Record<string, unknown> | null;
  /** Publishing center: per-channel ads and statuses, and the action log (see lib/marketing). */
  marketing?: Record<string, unknown> | null;
  created_at: string; updated_at: string;
}

export type LeadStatus = "new" | "contacted" | "meeting" | "won" | "lost";
export const LEAD_STATUS_HE: Record<LeadStatus, string> = { new: "חדש", contacted: "דיברנו", meeting: "נקבעה פגישה", won: "נסגר", lost: "לא רלוונטי" };
export const LEAD_SOURCE_HE = { site: "מהאתר", phone: "שיחה", whatsapp: "וואטסאפ", manual: "ידני" } as const;

export interface Lead {
  id: string; car_id?: string | null; listing_id?: string | null;
  name: string; phone?: string | null; message?: string | null;
  source: keyof typeof LEAD_SOURCE_HE; status: LeadStatus;
  follow_up_at?: string | null; notes?: string | null; created_at: string;
}

/** What a task costs now: the actual amount once entered, otherwise the estimate. */
export const taskCost = (t: PrepTask) => (t.actual ?? null) !== null ? (t.actual as number) : t.cost || 0;
/** Prep spend: actual where known, estimate for the rest. */
export const prepCost = (c: Pick<DealerCar, "tasks">) => c.tasks.reduce((s, t) => s + taskCost(t), 0);
export const carTitle = (c: Pick<DealerCar, "make" | "model" | "year">, makeHe: (m: string) => string) => `${makeHe(c.make)} ${c.model} ${c.year}`;

/** Planned profit at the target price, or actual profit once sold. */
export function carProfit(c: DealerCar): { planned: number | null; actual: number | null } {
  const cost = (c.bought_price ?? 0) + prepCost(c);
  return {
    planned: c.target_price && c.bought_price ? c.target_price - cost : null,
    actual: c.status === "sold" && c.sold_price && c.bought_price ? c.sold_price - cost : null,
  };
}

export const newTaskId = () => Math.random().toString(36).slice(2, 10);
