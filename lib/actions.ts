import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Log of actions on the dealer's data (automoto_actions, RLS: own rows only).
 * actor "agent" marks actions the assistant took after the dealer approved them.
 * Logging never blocks the action itself.
 */
export async function logAction(
  sb: SupabaseClient | null,
  kind: string,
  entity?: { type: string; id: string },
  payload?: Record<string, unknown>,
  actor: "user" | "agent" = "user",
): Promise<void> {
  if (!sb) return;
  try {
    await sb.from("automoto_actions").insert({ kind, entity: entity?.type ?? null, entity_id: entity?.id ?? null, payload: payload ?? null, actor });
  } catch { /* best effort */ }
}
