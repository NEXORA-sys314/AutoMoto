import { rpc, syncEnabled } from "./sync";
import { normalizeYad2Ad, searchVehicles, Yad2ApiError, yad2ApiEnabled } from "./yad2api";
import type { Listing } from "./types";

/**
 * Incremental sweep of Yad2 car listings, one production year at a time,
 * a few pages per run. Runs are triggered on a schedule (Supabase pg_cron
 * calls /api/sync/yad2). A monthly request budget keeps API costs capped.
 */
interface Cursor {
  month?: string;      // "2026-11": budget period
  used?: number;       // requests used this month
  day?: string;        // "2026-11-30": daily pacing period
  usedToday?: number;  // requests used today
  year?: number;       // production year being swept
  page?: number;       // next page for that year
  sweeps?: number;     // completed full sweeps
  lastRun?: string;
  lastError?: string;
  dropped?: number;    // rows the normalizer could not use in the last run
}

const OLDEST_YEAR_BACK = 15;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const thisYearOf = (d: Date) => d.getUTCFullYear();

export function syncConfig() {
  return {
    monthlyBudget: Number(process.env.YAD2_MONTHLY_REQUESTS) || 240, // free plan has 250
    perRun: Math.min(25, Number(process.env.YAD2_REQUESTS_PER_RUN) || 10),
    delayMs: Number(process.env.YAD2_REQUEST_DELAY_MS) || 2100,       // 30/min on Pro
  };
}

export interface SyncReport { ran: boolean; reason?: string; requests: number; listings: number; cursor: Cursor }

export async function runYad2Sync(secret: string): Promise<SyncReport> {
  if (!yad2ApiEnabled()) return { ran: false, reason: "RAPIDAPI_KEY not set", requests: 0, listings: 0, cursor: {} };
  if (!syncEnabled()) return { ran: false, reason: "Supabase not configured", requests: 0, listings: 0, cursor: {} };

  const { monthlyBudget, perRun, delayMs } = syncConfig();
  const now = new Date();
  const month = now.toISOString().slice(0, 7);
  const thisYear = now.getUTCFullYear();
  const c: Cursor = await rpc<Cursor>("automoto_sync_get", { p_secret: secret });
  if (c.month !== month) { c.month = month; c.used = 0; }
  const day = now.toISOString().slice(0, 10);
  if (c.day !== day) { c.day = day; c.usedToday = 0; }
  c.usedToday ??= 0;
  // Spread the monthly budget evenly so listings keep updating all month.
  const daysInMonth = new Date(Date.UTC(thisYearOf(now), now.getUTCMonth() + 1, 0)).getUTCDate();
  const dailyCap = Math.max(1, Math.ceil(monthlyBudget / daysInMonth));
  c.year ??= thisYear;
  c.page ??= 1;
  c.used ??= 0;

  const allowed = Math.min(perRun, monthlyBudget - c.used, dailyCap - c.usedToday);
  if (allowed <= 0) {
    const reason = c.used >= monthlyBudget ? `monthly budget of ${monthlyBudget} requests used` : `daily share of ${dailyCap} requests used`;
    return { ran: false, reason, requests: 0, listings: 0, cursor: c };
  }

  let requests = 0;
  let dropped = 0;
  const batch: Listing[] = [];
  try {
    while (requests < allowed) {
      if (requests > 0) await sleep(delayMs);
      const res = await searchVehicles({ vertical: "cars", yearMin: c.year, yearMax: c.year, page: c.page });
      requests++;
      for (const ad of res.ads) {
        const l = normalizeYad2Ad(ad, c.year);
        if (l) batch.push(l); else dropped++;
      }
      const lastPage = !res.ads.length || (res.totalPages > 0 && c.page >= res.totalPages);
      if (lastPage) {
        c.page = 1;
        c.year = c.year - 1;
        if (c.year < thisYear - OLDEST_YEAR_BACK) { c.year = thisYear; c.sweeps = (c.sweeps ?? 0) + 1; }
      } else {
        c.page++;
      }
    }
    c.lastError = undefined;
  } catch (e) {
    c.lastError = e instanceof Yad2ApiError ? `API ${e.status}` : e instanceof Error ? e.message.slice(0, 200) : String(e);
    if (e instanceof Yad2ApiError && e.status === 429) c.used = monthlyBudget; // quota exhausted: stop for the month
  }

  // Dedupe within the batch, then store in chunks.
  const unique = [...new Map(batch.map((l) => [l.id, l])).values()];
  for (let i = 0; i < unique.length; i += 400) {
    await rpc<number>("automoto_ingest", { p_secret: secret, p_rows: unique.slice(i, i + 400) });
  }
  c.dropped = dropped;
  c.used += requests;
  c.usedToday += requests;
  c.lastRun = now.toISOString();
  await rpc("automoto_sync_put", { p_secret: secret, p_state: c });
  return { ran: true, requests, listings: unique.length, cursor: c };
}
