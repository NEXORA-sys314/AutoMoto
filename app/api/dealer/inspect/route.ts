import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { approvedDealer } from "@/lib/dealer";
import { inspectPhotos, ownPhoto } from "@/lib/vision";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const Input = z.object({
  car: z.object({ make: z.string().min(1).max(40), model: z.string().max(60), year: z.number().int().min(1980).max(2100), km: z.number().nullable().optional() }),
  photos: z.array(z.object({ slot: z.string().max(30), url: z.string().refine(ownPhoto) })).min(1).max(16),
  notes: z.string().max(2000).optional(),
});

/** Approved dealers only. Visual findings from the inspection photos (no mechanical diagnosis). */
export async function POST(req: Request) {
  const dealer = await approvedDealer(req);
  if (!dealer) return NextResponse.json({ error: "זמין לסוחרים מאושרים בלבד" }, { status: 403 });
  const p = Input.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "חסרות תמונות או פרטי רכב" }, { status: 400 });
  try {
    const ai = await inspectPhotos(p.data.car, p.data.photos, p.data.notes);
    if (!ai) return NextResponse.json({ error: "ניתוח התמונות האוטומטי לא זמין כרגע. אפשר לסמן ליקויים ידנית למטה.", manual: true }, { status: 503 });
    return NextResponse.json(ai);
  } catch (e) {
    console.error("inspect", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
    return NextResponse.json({ error: "הניתוח נכשל. אפשר לנסות שוב או לסמן ליקויים ידנית.", manual: true }, { status: 503 });
  }
}
