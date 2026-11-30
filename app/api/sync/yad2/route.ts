import { NextResponse } from "next/server";
import { runYad2Sync } from "@/lib/yad2sync";
import { debugSearch } from "@/lib/yad2api";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Scheduled Yad2 sync. Called every few minutes by Supabase pg_cron with
 * `Authorization: Bearer <YAD2_SYNC_SECRET>`. Each call fetches a few pages
 * within the monthly request budget.
 */
async function handle(req: Request) {
  const secret = process.env.YAD2_SYNC_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || auth !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    if (new URL(req.url).searchParams.get("debug") === "1") {
      return NextResponse.json(await debugSearch(new Date().getUTCFullYear() - 3));
    }
    return NextResponse.json(await runYad2Sync(secret));
  } catch (e) {
    console.error("yad2 sync failed", e);
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
