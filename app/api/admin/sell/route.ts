import { NextResponse } from "next/server";
import { rpc, syncEnabled } from "@/lib/sync";

export const dynamic = "force-dynamic";

/** POST { password, status } -> sell requests for review (admin only, checked in the database). */
export async function POST(req: Request) {
  if (!syncEnabled()) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const body = (await req.json().catch(() => null)) as { password?: string; status?: string } | null;
  if (!body?.password) return NextResponse.json({ error: "סיסמה חסרה" }, { status: 401 });
  try {
    const status = ["pending", "approved", "rejected"].includes(body.status ?? "") ? body.status : "pending";
    return NextResponse.json({ requests: await rpc("automoto_sell_list", { p_pw: body.password, p_status: status }) });
  } catch (e) {
    const forbidden = String(e).includes("forbidden") || String(e).includes("42501");
    return NextResponse.json({ error: forbidden ? "סיסמה שגויה" : "שגיאה בטעינה" }, { status: forbidden ? 401 : 502 });
  }
}
