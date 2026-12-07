import { canonKey } from "./carNames";
import type { Listing } from "./types";

/**
 * Market history from the listings table: when each ad was first and last seen and how its price moved.
 * An ad not seen for 3 days is "removed" – it may have sold, expired or been taken down, so removal is
 * never treated as a sale. History is collected from the start of the sync, so early on it is short;
 * anything shown in its place is marked as illustration.
 */

export interface ModelYearStats { active: number; new7: number; removed: number; dropped: number; lifeMed: number | null; lifeN: number; since: string | null }
interface StatRow { make: string; model: string; year: number; active: number; new7: number; removed: number; dropped: number; life_med: number | null; life_n: number; first_seen: string | null }
export interface Republished { id: string; prevId: string; prevPrice: number; prevFirstSeen: string; prevLastSeen: string }

/** A set-returning database function, read in pages (the API returns at most 1,000 rows per call). */
async function rpcAll<T>(fn: string, args: Record<string, unknown>, order: string, page = 1000): Promise<T[]> {
  const base = process.env.SUPABASE_URL, key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) return [];
  const out: T[] = [];
  for (let offset = 0; offset < 200000; offset += page) {
    const res = await fetch(`${base}/rest/v1/rpc/${fn}?order=${order}&limit=${page}&offset=${offset}`, {
      method: "POST", headers: { apikey: key, "content-type": "application/json" }, body: JSON.stringify(args), cache: "no-store",
    });
    if (!res.ok) throw new Error(`${fn} failed: ${res.status}`);
    const rows = (await res.json()) as T[];
    out.push(...rows);
    if (rows.length < page) break;
  }
  return out;
}

/** Per model and year (merged across spellings by canonKey), for the last `days` days. */
export async function loadModelStats(days = 14): Promise<Map<string, ModelYearStats>> {
  const rows = await rpcAll<StatRow>("automoto_model_stats", { p_days: days }, "make,model,year");
  const out = new Map<string, ModelYearStats>();
  for (const r of rows ?? []) {
    const k = `${canonKey(r)}|${r.year}`;
    const p = out.get(k);
    if (!p) { out.set(k, { active: r.active, new7: r.new7, removed: r.removed, dropped: r.dropped, lifeMed: r.life_med === null ? null : Number(r.life_med), lifeN: r.life_n, since: r.first_seen }); continue; }
    // Two spellings of one model: weight the median lifetimes by their counts.
    const n = p.lifeN + r.life_n;
    p.lifeMed = n ? ((p.lifeMed ?? 0) * p.lifeN + (Number(r.life_med) || 0) * r.life_n) / n : null;
    p.active += r.active; p.new7 += r.new7; p.removed += r.removed; p.dropped += r.dropped; p.lifeN = n;
    if (r.first_seen && (!p.since || r.first_seen < p.since)) p.since = r.first_seen;
  }
  return out;
}

export async function loadRepublished(): Promise<Map<string, Republished>> {
  const rows = await rpcAll<{ id: string; prev_id: string; prev_price: number; prev_first_seen: string; prev_last_seen: string }>("automoto_republished", {}, "id");
  return new Map((rows ?? []).map((r) => [r.id, { id: r.id, prevId: r.prev_id, prevPrice: Number(r.prev_price), prevFirstSeen: r.prev_first_seen, prevLastSeen: r.prev_last_seen }]));
}

/** Stats for a model over a span of years (year ±2 by default), summed. */
export function statsFor(stats: Map<string, ModelYearStats>, car: Pick<Listing, "make" | "model" | "year">, span = 2): ModelYearStats {
  const key = canonKey(car);
  const acc: ModelYearStats = { active: 0, new7: 0, removed: 0, dropped: 0, lifeMed: null, lifeN: 0, since: null };
  let lifeSum = 0;
  for (let y = car.year - span; y <= car.year + span; y++) {
    const s = stats.get(`${key}|${y}`);
    if (!s) continue;
    acc.active += s.active; acc.new7 += s.new7; acc.removed += s.removed; acc.dropped += s.dropped;
    if (s.lifeMed !== null) { lifeSum += s.lifeMed * s.lifeN; acc.lifeN += s.lifeN; }
    if (s.since && (!acc.since || s.since < acc.since)) acc.since = s.since;
  }
  acc.lifeMed = acc.lifeN ? Math.round((lifeSum / acc.lifeN) * 10) / 10 : null;
  return acc;
}

/** Price cut since the ad was first seen, from its price history. */
export function priceDrop(l: Pick<Listing, "price" | "priceHistory" | "previousPrice">): { from: number; pct: number } | null {
  const first = l.priceHistory?.[0]?.price;
  const from = first && first > l.price ? first : l.previousPrice && l.previousPrice > l.price ? l.previousPrice : null;
  return from ? { from, pct: Math.round((1 - l.price / from) * 100) } : null;
}

/* ---------------- Illustrative trend (until enough real history exists) ---------------- */

function seeded(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}

export interface TrendPoint { week: string; median: number; listings: number }

/**
 * A 26-week asking-price series for a model, ending at today's real median and supply: yearly
 * depreciation of ~9%, a mild seasonal swing and noise, the same every time for the same model.
 * For illustration only – the UI must label it as such.
 */
export function illustrativeTrend(key: string, median: number, supply: number, now = new Date(), weeks = 26): TrendPoint[] {
  const rnd = seeded(key);
  const drift = 0.09 / 52 * (0.6 + rnd() * 0.8);
  const out: TrendPoint[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 7 * 86400000);
    const season = Math.sin(((d.getMonth() + 1) / 12) * 2 * Math.PI) * 0.012;
    const noise = (rnd() - 0.5) * 0.02;
    const m = i === 0 ? median : median * (1 + drift * i + season + noise);
    const n = i === 0 ? supply : Math.max(1, Math.round(supply * (0.8 + rnd() * 0.4)));
    out.push({ week: d.toISOString().slice(0, 10), median: Math.round(m / 100) * 100, listings: n });
  }
  return out;
}
