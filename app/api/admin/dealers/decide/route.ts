import { NextResponse } from "next/server";
import { rpc, syncEnabled } from "@/lib/sync";

export const dynamic = "force-dynamic";

/** POST { password, userId, status: "approved" | "rejected", note? } */
export async function POST(req: Request) {
  if (!syncEnabled()) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const b = (await req.json().catch(() => null)) as { password?: string; userId?: string; status?: string; note?: string } | null;
  if (!b?.password || !/^[0-9a-f-]{36}$/i.test(b.userId ?? "") || !["approved", "rejected"].includes(b.status ?? "")) return NextResponse.json({ error: "bad request" }, { status: 400 });
  try {
    await rpc("automoto_dealer_decide", { p_pw: b.password, p_user: b.userId, p_status: b.status, p_note: (b.note ?? "").slice(0, 500) || null });
    return NextResponse.json({ ok: true });
  } catch (e) {
    const forbidden = String(e).includes("forbidden") || String(e).includes("42501");
    return NextResponse.json({ error: forbidden ? "סיסמה שגויה" : "הפעולה נכשלה" }, { status: forbidden ? 401 : 502 });
  }
}
