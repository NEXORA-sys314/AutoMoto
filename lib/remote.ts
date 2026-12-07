import type { Listing } from "./types";

/**
 * Active listings ingested into Supabase (Yad2 API sync). Read with the
 * publishable key; row-level security exposes only listings seen in the
 * last 3 days. Cached in memory for a few minutes per server instance.
 *
 * The anonymous role has a 3s statement timeout. Paging with OFFSET over a sort
 * makes every page rescan everything before it (≈2.4s for the last page, so
 * parallel pages timed out under load). Instead the table is split into id ranges
 * and each range is walked with keyset paging on the primary key: every request
 * reads only its own 1000 rows.
 */
const TTL_MS = 5 * 60 * 1000;
const MAX_ROWS = 60000;
const PAGE = 1000;
const RANGE = 3000;
const PARALLEL = 6;
let cache: { at: number; rows: Listing[] } | null = null;
let inflight: Promise<Listing[]> | null = null;

interface Row { id: string; listing: Listing; price_history: { at: string; price: number }[]; first_seen: string }

async function get(url: string, key: string, extra: Record<string, string> = {}, method = "GET"): Promise<Response> {
  let last: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { method, headers: { apikey: key, ...extra }, cache: "no-store" });
      if (res.ok) return res;
      last = new Error(`listings read failed: ${res.status}`);
      if (res.status < 500) break;
    } catch (e) { last = e; }
    await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
  }
  throw last;
}

const enc = encodeURIComponent;

async function total(base: string, key: string): Promise<number> {
  const res = await get(`${base}/rest/v1/automoto_listings?select=id&limit=1`, key, { Prefer: "count=exact" }, "HEAD");
  const n = Number(res.headers.get("content-range")?.split("/")[1]);
  return Number.isFinite(n) ? Math.min(MAX_ROWS, n) : MAX_ROWS;
}

/** The id at a given position in id order (reads the id index only). */
async function idAt(base: string, key: string, offset: number): Promise<string | null> {
  const res = await get(`${base}/rest/v1/automoto_listings?select=id&order=id.asc&offset=${offset}&limit=1`, key);
  const rows = (await res.json()) as { id: string }[];
  return rows[0]?.id ?? null;
}

/** Every row with from <= id < to, 1000 at a time by keyset. */
async function range(base: string, key: string, from: string | null, to: string | null): Promise<Row[]> {
  const out: Row[] = [];
  let after: string | null = null;
  for (;;) {
    const f = [after !== null ? `id=gt.${enc(after)}` : from !== null ? `id=gte.${enc(from)}` : "", to !== null ? `id=lt.${enc(to)}` : ""].filter(Boolean).join("&");
    const res = await get(`${base}/rest/v1/automoto_listings?select=id,listing,price_history,first_seen&order=id.asc&limit=${PAGE}${f ? `&${f}` : ""}`, key);
    const rows = (await res.json()) as Row[];
    out.push(...rows);
    if (rows.length < PAGE || out.length > MAX_ROWS) return out;
    after = rows[rows.length - 1].id;
  }
}

async function load(): Promise<Listing[]> {
  const base = process.env.SUPABASE_URL, key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) return [];
  const n = await total(base, key);
  const cuts: (string | null)[] = (await Promise.all(Array.from({ length: Math.ceil(n / RANGE) - 1 }, (_, i) => idAt(base, key, (i + 1) * RANGE))))
    .filter((x): x is string => !!x);
  const bounds = [null, ...[...new Set(cuts)].sort(), null] as (string | null)[];
  const ranges: [string | null, string | null][] = [];
  for (let i = 0; i < bounds.length - 1; i++) ranges.push([bounds[i], bounds[i + 1]]);
  const parts: Row[][] = [];
  for (let i = 0; i < ranges.length; i += PARALLEL) parts.push(...(await Promise.all(ranges.slice(i, i + PARALLEL).map(([a, b]) => range(base, key, a, b)))));
  const out: Listing[] = [], seen = new Set<string>();
  for (const r of parts.flat()) {
    if (!r.listing?.id || seen.has(r.listing.id)) continue;
    seen.add(r.listing.id);
    out.push({ ...r.listing, firstSeen: r.first_seen, priceHistory: Array.isArray(r.price_history) ? r.price_history : undefined });
  }
  // Newest first, as before (callers expect recently seen listings first).
  return out.sort((a, b) => (b.postedAt ?? "").localeCompare(a.postedAt ?? ""));
}

/**
 * The listings, or the last good copy if the database fails. With `strict`, a failure with no
 * good copy throws instead of returning nothing, so cached screens never store an empty market.
 */
export async function remoteListings(opts: { strict?: boolean } = {}): Promise<Listing[]> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.rows;
  inflight ??= load()
    .then((rows) => { if (rows.length || !cache) cache = { at: Date.now(), rows }; return cache.rows; })
    .finally(() => { inflight = null; });
  try {
    return await inflight;
  } catch (e) {
    console.error(e);
    if (cache) return cache.rows;
    if (opts.strict) throw e;
    return [];
  }
}
