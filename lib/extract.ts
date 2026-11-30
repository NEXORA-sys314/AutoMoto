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
  city: z.string().describe("City in English, empty if not stated"),
  seller_type: z.enum(["private", "dealer", "unknown"]),
  summary: z.string().describe("One-line English summary of condition and notable details"),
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
