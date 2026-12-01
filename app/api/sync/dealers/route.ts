import { NextResponse } from "next/server";
import { runDealerSync } from "@/lib/dealersync";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Scheduled dealer-site sync: ?dealer=freesbe (default) or ?dealer=carwiz. Same auth as the other sync endpoints. */
async function handle(req: Request) {
  const secret = process.env.YAD2_SYNC_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(await runDealerSync(secret, new URL(req.url).searchParams.get("dealer") ?? "freesbe"));
  } catch (e) {
    console.error("dealer sync failed", e);
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
