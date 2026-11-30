import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { extractPage } from "@/lib/extract";
import type { SourceId } from "@/lib/types";

/** Which platform a page came from, by hostname. Anything else is "web". */
function detectSource(host: string): SourceId {
  if (!host) return "manual";
  if (host.includes("yad2")) return "yad2";
  if (host.includes("facebook.com")) return "facebook";
  if (host.includes("whatsapp.com")) return "whatsapp";
  if (host.includes("telegram.org") || host === "t.me") return "telegram";
  return "web";
}

function safeImage(v: unknown): string | undefined {
  if (typeof v !== "string" || v.length > 1000) return undefined;
  try { const u = new URL(v); return u.protocol === "https:" ? u.toString() : undefined; } catch { return undefined; }
}

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST { text, url } - the visible text of a page the user is browsing.
 * Returns the extracted listings. Nothing is stored server-side: the client
 * keeps them in the user's own browser.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { text?: string; url?: string; image?: string } | null;
  const text = body?.text?.trim() ?? "";
  if (text.length < 30) return NextResponse.json({ error: "לא התקבל טקסט מהעמוד" }, { status: 400 });
  let url: string | undefined;
  try { url = body?.url ? new URL(body.url).toString() : undefined; } catch { url = undefined; }
  const host = url ? new URL(url).hostname.replace(/^www\./, "") : "";
  const source = detectSource(host);
  try {
    let listings = (await extractPage(text.slice(0, 60000), url, source)).map((l) => ({ ...l, sourceHost: host || undefined }));
    // A single-ad page: its main image (og:image) is the car's photo.
    const image = safeImage(body?.image);
    if (image && listings.length === 1) listings = [{ ...listings[0], imageUrl: image }];
    return NextResponse.json({ listings, source, host });
  } catch (e) {
    if (e instanceof Anthropic.APIError) {
      console.error(`Claude API error ${e.status}:`, e.message);
      return NextResponse.json({ error: "שירות ה־AI לא זמין כרגע, נסו שוב בעוד רגע" }, { status: 503 });
    }
    throw e;
  }
}
