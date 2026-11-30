import { NextResponse } from "next/server";
import { extractListing } from "@/lib/extract";
import { upsertListings } from "@/lib/store";
import type { SourceId } from "@/lib/types";

export const dynamic = "force-dynamic";

/** POST { text, source?, url? } - paste a listing from any site/group. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { text?: string; source?: SourceId; url?: string } | null;
  const text = body?.text?.trim();
  if (!text || text.length < 10) return NextResponse.json({ error: "Paste the listing text" }, { status: 400 });
  if (text.length > 8000) return NextResponse.json({ error: "Listing text too long" }, { status: 400 });
  const source: SourceId = body?.source && ["yad2", "facebook", "whatsapp", "manual"].includes(body.source) ? body.source : "manual";
  const listing = await extractListing(text, source, body?.url || undefined);
  if (!listing) return NextResponse.json({ error: "Couldn't find a car for sale in that text (need at least make and year)." }, { status: 422 });
  const result = upsertListings([listing]);
  return NextResponse.json({ listing, ...result });
}
