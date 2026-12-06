import type { Listing, Region } from "./types";
import { estimateMarket } from "./market";
import raw from "./data/showcase.json";

/**
 * Sample listings for the demo dealer account only, so a customer demo shows a full deal feed.
 * They are never added to the pool: market values, landing pages, the sitemap and real dealers
 * never see them. Each one is priced on request from the real market value of its model and year
 * (a stored fraction of it), so it stays a believable deal as the market moves.
 * Photos are Wikimedia Commons pictures of the same model and generation (see `photos` for credit).
 */
interface ShowcaseCar {
  id: string; make: string; model: string; year: number; km: number; hand: number; fuel?: string; gearbox?: string;
  city: string; region: string; sellerType: string; ageH: number; ratio: number; drop: number; images: string[]; photos: string[];
}

const CARS = raw as ShowcaseCar[];
export const isShowcaseId = (id: string) => id.startsWith("show-");
/** Wikimedia Commons page of a photo, for attribution. */
export const commonsPage = (file: string) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, "_"))}`;

const cache = new WeakMap<Listing[], Listing[]>();

/** The demo listings priced against the given (real) pool. */
export function showcaseListings(pool: Listing[], now = new Date()): Listing[] {
  const hit = cache.get(pool);
  if (hit) return hit;
  const out: Listing[] = [];
  for (const c of CARS) {
    const postedAt = new Date(now.getTime() - c.ageH * 3600e3).toISOString();
    const l: Listing = {
      id: c.id, source: "demo", title: `${c.make} ${c.model} ${c.year}`, make: c.make, model: c.model, year: c.year, price: 0, km: c.km,
      hand: c.hand, fuel: c.fuel as Listing["fuel"], gearbox: c.gearbox as Listing["gearbox"], city: c.city, region: c.region as Region,
      sellerType: c.sellerType as Listing["sellerType"], postedAt, firstSeen: postedAt, imageUrl: c.images[0], images: c.images,
    };
    const m = estimateMarket(l, pool, now);
    if (m.method !== "comparables") continue;
    l.price = Math.round((m.estimate * c.ratio) / 500) * 500;
    // Priced just under the believable floor only by drift or rounding: lift it to the floor, so only the few
    // deliberately cheap samples carry the "check before buying" flag.
    if (m.floor && l.price < m.floor && c.ratio > m.floor / m.estimate - 0.03) l.price = Math.ceil(m.floor / 500) * 500;
    if (c.drop) l.previousPrice = l.price + c.drop;
    out.push(l);
  }
  cache.set(pool, out);
  return out;
}

/** Photo credits for a demo listing. */
export function showcasePhotos(id: string): string[] {
  return CARS.find((c) => c.id === id)?.photos ?? [];
}
