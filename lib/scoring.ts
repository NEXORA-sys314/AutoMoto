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
  if (p.maxKm && l.km > 0 && l.km > p.maxKm * 1.1) return false;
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
  if (rating === "great" || rating === "good") reasons.push(`${fmt(Math.abs(diff))} מתחת למחיר השוק המוערך (${fmt(market.estimate)})`);
  if (rating === "high") warnings.push(`${fmt(Math.abs(diff))} מעל מחיר השוק (${fmt(market.estimate)}) — יש מקום למשא ומתן`);

  if (p.maxPrice) {
    if (l.price <= p.maxPrice) {
      match += 5;
      if (l.price <= p.maxPrice * 0.85) reasons.push(`נשארים לך ${fmt(p.maxPrice - l.price)} מהתקציב`);
    } else warnings.push(`מעט מעל התקציב (${fmt(l.price - p.maxPrice)})`);
  }
  const age = now.getFullYear() - l.year;
  const kmPerYear = l.km / Math.max(1, age);
  if (l.km <= 0) { /* mileage not stated: no bonus or penalty */ }
  else if (kmPerYear < 12000) { match += 6; reasons.push(`קילומטראז' נמוך (${Math.round(kmPerYear / 1000)} אלף ק"מ בשנה)`); }
  else if (kmPerYear > 22000) { match -= 8; warnings.push(`קילומטראז' גבוה (${Math.round(kmPerYear / 1000)} אלף ק"מ בשנה)`); }

  // The site focuses on second-hand cars: first-hand cars rank lower unless
  // the buyer asked for first hand (maxHand 1).
  const hand = l.hand;
  const wantsFirstHand = p.maxHand === 1;
  if (hand === 1) {
    if (wantsFirstHand) { match += 5; reasons.push("יד ראשונה"); }
    else match -= 15;
  } else if (hand === 2) { match += 3; }
  else if (hand && hand >= 3) { match -= 6; warnings.push(`יד ${hand} — בקשו היסטוריית טיפולים מלאה`); }

  if (p.minYear && l.year >= p.minYear + 2) match += 4;
  if (p.maxKm && l.km > 0 && l.km <= p.maxKm * 0.7) match += 4;

  const cat = findCatalogModel(l.make, l.model);
  const pri = (p.priorities ?? []).map((s) => s.toLowerCase());
  const wants = (...keys: string[]) => pri.some((x) => keys.some((k) => x.includes(k)));
  if (wants("reliab", "אמינ") && cat) {
    match += Math.round((cat.reliability - 0.8) * 60);
    if (cat.reliability >= 0.9) reasons.push(`${l.make} ${l.model} — דגם עם רקורד אמינות גבוה`);
  }
  if (wants("family", "space", "kids", "משפח")) {
    if (["suv", "minivan", "wagon", "crossover"].includes(l.bodyType ?? "")) { match += 8; reasons.push("מרווח ומתאים למשפחה"); }
    else if (l.bodyType === "hatchback") match -= 6;
  }
  if (wants("cheap to run", "economy", "fuel", "חסכונ", "running cost")) {
    if (l.fuel === "hybrid" || l.fuel === "electric" || l.fuel === "plugin_hybrid") { match += 8; reasons.push("עלויות אחזקה נמוכות"); }
  }
  if (wants("city", "parking", "small", "עיר")) {
    if (l.bodyType === "hatchback") { match += 8; reasons.push("קומפקטי — קל לחנות בעיר"); }
  }
  if (l.sellerType === "dealer") reasons.push("סוחר — בדקו תנאי אחריות");

  const daysOld = (now.getTime() - new Date(l.postedAt).getTime()) / 86400000;
  if (daysOld <= 2) reasons.push("מודעה חדשה");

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
