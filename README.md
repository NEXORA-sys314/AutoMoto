# AutoMoto

A Hebrew (RTL) car-deal discovery platform. It collects listings from Yad2, Facebook Marketplace and WhatsApp groups, compares each asking price with an estimated market value, and offers an AI assistant that helps buyers find the right car.

## Run locally

```bash
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY for the AI chat (optional)
npm run dev                  # http://localhost:3000
npm test
```

Without `ANTHROPIC_API_KEY` the app still works: chat and listing extraction fall back to rule-based parsing.

## How it's built

| Area | Where |
|---|---|
| Pages: home, search, car details, sell | `app/` |
| UI components | `components/` |
| Market value estimate (comparables, falling back to a depreciation curve) | `lib/market.ts` |
| Match and deal scoring, ranking | `lib/scoring.ts` |
| Claude chat agent with tools (search, details, compare) | `lib/agent.ts` |
| Free-text listing extraction (Hebrew and English) | `lib/extract.ts` |
| Source adapters | `lib/sources/` |
| Storage (JSON file, swap for a database) | `lib/store.ts` |

## Data sources

- **Yad2**: no public API, and its terms forbid scraping. The adapter reads a licensed JSON feed from `YAD2_FEED_URL`.
- **Facebook Marketplace**: no API. Users paste a post on `/sell`.
- **WhatsApp**: the Cloud API can't read groups, so users forward posts to the bot number. The webhook is `/api/ingest/whatsapp` (`WHATSAPP_VERIFY_TOKEN`).

Until real sources are connected, the app shows about 90 generated demo listings with stock photos, marked "תמונה להמחשה" ("illustrative photo").

## Yad2 listings (automatic)

Listings come from the Happy Endpoint Yad2 API on RapidAPI. Every 5 minutes, Supabase `pg_cron` calls `/api/sync/yad2` (authorized with `YAD2_SYNC_SECRET`). Each run fetches a few result pages, one production year at a time, and stays within `YAD2_MONTHLY_REQUESTS`. Listings are upserted into `automoto_listings` with a price history, and only listings seen in the last 3 days are public. Seller personal data is never stored: buyers contact sellers through the original Yad2 ad. Once 50 or more real listings exist, demo data is hidden.

## Facebook Marketplace listings (automatic)

Listings come from SocialAPIs (`SOCIALAPIS_TOKEN`). Every 10 minutes, Supabase `pg_cron` calls `/api/sync/facebook`. Each run pages through vehicle listings, newest first, within 35 km of 7 Israeli cities, and stays within `FB_MONTHLY_REQUESTS`. Listings go into the same `automoto_listings` table (ids `fb-…`). Seller information is never stored.

## Dealer sites (automatic)

**Freesbe** (freesbe.com) is a dealer chain selling its own used cars. Every 10 minutes, `/api/sync/dealers` reads 4 of its public per-make and per-model listing pages, one every 3 seconds, as `AutoMotoBot`. The pages come from the sitemap, and the cars are embedded in each page. Its internal API is disallowed in its robots.txt and is never called. Listings get ids `fz-…` and link to the car's page on freesbe.com.

**Carwiz** (carwiz.co.il) lists cars from agencies and dealer lots. `/api/sync/dealers?dealer=carwiz` goes through its make and model search pages, taken from the robots-allowed sitemap and followed by each search's further pages, at the same gentle pace. Listings get ids `cw-…` and link to Carwiz.

Set `DEALER_SYNC=off` to stop all dealer syncs.

## Cross-device sync

Imported listings sync across a user's devices through Supabase (project `automoto`, migration `personal_collections`). There are no accounts: the first import creates a random 24-character sync code, and other devices join by scanning a QR code or opening a link on `/import`. The database stores only a SHA-256 hash of the code. API roles can't read the table directly; all access goes through the `automoto_get` and `automoto_put` functions. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (used on the server only).

## Before production

- Move the shared listings and deal alerts to Supabase too. Vercel's filesystem is read-only, so listings pasted on `/sell` and alert sign-ups currently live in memory only.
- Add an email provider (for example, Resend) so deal alerts are actually sent.
- Add authentication, and verify the WhatsApp webhook signature.
