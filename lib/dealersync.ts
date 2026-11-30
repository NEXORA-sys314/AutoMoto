import { rpc, syncEnabled } from "./sync";
import { fetchListingPage, listingPageUrls, normalizeFreesbeCar } from "./freesbe";
import type { Listing } from "./types";

/**
 * Freesbe sweep: walks its per-make / per-model listing pages (from the
 * sitemap) a few at a time, gently (one page every few seconds).
 */
interface Cursor { pages?: string[]; index?: number; sweeps?: number; sitemapAt?: string; lastRun?: string; lastError?: string; dropped?: number }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const dealerConfig = () => ({
  perRun: Math.min(10, Number(process.env.DEALER_PAGES_PER_RUN) || 4),
  delayMs: Number(process.env.DEALER_DELAY_MS) || 3000,
  enabled: process.env.DEALER_SYNC !== "off",
});

export async function runFreesbeSync(secret: string) {
  const { perRun, delayMs, enabled } = dealerConfig();
  if (!enabled) return { ran: false, reason: "dealer sync turned off", pages: 0, listings: 0 };
  if (!syncEnabled()) return { ran: false, reason: "Supabase not configured", pages: 0, listings: 0 };

  const c = await rpc<Cursor>("automoto_sync_get_key", { p_secret: secret, p_key: "cursor:freesbe" });
  const now = new Date();
  // Refresh the page list from the sitemap once a day or when a sweep ends.
  const stale = !c.sitemapAt || now.getTime() - Date.parse(c.sitemapAt) > 86400000;
  if (!c.pages?.length || stale || (c.index ?? 0) >= c.pages.length) {
    c.pages = await listingPageUrls();
    c.sitemapAt = now.toISOString();
    if ((c.index ?? 0) >= c.pages.length) { c.index = 0; c.sweeps = (c.sweeps ?? 0) + 1; }
  }
  c.index ??= 0;

  const batch: Listing[] = [];
  let pages = 0, dropped = 0;
  try {
    while (pages < perRun && c.index < c.pages.length) {
      if (pages > 0) await sleep(delayMs);
      const page = await fetchListingPage(c.pages[c.index]);
      pages++;
      c.index++;
      for (const car of page.cars) {
        const l = normalizeFreesbeCar(car, page.links);
        if (l) batch.push(l); else dropped++;
      }
    }
    c.lastError = undefined;
  } catch (e) {
    c.lastError = e instanceof Error ? e.message.slice(0, 200) : String(e);
    c.index = (c.index ?? 0) + 1; // skip a failing page rather than retrying it forever
  }

  const unique = [...new Map(batch.map((l) => [l.id, l])).values()];
  for (let i = 0; i < unique.length; i += 400) await rpc<number>("automoto_ingest", { p_secret: secret, p_rows: unique.slice(i, i + 400) });
  c.dropped = dropped;
  c.lastRun = now.toISOString();
  await rpc("automoto_sync_put_key", { p_secret: secret, p_key: "cursor:freesbe", p_state: c });
  return { ran: true, pages, listings: unique.length, index: c.index, of: c.pages.length, lastError: c.lastError };
}
