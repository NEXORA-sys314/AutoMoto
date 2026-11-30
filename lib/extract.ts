import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { getClaude, MODEL } from "./claude";
import type { Listing, SourceId } from "./types";
import { CATALOG, MAKE_ALIASES } from "./data/catalog";

/**
 * Turn a free-text post (WhatsApp group message, Facebook Marketplace post,
 * pasted Yad2 ad) into a normalized Listing. Uses Claude when available,
 * otherwise a best-effort regex parser.
 */
const ExtractedSchema = z.object({
  is_car_for_sale: z.boolean().describe("False if the text is not a car-for-sale listing"),
  make: z.string().describe("Manufacturer in English, e.g. Toyota"),
  model: z.string().describe("Model in English, e.g. Corolla"),
  year: z.number().int(),
  price_ils: z.number().describe("Asking price in ILS; 0 if not stated"),
  km: z.number().describe("Odometer in km; 0 if not stated"),
  hand: z.number().int().describe("Owner count ('yad'); 0 if not stated"),
  fuel: z.enum(["petrol", "diesel", "hybrid", "plugin_hybrid", "electric", "unknown"]),
  gearbox: z.enum(["automatic", "manual", "unknown"]),
  city: z.string().describe("City name in Hebrew, empty if not stated"),
  seller_type: z.enum(["private", "dealer", "unknown"]),
  summary: z.string().describe("One-line Hebrew summary of condition and notable details"),
});

export async function extractListing(text: string, source: SourceId, sourceUrl?: string): Promise<Listing | null> {
  const claude = getClaude();
  if (!claude) return regexExtract(text, source, sourceUrl);

  const response = await claude.messages.parse({
    model: MODEL,
    max_tokens: 4000,
    output_config: { effort: "low", format: zodOutputFormat(ExtractedSchema) },
    system:
      "You extract structured data from Israeli used-car listings written in Hebrew, English, Arabic or Russian. " +
      "Normalize make/model to their English names. Convert prices like '85 אלף' to 85000. Never invent values: use 0 / unknown / empty when absent.",
    messages: [{ role: "user", content: `<listing source="${source}">\n${text}\n</listing>` }],
  });
  const e = response.parsed_output;
  if (!e || !e.is_car_for_sale || !e.year || !e.make) return null;
  return {
    id: `${source}-${hash(text)}`,
    source,
    sourceUrl,
    title: `${e.make} ${e.model} ${e.year}`,
    make: e.make,
    model: e.model,
    year: e.year,
    price: e.price_ils,
    km: e.km,
    hand: e.hand || undefined,
    fuel: e.fuel === "unknown" ? undefined : e.fuel,
    gearbox: e.gearbox === "unknown" ? undefined : e.gearbox,
    bodyType: CATALOG.find((c) => c.make === e.make && c.model === e.model)?.bodyType,
    city: e.city || undefined,
    sellerType: e.seller_type === "unknown" ? undefined : e.seller_type,
    description: e.summary,
    postedAt: new Date().toISOString(),
    rawText: text,
  };
}

export function regexExtract(text: string, source: SourceId, sourceUrl?: string): Listing | null {
  const t = text.toLowerCase();
  let make: string | undefined, model: string | undefined;
  for (const c of CATALOG) {
    const names = [c.model.toLowerCase(), ...(c.aliases ?? []).map((a) => a.toLowerCase())];
    if (names.some((n) => n.length > 1 && t.includes(n))) { make = c.make; model = c.model; break; }
  }
  if (!make) for (const [alias, mk] of Object.entries(MAKE_ALIASES)) if (t.includes(alias)) make = mk;
  const year = t.match(/\b(20[0-2]\d|19[89]\d)\b/);
  if (!make || !year) return null;
  const price = t.match(/(?:מחיר|price|₪|ש"ח|nis)[^\d]{0,8}(\d[\d,]{3,})|(\d[\d,]{3,})\s*(?:₪|ש"ח|nis|shekel)/);
  const priceK = t.match(/(\d{2,3})\s*(?:אלף|k\b)/);
  const km = t.match(/(\d[\d,]{2,})\s*(?:ק"מ|קמ|km)/);
  const hand = t.match(/(?:יד|hand)\s*(\d)/);
  const priceVal = price ? parseInt((price[1] ?? price[2]).replace(/,/g, ""), 10) : priceK ? parseInt(priceK[1], 10) * 1000 : 0;
  const cat = CATALOG.find((c) => c.make === make && c.model === model);
  return {
    id: `${source}-${hash(text)}`,
    source,
    sourceUrl,
    title: `${make} ${model ?? ""} ${year[1]}`.replace(/\s+/g, " "),
    make,
    model: model ?? "Unknown",
    year: parseInt(year[1], 10),
    price: priceVal,
    km: km ? parseInt(km[1].replace(/,/g, ""), 10) : 0,
    hand: hand ? parseInt(hand[1], 10) : undefined,
    fuel: cat?.fuel,
    bodyType: cat?.bodyType,
    description: text.slice(0, 200),
    postedAt: new Date().toISOString(),
    rawText: text,
  };
}

function hash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/* ---------- Many listings from one page (personal import) ---------- */

const PageSchema = z.object({
  listings: z.array(ExtractedSchema.omit({ is_car_for_sale: true })).describe("Every car-for-sale ad found in the page text, in page order"),
});

/**
 * Extract all car ads from the visible text of a listings page (e.g. a Yad2
 * results page the user is browsing). Returns at most 60 listings.
 */
export async function extractPage(text: string, sourceUrl: string | undefined, source: SourceId): Promise<Listing[]> {
  const claude = getClaude();
  const now = new Date().toISOString();
  if (!claude) {
    // Fallback: treat each blank-line-separated block as a candidate ad.
    return text.split(/\n\s*\n/).map((block) => regexExtract(block, source, sourceUrl)).filter((l): l is Listing => !!l && l.price > 0).slice(0, 60)
      .map((l) => ({ ...l, id: `mine-${l.id}` }));
  }
  const response = await claude.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "low", format: zodOutputFormat(PageSchema) },
    system:
      "You extract structured data from the visible text of a web page with Israeli used-car ads: a classifieds or dealer site, Facebook Marketplace, or a WhatsApp/Telegram group chat (Hebrew, sometimes English, Arabic or Russian). The text was copied by the user from their own browser and contains navigation, ads, chat chatter and other noise: ignore anything that is not a specific car offered for sale (questions, replies, wanted-to-buy posts). In group chats each sale message is one ad; if the same car is posted twice, return it once. " +
      "One object per car ad. Normalize make/model to English names (e.g. טויוטה קורולה -> Toyota, Corolla). Convert prices like '85,000 ₪' to 85000. Never invent values: use 0 / unknown / empty when absent. Skip ads without a make and year.",
    messages: [{ role: "user", content: `<page url="${sourceUrl ?? ""}">\n${text}\n</page>` }],
  });
  const rows = response.parsed_output?.listings ?? [];
  return rows.filter((e) => e.make && e.year > 1980).slice(0, 60).map((e, i) => ({
    id: `mine-${hash(`${sourceUrl}|${e.make}|${e.model}|${e.year}|${e.price_ils}|${e.km}|${i}`)}`,
    source,
    sourceUrl,
    title: `${e.make} ${e.model} ${e.year}`,
    make: e.make,
    model: e.model,
    year: e.year,
    price: e.price_ils,
    km: e.km,
    hand: e.hand || undefined,
    fuel: e.fuel === "unknown" ? undefined : e.fuel,
    gearbox: e.gearbox === "unknown" ? undefined : e.gearbox,
    bodyType: CATALOG.find((c) => c.make === e.make && c.model === e.model)?.bodyType,
    city: e.city || undefined,
    sellerType: e.seller_type === "unknown" ? undefined : e.seller_type,
    description: e.summary,
    postedAt: now,
  }));
}
