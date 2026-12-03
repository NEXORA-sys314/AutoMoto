import type { Listing } from "./types";

/**
 * Active listings ingested into Supabase (Yad2 API sync). Read with the
 * publishable key; row-level security exposes only listings seen in the
 * last 3 days. Cached in memory for a few minutes per server instance.
 */
const TTL_MS = 5 * 60 * 1000;
const MAX_ROWS = 60000;
const PAGE = 1000;
const PARALLEL = 8;
let cache: { at: number; rows: Listing[] } | null = null;
let inflight: Promise<Listing[]> | null = null;

interface Row { listing: Listing; price_history: { at: string; price: number }[]; first_seen: string }

async function page(base: string, key: string, from: number, count = false): Promise<{ rows: Row[]; total?: number }> {
  const res = await fetch(`${base}/rest/v1/automoto_listings?select=listing,price_history,first_seen&order=last_seen.desc,id.asc`, {
    headers: { apikey: key, Range: `${from}-${from + PAGE - 1}`, "Range-Unit": "items", ...(count ? { Prefer: "count=exact" } : {}) },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`listings read failed: ${res.status}`);
  const total = count ? Number(res.headers.get("content-range")?.split("/")[1]) : undefined;
  return { rows: (await res.json()) as Row[], total: Number.isFinite(total) ? total : undefined };
}

/** First page with the total count, then the rest several pages at a time (one by one took ~13s for 20k rows). */
async function load(): Promise<Listing[]> {
  const base = process.env.SUPABASE_URL, key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) return [];
  const first = await page(base, key, 0, true);
  const total = Math.min(MAX_ROWS, first.total ?? MAX_ROWS);
  const starts: number[] = [];
  for (let from = PAGE; from < total; from += PAGE) starts.push(from);
  const pages: Row[][] = [first.rows];
  for (let i = 0; i < starts.length; i += PARALLEL) {
    const batch = await Promise.all(starts.slice(i, i + PARALLEL).map((f) => page(base, key, f).then((r) => r.rows)));
    pages.push(...batch);
    if (first.total === undefined && batch.some((b) => b.length < PAGE)) break;
  }
  const out: Listing[] = [], seen = new Set<string>();
  for (const r of pages.flat()) {
    if (!r.listing?.id || seen.has(r.listing.id)) continue;
    seen.add(r.listing.id);
    out.push({ ...r.listing, firstSeen: r.first_seen, priceHistory: Array.isArray(r.price_history) ? r.price_history : undefined });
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
