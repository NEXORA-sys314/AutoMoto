import { rpc, syncEnabled } from "./sync";
import { fetchListingPage, listingPageUrls, normalizeFreesbeCar } from "./freesbe";
import { carwizPageUrls, fetchCarwizPage, normalizeCarwizPost } from "./carwiz";
import type { Listing } from "./types";

/**
 * Dealer-site sweeps. Each dealer walks its public listing pages (from its
 * sitemap) a few at a time, gently (one page every few seconds), with its own
 * cursor. Further result pages a search reveals are queued right after it.
 */
interface PageResult { listings: Listing[]; dropped: number; morePages?: string[] }
interface Dealer { key: string; pageUrls: () => Promise<string[]>; fetch: (url: string) => Promise<PageResult> }

export const DEALERS: Record<string, Dealer> = {
  freesbe: {
    key: "freesbe",
    pageUrls: listingPageUrls,
    async fetch(url) {
      const page = await fetchListingPage(url);
      const listings: Listing[] = []; let dropped = 0;
      for (const car of page.cars) { const l = normalizeFreesbeCar(car, page.links); if (l) listings.push(l); else dropped++; }
      return { listings, dropped };
    },
  },
  carwiz: {
    key: "carwiz",
    pageUrls: carwizPageUrls,
    async fetch(url) {
      const page = await fetchCarwizPage(url);
      const listings: Listing[] = []; let dropped = 0;
      for (const p of page.posts) { const l = normalizeCarwizPost(p); if (l) listings.push(l); else dropped++; }
      return { listings, dropped, morePages: page.morePages };
    },
  },
};

interface Cursor { pages?: string[]; index?: number; sweeps?: number; sitemapAt?: string; lastRun?: string; lastError?: string; dropped?: number }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const dealerConfig = () => ({
  perRun: Math.min(10, Number(process.env.DEALER_PAGES_PER_RUN) || 5),
  delayMs: Number(process.env.DEALER_DELAY_MS) || 3000,
  enabled: process.env.DEALER_SYNC !== "off",
});

export async function runDealerSync(secret: string, dealerKey = "freesbe") {
  const dealer = DEALERS[dealerKey];
  if (!dealer) return { ran: false, reason: `unknown dealer ${dealerKey}`, pages: 0, listings: 0 };
  const { perRun, delayMs, enabled } = dealerConfig();
  if (!enabled) return { ran: false, reason: "dealer sync turned off", pages: 0, listings: 0 };
  if (!syncEnabled()) return { ran: false, reason: "Supabase not configured", pages: 0, listings: 0 };

  const key = `cursor:${dealer.key}`;
  const c = await rpc<Cursor>("automoto_sync_get_key", { p_secret: secret, p_key: key });
  const now = new Date();
  // A new sweep starts from a fresh sitemap; mid-sweep the queued list is kept.
  if (!c.pages?.length || (c.index ?? 0) >= c.pages.length) {
    if (c.pages?.length) c.sweeps = (c.sweeps ?? 0) + 1;
    c.pages = await dealer.pageUrls();
    c.sitemapAt = now.toISOString();
    c.index = 0;
  }
  c.index ??= 0;

  const batch: Listing[] = [];
  let pages = 0, dropped = 0;
  try {
    while (pages < perRun && c.index < c.pages.length) {
      if (pages > 0) await sleep(delayMs);
      const url = c.pages[c.index];
      const res = await dealer.fetch(url);
      pages++;
      c.index++;
      batch.push(...res.listings);
      dropped += res.dropped;
      if (res.morePages?.length) c.pages.splice(c.index, 0, ...res.morePages.filter((u) => !c.pages!.includes(u)));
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
  await rpc("automoto_sync_put_key", { p_secret: secret, p_key: key, p_state: c });
  return { ran: true, dealer: dealer.key, pages, listings: unique.length, index: c.index, of: c.pages.length, lastError: c.lastError };
}

/** Kept for the existing schedule and tests. */
export const runFreesbeSync = (secret: string) => runDealerSync(secret, "freesbe");
