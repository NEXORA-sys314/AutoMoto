"use client";
import { supabase } from "@/lib/supabaseBrowser";
import { logAction } from "@/lib/actions";
import type { CarSource, DealerCar } from "@/lib/dealerTypes";

/** A deal-hunt row, as much of it as a car file needs. */
export interface TrackableDeal {
  id: string; title?: string; make: string; model: string; year: number; km?: number; hand?: number; city?: string;
  price: number; estimate?: number; net?: number; roi?: number; pct?: number; prep?: number;
  imageUrl?: string; sourceUrl?: string; seenAt?: string; sellerType?: string; previousPrice?: number;
  comparables?: number; speed?: string; medianDaysListed?: number | null; suspicious?: boolean; sample?: boolean;
}

/** The dealer's car files opened from these listings, by listing id. */
export async function trackedIds(): Promise<Map<string, string>> {
  const sb = supabase();
  if (!sb) return new Map();
  const { data } = await sb.from("automoto_dealer_cars").select("id,listing_id").not("listing_id", "is", null);
  return new Map((data ?? []).map((r) => [r.listing_id as string, r.id as string]));
}

/**
 * Opens a car file in "tracking" for a listing (or returns the one already open), keeping the ad and
 * the deal figures as they are now, so later analysis, purchase and sale all build on the same file.
 */
export async function trackDeal(d: TrackableDeal): Promise<string | null> {
  const sb = supabase();
  if (!sb) return null;
  const { data: have } = await sb.from("automoto_dealer_cars").select("id").eq("listing_id", d.id).limit(1);
  if (have?.[0]) return have[0].id as string;
  const source: CarSource = {
    title: d.title, price: d.price, estimate: d.estimate, net: d.net, roi: d.roi, pct: d.pct, prep: d.prep,
    url: d.sample ? `/dealer/ad/${encodeURIComponent(d.id)}` : d.sourceUrl ?? `/car/${d.id}`, imageUrl: d.imageUrl, seenAt: d.seenAt,
    sellerType: d.sellerType, previousPrice: d.previousPrice, comparables: d.comparables, speed: d.speed,
    medianDaysListed: d.medianDaysListed, suspicious: d.suspicious, sample: d.sample, trackedAt: new Date().toISOString(),
  };
  const row: Partial<DealerCar> = {
    listing_id: d.id, make: d.make, model: d.model, year: d.year, km: d.km ?? null, hand: d.hand ?? null, city: d.city ?? null,
    photos: d.imageUrl ? [d.imageUrl] : [], status: "tracking", tasks: [], source,
    target_price: d.estimate ? Math.round((d.estimate * 0.97) / 100) * 100 : null,
  };
  const { data, error } = await sb.from("automoto_dealer_cars").insert(row).select("id").single();
  if (error || !data) return null;
  await logAction(sb, "deal.track", { type: "car", id: data.id }, { listing: d.id, price: d.price });
  return data.id as string;
}
