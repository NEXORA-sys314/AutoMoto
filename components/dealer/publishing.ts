"use client";
import { channelDef, withChannel, type ChannelAccounts, type ChannelKey, type Marketing } from "@/lib/marketing";
import type { DealerCar } from "@/lib/dealerTypes";
import { dealerFetch, type Dealer } from "./useDealer";

export interface ActionResult { marketing: Marketing; patch?: Partial<DealerCar>; error?: string; manual?: boolean }

/** What a channel action can do for this dealer: real publish, a demo simulation, or only manual copy. */
export function channelReach(k: ChannelKey, dealer: Pick<Dealer, "is_demo">, accounts: ChannelAccounts): "direct" | "simulated" | "manual" {
  const d = channelDef(k);
  if (d.mode === "direct") return "direct";
  if (d.mode === "connect" && accounts[k]?.connected && dealer.is_demo) return "simulated";
  return "manual";
}

/**
 * Publish (or update) one channel. The AutoMoto site goes through the real publish API (simulated in demo);
 * a connected channel in a demo account is simulated and logged as such; anything else is left for the dealer
 * to post by hand, and is only marked active when they say they posted it (`manualDone`).
 */
export async function publishChannel(car: DealerCar, k: ChannelKey, dealer: Dealer, accounts: ChannelAccounts, ad: { title?: string; text?: string }, opts: { update?: boolean; manualDone?: boolean } = {}): Promise<ActionResult> {
  const m = (car.marketing ?? {}) as Marketing;
  const action = opts.update ? "update" : "publish";
  const reach = channelReach(k, dealer, accounts);
  const now = new Date().toISOString();
  const base = { title: ad.title, text: ad.text, price: car.target_price ?? null, scheduledAt: null, error: null };
  if (reach === "direct") {
    const patch: Partial<DealerCar> = ad.text && ad.text !== car.description ? { description: ad.text } : {};
    if (patch.description) {
      // The site ad is built from the car file: save the text first so the published ad carries it.
      const { supabase } = await import("@/lib/supabaseBrowser");
      await supabase()!.from("automoto_dealer_cars").update({ description: patch.description }).eq("id", car.id);
    }
    const res = await dealerFetch("/api/dealer/publish", { carId: car.id, action: "publish" });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { marketing: withChannel(m, k, { status: "failed", error: d.error ?? "הפרסום נכשל" }, { action, ok: false, msg: d.error ?? "הפרסום נכשל" }), patch, error: d.error ?? "הפרסום נכשל" };
    }
    const simulated = !!d.preview;
    return {
      marketing: withChannel(m, k, { ...base, status: "active", publishedAt: m.channels?.[k]?.publishedAt && opts.update ? m.channels[k]!.publishedAt : now, simulated }, { action, ok: true, msg: simulated ? (opts.update ? "הדמיה: המודעה באתר עודכנה (לא עלתה לאתר)" : "הדמיה: הרכב סומן כמפורסם, לא עלה לאתר") : opts.update ? "המודעה באתר עודכנה" : "פורסם באתר", simulated }),
      patch: { ...patch, status: "published", ...(d.listingId ? { public_id: d.listingId } : {}) },
    };
  }
  if (reach === "simulated") {
    return { marketing: withChannel(m, k, { ...base, status: "active", publishedAt: opts.update && m.channels?.[k]?.publishedAt ? m.channels[k]!.publishedAt : now, simulated: true }, { action, ok: true, msg: `הדמיה: ${opts.update ? "עדכון" : "פרסום"} ב${channelDef(k).label} לא נשלח לשירות האמיתי`, simulated: true }) };
  }
  if (opts.manualDone) {
    return { marketing: withChannel(m, k, { ...base, status: "active", publishedAt: now, manual: true }, { action, ok: true, msg: `סומן שפורסם ידנית ב${channelDef(k).label}` }) };
  }
  return { marketing: withChannel(m, k, { ...base, status: m.channels?.[k]?.status === "active" ? "active" : "draft" }), manual: true };
}

/** Take a channel down. The site ad is removed through the API; connected channels are simulated in demo; manual ones are marked by the dealer. */
export async function removeChannel(car: DealerCar, k: ChannelKey, dealer: Dealer, accounts: ChannelAccounts, reason = ""): Promise<ActionResult> {
  const m = (car.marketing ?? {}) as Marketing;
  const reach = channelReach(k, dealer, accounts);
  const now = new Date().toISOString();
  if (reach === "direct") {
    const res = await dealerFetch("/api/dealer/publish", { carId: car.id, action: "unpublish" });
    if (!res.ok) return { marketing: withChannel(m, k, {}, { action: "remove", ok: false, msg: "ההסרה מהאתר נכשלה" }), error: "ההסרה מהאתר נכשלה" };
    return { marketing: withChannel(m, k, { status: "removed", removedAt: now }, { action: "remove", ok: true, msg: `הוסר מהאתר${reason}`, simulated: !!dealer.is_demo }), patch: car.status === "published" ? { status: "ready", public_id: null } : { public_id: null } };
  }
  const sim = reach === "simulated";
  return { marketing: withChannel(m, k, { status: "removed", removedAt: now }, { action: "remove", ok: true, msg: sim ? `הדמיה: הסרה מ${channelDef(k).label}${reason}` : `סומן להסרה ידנית מ${channelDef(k).label}${reason} — יש להוריד את המודעה בעצמכם`, simulated: sim }) };
}

/** When the car is sold: every active or scheduled channel except the site (removed by the sale flow) is taken down. */
export function removeEverywhereOnSale(car: DealerCar, dealer: Dealer, accounts: ChannelAccounts): { marketing: Marketing; manual: ChannelKey[] } {
  let m = (car.marketing ?? {}) as Marketing;
  const manual: ChannelKey[] = [];
  for (const k of Object.keys(m.channels ?? {}) as ChannelKey[]) {
    const st = m.channels![k]!.status;
    if (st !== "active" && st !== "scheduled") continue;
    const reach = channelReach(k, dealer, accounts);
    if (reach === "manual" && k !== "automoto" && st === "active") manual.push(k);
    m = withChannel(m, k, { status: "removed", removedAt: new Date().toISOString(), scheduledAt: null }, {
      action: "remove", ok: true, simulated: reach === "simulated",
      msg: k === "automoto" ? "הרכב נמכר: הוסר מהאתר" : reach === "simulated" ? `הרכב נמכר. הדמיה: הוסר מ${channelDef(k).label}` : st === "scheduled" ? `הרכב נמכר: התזמון ב${channelDef(k).label} בוטל` : `הרכב נמכר: יש להוריד ידנית את המודעה ב${channelDef(k).label}`,
    });
  }
  return { marketing: m, manual };
}
