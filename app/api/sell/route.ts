import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { lookupPlate, normalizePlate, validIsraeliId, validPhone, type RegistryCar } from "@/lib/registry";
import { rpc, syncEnabled } from "@/lib/sync";
import { makeHe } from "@/lib/i18n";
import type { Listing } from "@/lib/types";

export const dynamic = "force-dynamic";

const PHOTO_PREFIX = `${process.env.SUPABASE_URL}/storage/v1/object/public/automoto-photos/sell/`;

const Input = z.object({
  plate: z.string(),
  car: z.object({
    make: z.string().min(1).max(40),
    model: z.string().min(1).max(60),
    year: z.number().int().min(1985).max(new Date().getFullYear() + 1),
    km: z.number().int().min(0).max(1_500_000),
    hand: z.number().int().min(1).max(15),
    price: z.number().int().min(1000).max(5_000_000),
    gearbox: z.enum(["automatic", "manual"]),
    fuel: z.enum(["petrol", "diesel", "hybrid", "plugin_hybrid", "electric"]),
    bodyType: z.enum(["hatchback", "sedan", "suv", "crossover", "wagon", "minivan", "pickup", "coupe"]).optional(),
    color: z.string().max(30).optional(),
    city: z.string().min(2).max(40),
    description: z.string().max(2000).optional(),
  }),
  photos: z.array(z.string().url()).min(3).max(12),
  seller: z.object({
    fullName: z.string().min(4).max(60),
    idNumber: z.string().max(12),
    phone: z.string().max(15),
    email: z.string().email().max(100),
    showPhone: z.boolean(),
  }),
  licenseDoc: z.string().startsWith("data:image/").max(3_000_000),
  ownerDeclaration: z.literal(true),
  privacyConsent: z.literal(true),
});

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

/**
 * Seller submits a car. Checked here: plate exists in the Ministry of Transport registry,
 * the car was not permanently cancelled (scrapped / total loss), make and year match,
 * valid Israeli ID and phone. The listing stays hidden until the license photo is reviewed by hand.
 */
export async function POST(req: Request) {
  if (!syncEnabled() || !process.env.YAD2_SYNC_SECRET) return bad("פרסום מודעות לא זמין כרגע", 503);
  const parsed = Input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path.join(".");
    const msg: Record<string, string> = {
      photos: "צריך להעלות לפחות 3 תמונות של הרכב", licenseDoc: "צריך לצרף צילום של רישיון הרכב",
      ownerDeclaration: "צריך לאשר שאתם הבעלים הרשומים של הרכב", privacyConsent: "צריך לאשר את מדיניות הפרטיות",
      "seller.email": "כתובת האימייל לא תקינה", "seller.fullName": "צריך למלא שם מלא", "car.city": "צריך למלא עיר",
    };
    return bad(msg[field ?? ""] ?? "חלק מהפרטים חסרים או לא תקינים");
  }
  const { car, seller, photos, licenseDoc } = parsed.data;
  const plate = normalizePlate(parsed.data.plate);
  if (!plate) return bad("מספר הרישוי לא תקין");
  if (!validIsraeliId(seller.idNumber)) return bad("מספר תעודת הזהות לא תקין");
  if (!validPhone(seller.phone)) return bad("מספר הטלפון לא תקין");
  if (photos.some((u) => !u.startsWith(PHOTO_PREFIX))) return bad("יש להעלות את התמונות דרך הטופס");

  // Registry checks
  const flags: string[] = [];
  let registry: RegistryCar | null = null;
  try { registry = await lookupPlate(plate); } catch { flags.push("registry_unavailable"); }
  if (registry?.status === "not_found") return bad("לא מצאנו רכב פעיל עם מספר הרישוי הזה במאגר משרד התחבורה. בדקו את המספר.");
  if (registry?.status === "cancelled") return bad("לפי משרד התחבורה הרכב הזה ירד מהכביש בביטול סופי, ולכן אי אפשר לפרסם אותו.");
  if (registry?.make && registry.make !== car.make) return bad(`לפי משרד התחבורה מספר הרישוי שייך ל${makeHe(registry.make)}, לא ל${makeHe(car.make)}.`);
  if (registry?.year && Math.abs(registry.year - car.year) > 0) return bad(`לפי משרד התחבורה שנת הייצור היא ${registry.year}.`);
  if (registry?.ownership && registry.ownership !== "פרטי") flags.push(`ownership:${registry.ownership}`);
  if (registry?.testValidUntil && new Date(registry.testValidUntil) < new Date()) flags.push("test_expired");

  const first = seller.fullName.trim().split(/\s+/)[0];
  const listing: Listing = {
    id: `sl-${randomBytes(6).toString("hex")}`,
    source: "manual",
    title: `${makeHe(car.make)} ${car.model} ${car.year}`,
    make: car.make, model: car.model, year: car.year, price: car.price, km: car.km, hand: car.hand,
    fuel: car.fuel, gearbox: car.gearbox, bodyType: car.bodyType, color: car.color ?? registry?.color, city: car.city,
    description: car.description?.trim() || undefined,
    imageUrl: photos[0], images: photos,
    sellerType: "private", postedAt: new Date().toISOString(),
    verified: true,
    contact: { name: first, ...(seller.showPhone ? { phone: seller.phone.replace(/[\s-]/g, "") } : {}) },
    testValidUntil: registry?.testValidUntil,
  };

  try {
    const id = await rpc<string>("automoto_sell_submit", {
      p_secret: process.env.YAD2_SYNC_SECRET,
      p_req: {
        plate, car: listing, photos, license_doc: licenseDoc, registry, flags,
        seller: { fullName: seller.fullName.trim(), idNumber: seller.idNumber.replace(/\D/g, ""), phone: seller.phone, email: seller.email, showPhone: seller.showPhone },
      },
    });
    return NextResponse.json({ ok: true, id, listingId: listing.id });
  } catch (e) {
    if (String(e).includes("duplicate")) return bad("כבר קיבלנו מודעה לרכב הזה. היא בבדיקה או כבר פורסמה.", 409);
    console.error("sell submit failed:", e);
    return bad("שליחת המודעה נכשלה. נסו שוב בעוד רגע.", 502);
  }
}
