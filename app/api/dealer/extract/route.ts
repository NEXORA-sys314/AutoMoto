import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { approvedDealer } from "@/lib/dealer";
import { extractFromImage, ownPhoto } from "@/lib/vision";
import { extractListing } from "@/lib/extract";
import { getPool } from "@/lib/pool";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Approved dealers only. Car details for a deal from outside the feed: a link (only to listings the site
 * already holds; other sites are not fetched), a screenshot or photo, or free text / dictation.
 */
export async function POST(req: Request) {
  const dealer = await approvedDealer(req);
  if (!dealer) return NextResponse.json({ error: "זמין לסוחרים מאושרים בלבד" }, { status: 403 });
  const b = (await req.json().catch(() => null)) as { url?: string; image?: string; text?: string } | null;
  try {
    if (b?.url) {
      let u: URL;
      try { u = new URL(b.url.trim()); } catch { return NextResponse.json({ error: "הקישור לא תקין" }, { status: 400 }); }
      const pool = await getPool({ includeDemo: false });
      const own = u.pathname.match(/^\/car\/([\w-]{3,80})$/)?.[1];
      const clean = (s: string) => s.replace(/[?#].*$/, "").replace(/\/$/, "");
      const l = own ? pool.find((x) => x.id === own) : pool.find((x) => x.sourceUrl && clean(x.sourceUrl) === clean(u.toString()));
      if (!l) return NextResponse.json({ error: "המודעה הזו לא נמצאת במאגר, ומאתרים אחרים אנחנו לא מושכים נתונים אוטומטית. אפשר להעלות צילום מסך של המודעה או למלא את הפרטים." }, { status: 404 });
      return NextResponse.json({ listingId: l.id, car: { make: l.make, model: l.model, year: l.year, km: l.km || 0, hand: l.hand ?? 0, price: l.price, gearbox: l.gearbox ?? "unknown", fuel: l.fuel ?? "unknown", city: l.city ?? "" }, imageUrl: l.imageUrl ?? l.images?.[0], sourceUrl: l.sourceUrl });
    }
    if (b?.image) {
      if (!ownPhoto(b.image)) return NextResponse.json({ error: "תמונה לא תקינה" }, { status: 400 });
      const e = await extractFromImage(b.image);
      if (!e) return NextResponse.json({ error: "קריאת צילומי מסך אוטומטית לא זמינה כרגע. מלאו את הפרטים ידנית.", manual: true }, { status: 503 });
      if (!e.found) return NextResponse.json({ error: "לא הצלחתי לזהות רכב בתמונה. נסו צילום מסך ברור של המודעה או מלאו ידנית." }, { status: 422 });
      return NextResponse.json({ car: e });
    }
    const text = b?.text?.trim() ?? "";
    if (text.length < 8) return NextResponse.json({ error: "כתבו או הקליטו תיאור קצר של הרכב" }, { status: 400 });
    const l = await extractListing(text.slice(0, 4000), "manual");
    if (!l) return NextResponse.json({ error: "לא זיהיתי יצרן ושנה בטקסט. הוסיפו אותם או מלאו ידנית." }, { status: 422 });
    return NextResponse.json({ car: { make: l.make, model: l.model, year: l.year, km: l.km || 0, hand: l.hand ?? 0, price: l.price || 0, gearbox: l.gearbox ?? "unknown", fuel: l.fuel ?? "unknown", city: l.city ?? "" } });
  } catch (e) {
    console.error("extract", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
    return NextResponse.json({ error: "החילוץ נכשל. אפשר למלא ידנית.", manual: true }, { status: 503 });
  }
}
