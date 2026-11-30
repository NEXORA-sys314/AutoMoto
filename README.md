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

## Before production

- Replace the JSON store with Postgres or Supabase. Vercel's filesystem is read-only, so pasted listings and alerts currently live in memory only.
- Add an email provider (for example, Resend) so deal alerts are actually sent.
- Add authentication, and verify the WhatsApp webhook signature.
