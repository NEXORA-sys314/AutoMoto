import type { Listing, Region, SourceId } from "../types";
import { CATALOG } from "./catalog";

/**
 * Deterministic demo listings so the app is useful before any real source is
 * connected. Clearly marked as demo data in the UI.
 */
const CITIES: { city: string; region: Region }[] = [
  { city: "Tel Aviv", region: "center" }, { city: "Ramat Gan", region: "center" },
  { city: "Petah Tikva", region: "center" }, { city: "Netanya", region: "sharon" },
  { city: "Kfar Saba", region: "sharon" }, { city: "Jerusalem", region: "jerusalem" },
  { city: "Haifa", region: "haifa" }, { city: "Karmiel", region: "north" },
  { city: "Beer Sheva", region: "south" }, { city: "Rishon LeZion", region: "shfela" },
  { city: "Rehovot", region: "shfela" }, { city: "Ashdod", region: "south" },
];

const SOURCES: SourceId[] = ["yad2", "yad2", "facebook", "whatsapp"];

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export function generateSeedListings(count = 60, seed = 42, now = new Date("2026-11-30T10:00:00Z")): Listing[] {
  const r = rng(seed);
  const out: Listing[] = [];
  for (let i = 0; i < count; i++) {
    const m = CATALOG[Math.floor(r() * CATALOG.length)];
    const age = 1 + Math.floor(r() * 9); // 1-9 years old
    const year = now.getUTCFullYear() - age;
    const km = Math.round((age * (11000 + r() * 12000)) / 1000) * 1000;
    const hand = Math.min(4, 1 + Math.floor(r() * age * 0.5));
    // ~13%/yr depreciation, km and hand penalties, plus noise so some are deals.
    const base = m.newPrice * Math.pow(0.87, age);
    const kmAdj = 1 - Math.max(0, (km - age * 15000) / 15000) * 0.03;
    const handAdj = 1 - (hand - 1) * 0.04;
    const noise = 0.82 + r() * 0.32;
    const price = Math.round((base * kmAdj * handAdj * noise) / 500) * 500;
    const loc = CITIES[Math.floor(r() * CITIES.length)];
    const source = SOURCES[Math.floor(r() * SOURCES.length)];
    const daysAgo = Math.floor(r() * 21);
    const posted = new Date(now.getTime() - daysAgo * 86400000);
    const gearbox = m.fuel === "petrol" && m.bodyType === "hatchback" && r() < 0.15 ? "manual" : "automatic";
    const sellerType = r() < 0.3 ? "dealer" : "private";
    const title = `${m.make} ${m.model} ${year}`;
    const rawText =
      source === "whatsapp"
        ? `למכירה ${m.aliases?.[0] ?? `${m.make} ${m.model}`} ${year}, יד ${hand}, ${km.toLocaleString("en-US")} ק"מ, ${loc.city}. מחיר ${price.toLocaleString("en-US")} ש"ח`
        : undefined;
    out.push({
      id: `demo-${i + 1}`,
      source,
      sourceUrl: undefined,
      title,
      make: m.make,
      model: m.model,
      year,
      price,
      km,
      hand,
      fuel: m.fuel,
      gearbox,
      bodyType: m.bodyType,
      engineCc: m.engineCc,
      city: loc.city,
      region: loc.region,
      sellerType,
      description: `${title}, hand ${hand}, ${km.toLocaleString("en-US")} km. ${sellerType === "dealer" ? "Dealer listing, warranty available." : "Private seller, maintained at authorized dealer."}`,
      postedAt: posted.toISOString(),
      rawText,
    });
  }
  return out;
}
