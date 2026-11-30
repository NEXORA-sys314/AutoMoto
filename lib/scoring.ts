import type { DealRating, Listing, MarketEstimate, Preferences, ScoredListing } from "./types";
import { estimateMarket } from "./market";
import { findCatalogModel } from "./data/catalog";

const fmt = (n: number) => `₪${Math.round(n).toLocaleString("en-US")}`;

export function dealRatingFor(price: number, m: MarketEstimate): { score: number; rating: DealRating } {
  const ratio = price / m.estimate; // <1 means cheaper than market
  // 0.80 -> 100, 1.00 -> 60, 1.20 -> 20
  const score = Math.max(0, Math.min(100, Math.round(60 + (1 - ratio) * 200)));
  const rating: DealRating = ratio <= 0.88 ? "great" : ratio <= 0.96 ? "good" : ratio <= 1.06 ? "fair" : "high";
  return { score, rating };
}

/** Hard filters: a listing that fails any of these is excluded. */
export function passesHardFilters(l: Listing, p: Preferences): boolean {
  const lc = (s: string) => s.toLowerCase();
  if (p.maxPrice && l.price > p.maxPrice * 1.05) return false; // allow 5% for negotiation
  if (p.minPrice && l.price < p.minPrice) return false;
  if (p.makes?.length && !p.makes.map(lc).includes(lc(l.make))) return false;
  if (p.models?.length && !p.models.map(lc).includes(lc(l.model))) return false;
  if (p.minYear && l.year < p.minYear) return false;
  if (p.maxKm && l.km > p.maxKm * 1.1) return false;
  if (p.maxHand && (l.hand ?? 1) > p.maxHand) return false;
  if (p.fuel?.length && (!l.fuel || !p.fuel.includes(l.fuel))) return false;
  if (p.gearbox && l.gearbox && l.gearbox !== p.gearbox) return false;
  if (p.bodyTypes?.length && (!l.bodyType || !p.bodyTypes.includes(l.bodyType))) return false;
  if (p.regions?.length && l.region && !p.regions.includes(l.region)) return false;
  if (p.sources?.length && !p.sources.includes(l.source)) return false;
  if (p.sellerType && l.sellerType && l.sellerType !== p.sellerType) return false;
  return true;
}

export function scoreListing(l: Listing, p: Preferences, pool: Listing[], now = new Date()): ScoredListing {
  const market = estimateMarket(l, pool, now);
  const { score: dealScore, rating } = dealRatingFor(l.price, market);
  const reasons: string[] = [];
  const warnings: string[] = [];
  let match = 70;

  const diff = market.estimate - l.price;
  if (rating === "great" || rating === "good") reasons.push(`${fmt(Math.abs(diff))} below estimated market (${fmt(market.estimate)})`);
  if (rating === "high") warnings.push(`${fmt(Math.abs(diff))} above estimated market (${fmt(market.estimate)}) - room to negotiate`);

  if (p.maxPrice) {
    if (l.price <= p.maxPrice) {
      match += 5;
      if (l.price <= p.maxPrice * 0.85) reasons.push(`Leaves ${fmt(p.maxPrice - l.price)} of your budget`);
    } else warnings.push(`Slightly over budget by ${fmt(l.price - p.maxPrice)}`);
  }
  const age = now.getFullYear() - l.year;
  const kmPerYear = l.km / Math.max(1, age);
  if (kmPerYear < 12000) { match += 6; reasons.push(`Low mileage (${Math.round(kmPerYear / 1000)}k km/year)`); }
  else if (kmPerYear > 22000) { match -= 8; warnings.push(`High mileage (${Math.round(kmPerYear / 1000)}k km/year)`); }

  const hand = l.hand ?? 1;
  if (hand === 1) { match += 5; reasons.push("First owner (yad 1)"); }
  else if (hand >= 3) { match -= 6; warnings.push(`Hand ${hand} - ask for full service history`); }

  if (p.minYear && l.year >= p.minYear + 2) match += 4;
  if (p.maxKm && l.km <= p.maxKm * 0.7) match += 4;

  const cat = findCatalogModel(l.make, l.model);
  const pri = (p.priorities ?? []).map((s) => s.toLowerCase());
  const wants = (...keys: string[]) => pri.some((x) => keys.some((k) => x.includes(k)));
  if (wants("reliab", "אמינ") && cat) {
    match += Math.round((cat.reliability - 0.8) * 60);
    if (cat.reliability >= 0.9) reasons.push(`${l.make} ${l.model} has a strong reliability record`);
  }
  if (wants("family", "space", "kids", "משפח")) {
    if (["suv", "minivan", "wagon", "crossover"].includes(l.bodyType ?? "")) { match += 8; reasons.push("Family-friendly body type"); }
    else if (l.bodyType === "hatchback") match -= 6;
  }
  if (wants("cheap to run", "economy", "fuel", "חסכונ", "running cost")) {
    if (l.fuel === "hybrid" || l.fuel === "electric" || l.fuel === "plugin_hybrid") { match += 8; reasons.push(`Low running costs (${l.fuel?.replace("_", " ")})`); }
  }
  if (wants("city", "parking", "small", "עיר")) {
    if (l.bodyType === "hatchback") { match += 8; reasons.push("Compact - easy city parking"); }
  }
  if (l.sellerType === "dealer") reasons.push("Dealer - check warranty terms");

  const daysOld = (now.getTime() - new Date(l.postedAt).getTime()) / 86400000;
  if (daysOld <= 2) reasons.push("Fresh listing");

  const matchScore = Math.max(0, Math.min(100, match));
  const total = Math.round(matchScore * 0.55 + dealScore * 0.45);
  return { listing: l, matchScore, dealScore, dealRating: rating, market, total, reasons, warnings };
}

export function rankListings(pool: Listing[], p: Preferences, limit = 20, now = new Date()): ScoredListing[] {
  return pool
    .filter((l) => passesHardFilters(l, p))
    .map((l) => scoreListing(l, p, pool, now))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}
