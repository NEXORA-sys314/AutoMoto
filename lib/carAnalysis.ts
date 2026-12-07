import { getPool } from "./pool";
import { valueCar } from "./valuation";
import { cachedHistory } from "./dealCache";
import { statsFor } from "./marketHistory";
import { similarIndex, type SellInput } from "./sellability";
import { isShowcaseId, showcaseListings } from "./showcase";
import type { Listing } from "./types";

export interface CarInput {
  make: string; model: string; year: number; km?: number; hand?: number;
  gearbox?: "automatic" | "manual"; fuel?: "petrol" | "diesel" | "hybrid" | "plugin_hybrid" | "electric";
  ownership?: "private" | "leasing" | "company" | "rental"; accidents?: "none" | "minor" | "major";
}

/**
 * Market value and sellability for a listing on the site (id) or a car the dealer describes.
 * Shared by the calculator API and the assistant, so both give the same numbers.
 */
export async function analyzeCar(input: { id: string } | { car: CarInput }, isDemo: boolean) {
  const pool = await getPool({ includeDemo: false });
  let listing: Listing | null = null, car: CarInput;
  if ("id" in input) {
    const id = input.id;
    listing = (isShowcaseId(id) ? (isDemo ? showcaseListings(pool) : []) : pool).find((l) => l.id === id) ?? null;
    if (!listing) return { error: "המודעה כבר לא באוויר" } as const;
    car = { make: listing.make, model: listing.model, year: listing.year, km: listing.km || undefined, hand: listing.hand, gearbox: listing.gearbox, fuel: listing.fuel };
  } else car = input.car;

  const others = listing ? pool.filter((l) => l.id !== listing!.id) : pool;
  const v = valueCar(car, others);
  if (!v) return { error: "אין מספיק רכבים דומים בשוק כדי להעריך את הדגם הזה." } as const;
  // Sellability against similar cars, at the asking price (or the recommended price for a described car).
  const hist = await cachedHistory().catch(() => null);
  const sim = similarIndex(pool)({ ...car, id: listing?.id });
  const sellIn: SellInput = {
    price: listing?.price ?? v.recommended, estimate: v.estimate, supply: sim.supply, medianDaysListed: sim.medianDaysListed,
    history: hist ? statsFor(new Map(hist.stats), car) : null, historyDays: hist?.historyDays,
  };
  return { listing, car, v, sellIn, pool };
}
