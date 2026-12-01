import { NextResponse } from "next/server";
import { z } from "zod";
import { rpc } from "@/lib/sync";
import { validPhoneNumber } from "@/lib/ids";

export const dynamic = "force-dynamic";

const Input = z.object({
  listingId: z.string().regex(/^dl-[0-9a-f]{12}$/),
  name: z.string().trim().min(2).max(60),
  phone: z.string().max(20),
  message: z.string().max(1000).optional(),
  website: z.string().max(0).optional(), // honeypot: real people leave it empty
});

/** Step 6: a buyer leaves details on a dealer's listing. The dealer is looked up from the listing in the database. */
export async function POST(req: Request) {
  const parsed = Input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "צריך למלא שם וטלפון" }, { status: 400 });
  const { listingId, name, phone, message } = parsed.data;
  if (!validPhoneNumber(phone)) return NextResponse.json({ error: "מספר הטלפון לא תקין" }, { status: 400 });
  if (!process.env.YAD2_SYNC_SECRET) return NextResponse.json({ error: "לא זמין כרגע" }, { status: 503 });
  try {
    await rpc("automoto_lead_submit", { p_secret: process.env.YAD2_SYNC_SECRET, p_listing: listingId, p_name: name, p_phone: phone.replace(/[\s-]/g, ""), p_message: message?.trim() || null });
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (String(e).includes("P0002") || String(e).includes("not found")) return NextResponse.json({ error: "המודעה כבר לא פעילה" }, { status: 404 });
    console.error("lead submit failed:", e);
    return NextResponse.json({ error: "השליחה נכשלה. נסו שוב." }, { status: 502 });
  }
}
