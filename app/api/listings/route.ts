import { NextResponse } from "next/server";
import { getPool } from "@/lib/pool";
import { rankListings } from "@/lib/scoring";
import type { Preferences } from "@/lib/types";
import { parsePersonal } from "@/lib/personal";

export const dynamic = "force-dynamic";

/** POST { preferences, limit } -> ranked listings. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { preferences?: Preferences; limit?: number; personal?: unknown; includeDemo?: boolean };
  const shared = await getPool({ includeDemo: body.includeDemo !== false });
  const pool = [...shared, ...parsePersonal(body.personal)];
  const results = rankListings(pool, body.preferences ?? {}, Math.min(100, body.limit ?? 30));
  return NextResponse.json({ total: pool.length, results });
}
