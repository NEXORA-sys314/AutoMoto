import { NextResponse } from "next/server";
import { runFbSync, CITIES } from "@/lib/fbsync";
import { debugMarketplace } from "@/lib/fbapi";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Scheduled Marketplace sync; same auth as /api/sync/yad2. `?debug=1` returns one page's structure. */
async function handle(req: Request) {
  const secret = process.env.YAD2_SYNC_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    if (new URL(req.url).searchParams.get("debug") === "1") return NextResponse.json(await debugMarketplace(CITIES[0].lat, CITIES[0].lng));
    return NextResponse.json(await runFbSync(secret));
  } catch (e) {
    console.error("facebook sync failed", e);
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
