import { NextResponse } from "next/server";
import { extractListing } from "@/lib/extract";
import { upsertListings } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * WhatsApp Cloud API webhook. Configure in Meta's dashboard with
 * callback URL https://<your-domain>/api/ingest/whatsapp and the same
 * WHATSAPP_VERIFY_TOKEN. Users forward car posts to the bot number.
 * (Production: also verify the X-Hub-Signature-256 header with your app secret.)
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = process.env.WHATSAPP_VERIFY_TOKEN;
  if (token && url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === token) {
    return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

interface WaPayload {
  entry?: { changes?: { value?: { messages?: { type: string; text?: { body: string }; image?: { caption?: string } }[] } }[] }[];
}

export async function POST(req: Request) {
  if (!process.env.WHATSAPP_VERIFY_TOKEN) return new Response("WhatsApp not configured", { status: 404 });
  const payload = (await req.json().catch(() => ({}))) as WaPayload;
  const texts: string[] = [];
  for (const e of payload.entry ?? [])
    for (const c of e.changes ?? [])
      for (const m of c.value?.messages ?? []) {
        const t = m.type === "text" ? m.text?.body : m.type === "image" ? m.image?.caption : undefined;
        if (t) texts.push(t);
      }
  let added = 0;
  for (const t of texts) {
    const listing = await extractListing(t, "whatsapp");
    if (listing) added += upsertListings([listing]).added;
  }
  // Always 200 so Meta doesn't retry; real deployments should queue this work.
  return NextResponse.json({ received: texts.length, added });
}
