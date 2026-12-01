/** Rows of the dealer's own tables (automoto_dealer_cars / automoto_leads), read and written by the dealer under RLS. */

export interface PrepTask { id: string; key: string; label: string; cost: number; done: boolean }

export type CarStatus = "prep" | "ready" | "published" | "sold";
export const CAR_STATUS_HE: Record<CarStatus, string> = { prep: "בהכנה", ready: "מוכן לפרסום", published: "מפורסם", sold: "נמכר" };

export interface DealerCar {
  id: string; listing_id?: string | null;
  make: string; model: string; year: number; km?: number | null; hand?: number | null; plate?: string | null;
  color?: string | null; fuel?: string | null; gearbox?: string | null; city?: string | null;
  photos: string[]; description?: string | null;
  bought_price?: number | null; bought_at?: string | null; target_price?: number | null; planned_profit?: number | null;
  status: CarStatus; tasks: PrepTask[];
  sold_price?: number | null; sold_at?: string | null; notes?: string | null; public_id?: string | null;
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

export const prepCost = (c: Pick<DealerCar, "tasks">) => c.tasks.reduce((s, t) => s + (t.cost || 0), 0);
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
