import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { extractPage } from "@/lib/extract";
import type { SourceId } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST { text, url } - the visible text of a page the user is browsing.
 * Returns the extracted listings. Nothing is stored server-side: the client
 * keeps them in the user's own browser.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { text?: string; url?: string } | null;
  const text = body?.text?.trim() ?? "";
  if (text.length < 30) return NextResponse.json({ error: "לא התקבל טקסט מהעמוד" }, { status: 400 });
  let url: string | undefined;
  try { url = body?.url ? new URL(body.url).toString() : undefined; } catch { url = undefined; }
  const host = url ? new URL(url).hostname : "";
  const source: SourceId = host.includes("yad2") ? "yad2" : host.includes("facebook") ? "facebook" : "manual";
  try {
    const listings = await extractPage(text.slice(0, 60000), url, source);
    return NextResponse.json({ listings, source });
  } catch (e) {
    if (e instanceof Anthropic.APIError) {
      console.error(`Claude API error ${e.status}:`, e.message);
      return NextResponse.json({ error: "שירות ה־AI לא זמין כרגע, נסו שוב בעוד רגע" }, { status: 503 });
    }
    throw e;
  }
}
