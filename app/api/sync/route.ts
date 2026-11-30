import { NextResponse } from "next/server";
import { isValidCode, loadCollection, saveCollection, syncEnabled } from "@/lib/sync";
import { parsePersonal } from "@/lib/personal";

export const dynamic = "force-dynamic";

const off = () => NextResponse.json({ error: "סנכרון לא מוגדר", disabled: true }, { status: 503 });

/** GET ?code=... -> the collection saved under this sync code. */
export async function GET(req: Request) {
  if (!syncEnabled()) return off();
  const code = new URL(req.url).searchParams.get("code");
  if (!isValidCode(code)) return NextResponse.json({ error: "קוד סנכרון לא תקין" }, { status: 400 });
  try {
    const { listings, updatedAt } = await loadCollection(code);
    return NextResponse.json({ listings: parsePersonal(listings), updatedAt });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "שרת הסנכרון לא זמין" }, { status: 502 });
  }
}

/** PUT { code, listings } -> replace the collection (validated first). */
export async function PUT(req: Request) {
  if (!syncEnabled()) return off();
  const body = (await req.json().catch(() => null)) as { code?: unknown; listings?: unknown } | null;
  if (!isValidCode(body?.code)) return NextResponse.json({ error: "קוד סנכרון לא תקין" }, { status: 400 });
  const listings = parsePersonal(body?.listings);
  try {
    const updatedAt = await saveCollection(body.code, listings);
    return NextResponse.json({ updatedAt, count: listings.length });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "שרת הסנכרון לא זמין" }, { status: 502 });
  }
}
