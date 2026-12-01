import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";

export const dynamic = "force-dynamic";

const URL_ = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_PUBLISHABLE_KEY;
const MAX = 3 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Check the file really is an image (magic bytes), not just labelled as one. */
function sniff(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) return "image/webp";
  return null;
}

/** POST raw image bytes -> { url } of the stored listing photo. */
export async function POST(req: Request) {
  if (!URL_ || !KEY) return NextResponse.json({ error: "העלאת תמונות לא זמינה כרגע" }, { status: 503 });
  const buf = new Uint8Array(await req.arrayBuffer());
  if (!buf.length || buf.length > MAX) return NextResponse.json({ error: "התמונה גדולה מדי (עד 3MB)" }, { status: 413 });
  const type = sniff(buf);
  if (!type) return NextResponse.json({ error: "אפשר להעלות רק תמונות JPG, PNG או WEBP" }, { status: 415 });
  const month = new Date().toISOString().slice(0, 7);
  const path = `sell/${month}/${randomUUID()}.${TYPES[type]}`;
  const res = await fetch(`${URL_}/storage/v1/object/automoto-photos/${path}`, {
    method: "POST",
    headers: { apikey: KEY, "content-type": type, "cache-control": "max-age=31536000", "x-upsert": "false" },
    body: buf,
  });
  if (!res.ok) {
    console.error("photo upload failed", res.status, (await res.text()).slice(0, 200));
    return NextResponse.json({ error: "העלאת התמונה נכשלה, נסו שוב" }, { status: 502 });
  }
  return NextResponse.json({ url: `${URL_}/storage/v1/object/public/automoto-photos/${path}` });
}
