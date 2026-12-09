import { NextResponse } from "next/server";
import { z } from "zod";
import { bearer, dealerFromToken } from "@/lib/dealer";
import { lookupPlate, normalizePlate, type RegistryCar } from "@/lib/registry";
import { rpc } from "@/lib/sync";
import { makeHe } from "@/lib/i18n";
import type { DealerCar } from "@/lib/dealerTypes";
import type { Listing } from "@/lib/types";

export const dynamic = "force-dynamic";

const Input = z.object({ carId: z.string().uuid(), action: z.enum(["publish", "unpublish"]) });
const PHOTO_PREFIX = `${process.env.SUPABASE_URL}/storage/v1/object/public/automoto-photos/sell/`;
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

/**
 * Step 5: publish a dealer's ready car on the site (or take it down).
 * The car is read with the dealer's own token (RLS), the plate is checked against the
 * Ministry of Transport registry, and the listing is written by a secret-gated database function.
 * Demo accounts get a simulated publish: nothing reaches the public site.
 */
export async function POST(req: Request) {
  const token = bearer(req);
  const dealer = await dealerFromToken(token);
  if (dealer?.status !== "approved") return bad("הכלי זמין לסוחרים מאושרים בלבד", 403);
  const parsed = Input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad("בקשה לא תקינה");
  const { carId, action } = parsed.data;

  const res = await fetch(`${process.env.SUPABASE_URL}/rest/v1/automoto_dealer_cars?id=eq.${carId}&select=*`, {
    headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY!, authorization: `Bearer ${token}` }, cache: "no-store",
  });
  const car = res.ok ? ((await res.json()) as DealerCar[])[0] : undefined;
  if (!car) return bad("הרכב לא נמצא", 404);
  if (dealer.is_demo) return NextResponse.json({ ok: true, preview: true });

  if (!process.env.YAD2_SYNC_SECRET) return bad("הפרסום לא זמין כרגע", 503);
  if (action === "unpublish") {
    await rpc("automoto_dealer_unpublish", { p_secret: process.env.YAD2_SYNC_SECRET, p_user: dealer.user_id, p_car: carId });
    return NextResponse.json({ ok: true });
  }

  const plate = normalizePlate(car.plate ?? "");
  if (!plate) return bad("מספר הרישוי לא תקין");
  if (!car.target_price || car.target_price < 1000) return bad("צריך מחיר מכירה");
  if (car.photos.length < 3 || car.photos.some((u) => !u.startsWith(PHOTO_PREFIX))) return bad("צריך לפחות 3 תמונות שהועלו דרך האתר");

  let registry: RegistryCar | null = null;
  try { registry = await lookupPlate(plate); } catch { /* registry down: publish, the plate is kept for a later check */ }
  if (registry?.status === "not_found") return bad("לא מצאנו רכב פעיל עם מספר הרישוי הזה במאגר משרד התחבורה.");
  if (registry?.status === "cancelled") return bad("לפי משרד התחבורה הרכב ירד מהכביש בביטול סופי, ולכן אי אפשר לפרסם אותו.");
  if (registry?.make && registry.make !== car.make) return bad(`לפי משרד התחבורה מספר הרישוי שייך ל${makeHe(registry.make)}, לא ל${makeHe(car.make)}.`);
  if (registry?.year && registry.year !== car.year) return bad(`לפי משרד התחבורה שנת הייצור היא ${registry.year}.`);

  const listing: Listing = {
    id: `dl-${car.id.replace(/-/g, "").slice(0, 12)}`,
    source: "manual",
    title: `${makeHe(car.make)} ${car.model} ${car.year}`,
    make: car.make, model: car.model, year: car.year, price: car.target_price, km: car.km ?? 0, hand: car.hand ?? undefined,
    fuel: registry?.fuel ?? (car.fuel as Listing["fuel"]) ?? undefined, gearbox: (car.gearbox as Listing["gearbox"]) ?? undefined,
    color: car.color ?? registry?.color, city: car.city ?? dealer.city,
    description: car.description ?? undefined,
    imageUrl: car.photos[0], images: car.photos,
    sellerType: "dealer", postedAt: new Date().toISOString(),
    // "Verified dealer" only after the owner checked the business number; accounts that opened automatically get no badge.
    verified: dealer.note !== "auto",
    contact: { name: dealer.business_name, phone: dealer.phone },
    testValidUntil: registry?.testValidUntil,
  };
  try {
    const id = await rpc<string>("automoto_dealer_publish", { p_secret: process.env.YAD2_SYNC_SECRET, p_user: dealer.user_id, p_car: car.id, p_listing: listing });
    return NextResponse.json({ ok: true, listingId: id });
  } catch (e) {
    console.error("dealer publish failed:", e);
    return bad("הפרסום נכשל. נסו שוב בעוד רגע.", 502);
  }
}
