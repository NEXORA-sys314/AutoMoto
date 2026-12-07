import { NextResponse } from "next/server";
import { z } from "zod";
import { approvedDealer } from "@/lib/dealer";
import { getPool } from "@/lib/pool";
import { valueCar } from "@/lib/valuation";
import { liquidityFor } from "@/lib/flip";
import { cachedHistory } from "@/lib/dealCache";
import { statsFor } from "@/lib/marketHistory";
import { similarIndex, type SellInput } from "@/lib/sellability";
import { commonsPage, isShowcaseId, showcaseListings, showcasePhotos } from "@/lib/showcase";

export const dynamic = "force-dynamic";

const Car = z.object({
  make: z.string().min(1).max(40),
  model: z.string().min(1).max(60),
  year: z.number().int().min(1985).max(new Date().getFullYear() + 1),
  km: z.number().min(0).max(1_500_000).optional(),
  hand: z.number().int().min(1).max(15).optional(),
  gearbox: z.enum(["automatic", "manual"]).optional(),
  fuel: z.enum(["petrol", "diesel", "hybrid", "plugin_hybrid", "electric"]).optional(),
  ownership: z.enum(["private", "leasing", "company", "rental"]).optional(),
  accidents: z.enum(["none", "minor", "major"]).optional(),
});
const Input = z.union([z.object({ id: z.string().min(1).max(80) }), z.object({ car: Car })]);

/**
 * Approved dealers only. Market value and sale speed for a car: either a listing on the site (id)
 * or a car the dealer describes. The deal math itself runs in the browser so costs update live.
 */
export async function POST(req: Request) {
  const dealer = await approvedDealer(req);
  if (!dealer) return NextResponse.json({ error: "הכלי זמין לסוחרים מאושרים בלבד" }, { status: 403 });
  const parsed = Input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "חסרים פרטים: יצרן, דגם ושנה" }, { status: 400 });
  const pool = await getPool({ includeDemo: false });

  let listing = null, car;
  if ("id" in parsed.data) {
    const id = parsed.data.id;
    listing = (isShowcaseId(id) ? (dealer.is_demo ? showcaseListings(pool) : []) : pool).find((l) => l.id === id) ?? null;
    if (!listing) return NextResponse.json({ error: "המודעה כבר לא באוויר" }, { status: 404 });
    car = { make: listing.make, model: listing.model, year: listing.year, km: listing.km || undefined, hand: listing.hand, gearbox: listing.gearbox, fuel: listing.fuel };
  } else car = parsed.data.car;

  const others = listing ? pool.filter((l) => l.id !== listing!.id) : pool;
  const v = valueCar(car, others);
  if (!v) return NextResponse.json({ error: "אין מספיק רכבים דומים בשוק כדי להעריך את הדגם הזה." }, { status: 404 });
  // Sellability against similar cars, at the asking price (or the recommended price for a described car).
  const hist = await cachedHistory().catch(() => null);
  const sim = similarIndex(pool)({ ...car, id: listing?.id });
  const sellIn: SellInput = {
    price: listing?.price ?? v.recommended, estimate: v.estimate, supply: sim.supply, medianDaysListed: sim.medianDaysListed,
    history: hist ? statsFor(new Map(hist.stats), car) : null, historyDays: hist?.historyDays,
  };
  return NextResponse.json({
    sellIn,
    listing: listing && {
      id: listing.id, title: listing.title, make: listing.make, model: listing.model, year: listing.year, km: listing.km, hand: listing.hand,
      price: listing.price, city: listing.city, imageUrl: listing.imageUrl ?? listing.images?.[0], sourceUrl: listing.sourceUrl, testValidUntil: listing.testValidUntil,
      // Demo sample: no public car page; the photo is credited to Wikimedia Commons.
      sample: isShowcaseId(listing.id) || undefined, photoCredit: isShowcaseId(listing.id) && showcasePhotos(listing.id)[0] ? commonsPage(showcasePhotos(listing.id)[0]) : undefined,
    },
    car,
    value: { estimate: v.estimate, low: v.low, high: v.high, floor: v.floor, recommended: v.recommended, comparables: v.comparables, basis: v.basis, newPrice: v.newPrice, newPriceYear: v.newPriceYear, adjustments: v.adjustments },
    points: v.points.slice(0, 150),
    liquidity: liquidityFor(car, pool, new Date(), listing?.id),
  });
}
