"use client";
import { supabase } from "@/lib/supabaseBrowser";
import { logAction } from "@/lib/actions";
import { newTaskId, type PrepTask } from "@/lib/dealerTypes";
import type { Proposal } from "@/lib/dealerAgent";
import { trackDeal, type TrackableDeal } from "../track";
import { saveBusiness } from "../businessClient";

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
        const { error } = await sb.from("automoto_dealer_cars").update({ status: p.payload.status, ...(sold ? { sold_price: Number(p.payload.sold_price), sold_at: now.slice(0, 10) } : {}), updated_at: now }).eq("id", id);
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
