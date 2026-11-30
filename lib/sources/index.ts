import type { Listing, SourceId } from "../types";

/**
 * Every listing source implements this. Add a new marketplace by writing one
 * adapter and registering it below - the rest of the app only sees `Listing`.
 */
export interface SourceAdapter {
  id: SourceId;
  name: string;
  /** How listings get in: pulled on a schedule, pushed by webhook, or pasted by users. */
  mode: "pull" | "push" | "paste";
  enabled(): boolean;
  /** Short human explanation shown in the Sources panel. */
  howItWorks: string;
  /** Pull adapters only. */
  fetchListings?(): Promise<Listing[]>;
}

import { yad2Source } from "./yad2";
import { whatsappSource } from "./whatsapp";
import { facebookSource } from "./facebook";

export const SOURCES: SourceAdapter[] = [yad2Source, facebookSource, whatsappSource];

export async function syncPullSources(): Promise<{ source: SourceId; count: number; error?: string }[]> {
  const results = [];
  for (const s of SOURCES) {
    if (s.mode !== "pull" || !s.enabled() || !s.fetchListings) continue;
    try {
      const items = await s.fetchListings();
      const { upsertListings } = await import("../store");
      upsertListings(items);
      results.push({ source: s.id, count: items.length });
    } catch (e) {
      results.push({ source: s.id, count: 0, error: e instanceof Error ? e.message : String(e) });
    }
  }
  return results;
}
