import type { Listing } from "./types";

/**
 * Active listings ingested into Supabase (Yad2 API sync). Read with the
 * publishable key; row-level security exposes only listings seen in the
 * last 3 days. Cached in memory for a few minutes per server instance.
 */
const TTL_MS = 5 * 60 * 1000;
const MAX_ROWS = 20000;
let cache: { at: number; rows: Listing[] } | null = null;
let inflight: Promise<Listing[]> | null = null;

interface Row { listing: Listing; price_history: { at: string; price: number }[]; first_seen: string }

async function load(): Promise<Listing[]> {
  const base = process.env.SUPABASE_URL, key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) return [];
  const out: Listing[] = [];
  for (let from = 0; from < MAX_ROWS; from += 1000) {
    const res = await fetch(`${base}/rest/v1/automoto_listings?select=listing,price_history,first_seen&order=last_seen.desc`, {
      headers: { apikey: key, Range: `${from}-${from + 999}`, "Range-Unit": "items" },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`listings read failed: ${res.status}`);
    const rows = (await res.json()) as Row[];
    for (const r of rows) {
      if (!r.listing?.id) continue;
      out.push({ ...r.listing, firstSeen: r.first_seen, priceHistory: Array.isArray(r.price_history) ? r.price_history : undefined });
    }
    if (rows.length < 1000) break;
  }
  return out;
}

export async function remoteListings(): Promise<Listing[]> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.rows;
  inflight ??= load()
    .then((rows) => { cache = { at: Date.now(), rows }; return rows; })
    .catch((e) => { console.error(e); return cache?.rows ?? []; })
    .finally(() => { inflight = null; });
  return inflight;
}
