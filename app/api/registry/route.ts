import { NextResponse } from "next/server";
import { lookupPlate, normalizePlate } from "@/lib/registry";

export const dynamic = "force-dynamic";

/** GET ?plate=1234567 -> the vehicle's details from the Ministry of Transport registry. */
export async function GET(req: Request) {
  const plate = normalizePlate(new URL(req.url).searchParams.get("plate") ?? "");
  if (!plate) return NextResponse.json({ error: "מספר רישוי לא תקין" }, { status: 400 });
  try {
    return NextResponse.json(await lookupPlate(plate));
  } catch (e) {
    console.error("registry lookup failed:", e);
    return NextResponse.json({ error: "מאגר משרד התחבורה לא זמין כרגע. אפשר למלא את הפרטים ידנית." }, { status: 503 });
  }
}
