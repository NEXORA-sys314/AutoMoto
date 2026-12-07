import type { Listing } from "./types";
import { allListings } from "./store";
import { remoteListings } from "./remote";

/** Once this many real listings exist, demo listings are dropped everywhere. */
export const REAL_LISTINGS_THRESHOLD = 50;

/**
 * Every listing the app can show: Yad2 API listings from Supabase, plus the
 * local store (pasted/ingested listings and, until real data arrives, demo).
 */
export async function getPool(opts: { includeDemo?: boolean; strict?: boolean } = {}): Promise<Listing[]> {
  const remote = await remoteListings({ strict: opts.strict });
  const local = allListings();
  const realCount = remote.length + local.filter((l) => !l.id.startsWith("demo-")).length;
  const keepDemo = opts.includeDemo !== false && realCount < REAL_LISTINGS_THRESHOLD;
  return [...remote, ...(keepDemo ? local : local.filter((l) => !l.id.startsWith("demo-")))];
}

export async function hasRealListings(): Promise<boolean> {
  const pool = await getPool({ includeDemo: false });
  return pool.length >= REAL_LISTINGS_THRESHOLD;
}
