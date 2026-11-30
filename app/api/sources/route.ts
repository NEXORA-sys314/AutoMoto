import { NextResponse } from "next/server";
import { SOURCES, syncPullSources } from "@/lib/sources";
import { allListings } from "@/lib/store";
import { getClaude } from "@/lib/claude";
import { syncEnabled } from "@/lib/sync";

export const dynamic = "force-dynamic";

export async function GET() {
  const pool = allListings();
  return NextResponse.json({
    ai: Boolean(getClaude()),
    sync: syncEnabled(),
    sources: SOURCES.map((s) => ({
      id: s.id, name: s.name, mode: s.mode, enabled: s.enabled(), howItWorks: s.howItWorks,
      count: pool.filter((l) => l.source === s.id).length,
    })),
    demoCount: pool.filter((l) => l.id.startsWith("demo-")).length,
  });
}

/** POST -> run all pull sources now (wire this to a cron in production). */
export async function POST() {
  return NextResponse.json({ results: await syncPullSources() });
}
