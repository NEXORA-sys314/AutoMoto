import { NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/pool";
import { valueCar } from "@/lib/valuation";

export const dynamic = "force-dynamic";

const Input = z.object({
  make: z.string().min(1).max(40),
  model: z.string().min(1).max(60),
  year: z.number().int().min(1985).max(new Date().getFullYear() + 1),
  km: z.number().min(0).max(1_500_000).optional(),
  hand: z.number().int().min(1).max(15).optional(),
  color: z.string().max(30).optional(),
  ownership: z.enum(["private", "leasing", "company", "rental"]).optional(),
  accidents: z.enum(["none", "minor", "major"]).optional(),
  condition: z.enum(["excellent", "good", "fair"]).optional(),
  gearbox: z.enum(["automatic", "manual"]).optional(),
  fuel: z.enum(["petrol", "diesel", "hybrid", "plugin_hybrid", "electric"]).optional(),
});

/** POST { make, model, year, km?, hand? } -> estimated market value of the user's car. */
export async function POST(req: Request) {
  const parsed = Input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "חסרים פרטים: יצרן, דגם ושנה" }, { status: 400 });
  const result = valueCar(parsed.data, await getPool({ includeDemo: false }));
  if (!result) return NextResponse.json({ error: "אין מספיק רכבים דומים בשוק כרגע כדי להעריך את הדגם הזה. נסו שנה קרובה או דגם אחר." }, { status: 404 });
  return NextResponse.json(result);
}
