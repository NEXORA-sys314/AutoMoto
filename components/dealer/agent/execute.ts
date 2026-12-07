"use client";
import { supabase } from "@/lib/supabaseBrowser";
import { logAction } from "@/lib/actions";
import { LEAD_STATUS_HE, newTaskId, type DealerCar, type PrepTask } from "@/lib/dealerTypes";
import type { Proposal } from "@/lib/dealerAgent";
import { trackDeal, type TrackableDeal } from "../track";
import { saveBusiness } from "../businessClient";
import { removeEverywhereOnSale } from "../publishing";
import { dealerFetch, type Dealer } from "../useDealer";
import type { ChannelAccounts } from "@/lib/marketing";

/**
 * Carries out a proposal the dealer approved, in the browser with the dealer's own session
 * (the same permissions as doing it by hand), and logs it as an assistant action.
 */
export async function executeProposal(p: Proposal): Promise<{ ok: boolean; message: string; href?: string }> {
  const sb = supabase();
  if (!sb) return { ok: false, message: "אין חיבור" };
  const now = new Date().toISOString();
  const log = (id: string | null, extra?: Record<string, unknown>) => logAction(sb, `agent.${p.kind}`, id ? { type: "car", id } : undefined, { ...p.payload, ...extra, proposal: p.id }, "agent");
  try {
    switch (p.kind) {
      case "track_deal": {
        const id = await trackDeal(p.payload.deal as TrackableDeal);
        if (!id) throw new Error();
        await log(id);
        return { ok: true, message: "נוסף למעקב", href: "/dealer/tracked" };
      }
      case "mark_bought": {
        const price = Number(p.payload.price);
        const id = (p.payload.car_id as string | undefined) ?? (await trackDeal(p.payload.deal as TrackableDeal));
        if (!id) throw new Error();
        const { error } = await sb.from("automoto_dealer_cars").update({ status: "bought", bought_price: price, bought_at: now.slice(0, 10), updated_at: now }).eq("id", id);
        if (error) throw error;
        await log(id);
        return { ok: true, message: "סומן כנקנה ועבר לניהול המלאי", href: `/dealer/inventory?car=${id}` };
      }
      case "set_status": {
        const id = String(p.payload.car_id);
        const sold = p.payload.status === "sold";
        let extra: Record<string, unknown> = {};
        if (sold) {
          // A sale takes the car down everywhere, as when it is marked sold by hand.
          const [{ data: car }, { data: biz }] = await Promise.all([
            sb.from("automoto_dealer_cars").select("*").eq("id", id).single(),
            sb.from("automoto_business").select("channels").maybeSingle(),
          ]);
          if (car?.public_id) await dealerFetch("/api/dealer/publish", { carId: id, action: "unpublish" });
          const accounts = (biz?.channels as ChannelAccounts) ?? {};
          const demo = Object.values(accounts).some((a) => a?.simulated);
          if (car) extra = { marketing: removeEverywhereOnSale(car as DealerCar, { is_demo: demo } as Dealer, accounts).marketing };
        }
        const { error } = await sb.from("automoto_dealer_cars").update({ status: p.payload.status, ...(sold ? { sold_price: Number(p.payload.sold_price), sold_at: now.slice(0, 10), ...extra } : {}), updated_at: now }).eq("id", id);
        if (error) throw error;
        await log(id);
        return { ok: true, message: "השלב עודכן", href: `/dealer/inventory?car=${id}` };
      }
      case "add_task": {
        const id = String(p.payload.car_id);
        const { data, error: e1 } = await sb.from("automoto_dealer_cars").select("tasks").eq("id", id).single();
        if (e1 || !data) throw e1;
        const task: PrepTask = { id: newTaskId(), key: "custom", label: String(p.payload.label), cost: Number(p.payload.cost) || 0, done: false };
        const { error } = await sb.from("automoto_dealer_cars").update({ tasks: [...((data.tasks as PrepTask[]) ?? []), task], updated_at: now }).eq("id", id);
        if (error) throw error;
        await log(id);
        return { ok: true, message: "המשימה נוספה", href: `/dealer/inventory?car=${id}` };
      }
      case "update_price": {
        const id = String(p.payload.car_id);
        const price = Number(p.payload.price);
        const { error } = await sb.from("automoto_dealer_cars").update({ target_price: price, updated_at: now }).eq("id", id);
        if (error) throw error;
        await log(id);
        return { ok: true, message: "המחיר עודכן בתיק הרכב. לעדכון המודעות בכל הערוצים:", href: `/dealer/publish?car=${id}` };
      }
      case "lead_followup": {
        const id = String(p.payload.lead_id);
        const { data: lead, error: e1 } = await sb.from("automoto_leads").select("history,status").eq("id", id).single();
        if (e1 || !lead) throw e1;
        const days = Number(p.payload.follow_up_days) || 0;
        const at = new Date(); at.setDate(at.getDate() + days); at.setHours(10, 0, 0, 0);
        const status = p.payload.status as string | undefined;
        const ev = [p.payload.note ? { at: now, kind: "note", text: String(p.payload.note), by: "agent" } : null, status && status !== lead.status ? { at: now, kind: "status", text: LEAD_STATUS_HE[status as keyof typeof LEAD_STATUS_HE] ?? status, by: "agent" } : null].filter(Boolean);
        const { error } = await sb.from("automoto_leads").update({
          ...(days ? { follow_up_at: at.toISOString() } : {}), ...(status ? { status, ...(status === "won" || status === "lost" ? { follow_up_at: null } : {}) } : {}),
          history: [...((lead.history as unknown[]) ?? []), ...ev].slice(-80),
        }).eq("id", id);
        if (error) throw error;
        await log(null, { lead_id: id });
        return { ok: true, message: "הליד עודכן", href: "/dealer/leads" };
      }
      case "update_settings": {
        const { error } = await saveBusiness(sb, p.payload.patch as Record<string, number>);
        if (error) throw error;
        await log(null);
        return { ok: true, message: "ההגדרות עודכנו", href: "/dealer/business" };
      }
    }
  } catch { /* fall through */ }
  return { ok: false, message: "הפעולה נכשלה. אפשר לנסות שוב או לעשות אותה ידנית." };
}
