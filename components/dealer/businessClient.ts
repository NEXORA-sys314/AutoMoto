import type { SupabaseClient } from "@supabase/supabase-js";
import { emptySettings, type BusinessSettings } from "@/lib/business";

/** The dealer's business settings, or the empty defaults when none were saved yet. */
export async function loadBusiness(sb: SupabaseClient): Promise<{ settings: BusinessSettings; saved: boolean }> {
  const { data } = await sb.from("automoto_business").select("*").maybeSingle();
  return data ? { settings: { ...emptySettings(), ...(data as Partial<BusinessSettings>) } as BusinessSettings, saved: true } : { settings: emptySettings(), saved: false };
}

/** Save part of the settings (creates the row on first save). */
export async function saveBusiness(sb: SupabaseClient, patch: Partial<BusinessSettings>) {
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return { error: new Error("not signed in") };
  return sb.from("automoto_business").upsert({ user_id: u.user.id, ...patch, updated_at: new Date().toISOString() });
}
