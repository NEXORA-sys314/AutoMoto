import { rpc, syncEnabled } from "./sync";
import { FbApiError, fbApiEnabled, normalizeFbListing, searchMarketplaceVehicles } from "./fbapi";
import type { Listing } from "./types";

/**
 * Incremental sweep of Facebook Marketplace car listings around Israel's main
 * cities, newest first. Each run fetches a few pages within a monthly budget
 * spread evenly over the month.
 */
export const CITIES = [
  { name: "תל אביב", lat: 32.0853, lng: 34.7818 },
  { name: "ירושלים", lat: 31.7683, lng: 35.2137 },
  { name: "חיפה", lat: 32.794, lng: 34.9896 },
  { name: "באר שבע", lat: 31.2518, lng: 34.7913 },
  { name: "נתניה", lat: 32.3215, lng: 34.8532 },
  { name: "ראשון לציון", lat: 31.973, lng: 34.7925 },
  { name: "עפולה", lat: 32.6078, lng: 35.2897 },
];
const RADIUS_KM = 35;
const PAGES_PER_CITY = 5;

interface Cursor {
  month?: string; used?: number; day?: string; usedToday?: number;
  city?: number; cursor?: string; pageInCity?: number; sweeps?: number;
  lastRun?: string; lastError?: string; dropped?: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function fbConfig() {
  return {
    monthlyBudget: Number(process.env.FB_MONTHLY_REQUESTS) || 190, // free plan has 200
    perRun: Math.min(20, Number(process.env.FB_REQUESTS_PER_RUN) || 4),
    delayMs: Number(process.env.FB_REQUEST_DELAY_MS) || 1100,       // 1 req/s on Pro
  };
}

export interface FbSyncReport { ran: boolean; reason?: string; requests: number; listings: number; cursor: Cursor }

export async function runFbSync(secret: string): Promise<FbSyncReport> {
  if (!fbApiEnabled()) return { ran: false, reason: "SOCIALAPIS_TOKEN not set", requests: 0, listings: 0, cursor: {} };
  if (!syncEnabled()) return { ran: false, reason: "Supabase not configured", requests: 0, listings: 0, cursor: {} };

  const { monthlyBudget, perRun, delayMs } = fbConfig();
  const now = new Date();
  const month = now.toISOString().slice(0, 7), day = now.toISOString().slice(0, 10);
  const c: Cursor = await rpc<Cursor>("automoto_sync_get_key", { p_secret: secret, p_key: "cursor:facebook" });
  if (c.month !== month) { c.month = month; c.used = 0; }
  if (c.day !== day) { c.day = day; c.usedToday = 0; }
  c.used ??= 0; c.usedToday ??= 0; c.city ??= 0; c.pageInCity ??= 0;
  const daysInMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
  const dailyCap = Math.max(1, Math.ceil(monthlyBudget / daysInMonth));

  const allowed = Math.min(perRun, monthlyBudget - c.used, dailyCap - c.usedToday);
  if (allowed <= 0) {
    const reason = c.used >= monthlyBudget ? `monthly budget of ${monthlyBudget} requests used` : `daily share of ${dailyCap} requests used`;
    return { ran: false, reason, requests: 0, listings: 0, cursor: c };
  }

  let requests = 0, dropped = 0;
  const batch: Listing[] = [];
  const nextCity = () => {
    c.city = (c.city! + 1) % CITIES.length;
    if (c.city === 0) c.sweeps = (c.sweeps ?? 0) + 1;
    c.cursor = undefined; c.pageInCity = 0;
  };
  try {
    while (requests < allowed) {
      if (requests > 0) await sleep(delayMs);
      const city = CITIES[c.city % CITIES.length];
      const res = await searchMarketplaceVehicles({ lat: city.lat, lng: city.lng, radiusKm: RADIUS_KM, cursor: c.cursor });
      requests++;
      for (const it of res.items) {
        const l = normalizeFbListing(it);
        if (l) batch.push(l); else dropped++;
      }
      c.pageInCity!++;
      if (!res.items.length || !res.hasNext || !res.endCursor || c.pageInCity! >= PAGES_PER_CITY) nextCity();
      else c.cursor = res.endCursor;
    }
    c.lastError = undefined;
  } catch (e) {
    c.lastError = e instanceof FbApiError ? `API ${e.status}` : e instanceof Error ? e.message.slice(0, 200) : String(e);
    if (e instanceof FbApiError && (e.status === 403 || e.status === 429)) c.used = monthlyBudget; // out of credits
  }

  const unique = [...new Map(batch.map((l) => [l.id, l])).values()];
  for (let i = 0; i < unique.length; i += 400) {
    await rpc<number>("automoto_ingest", { p_secret: secret, p_rows: unique.slice(i, i + 400) });
  }
  c.dropped = dropped;
  c.used += requests;
  c.usedToday += requests;
  c.lastRun = now.toISOString();
  await rpc("automoto_sync_put_key", { p_secret: secret, p_key: "cursor:facebook", p_state: c });
  return { ran: true, requests, listings: unique.length, cursor: c };
}
