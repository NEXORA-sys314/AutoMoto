import { NextResponse } from "next/server";
import { z } from "zod";
import { approvedDealer } from "@/lib/dealer";
import { getPool } from "@/lib/pool";
import { findDeals, seenAt, summarizeDeals } from "@/lib/deals";
import { isShowcaseId, showcaseListings } from "@/lib/showcase";

export const dynamic = "force-dynamic";

const Input = z.object({
  maxPrice: z.number().int().positive().optional(),
  minPrice: z.number().int().nonnegative().optional(),
  makes: z.array(z.string().max(40)).max(30).optional(),
  models: z.array(z.string().max(80)).max(40).optional(),
  minYear: z.number().int().optional(),
  maxYear: z.number().int().optional(),
  maxKm: z.number().int().positive().optional(),
  regions: z.array(z.string().max(20)).max(10).optional(),
  privateOnly: z.boolean().optional(),
  minGapPct: z.number().min(0).max(50).optional(),
  sort: z.enum(["roi", "profit", "pct", "new"]).optional(),
  page: z.number().int().min(0).max(50).optional(),
});

const PAGE = 24;

/** Approved dealers only. See findDeals for how deals are picked. */
export async function POST(req: Request) {
  const dealer = await approvedDealer(req);
  if (!dealer) return NextResponse.json({ error: "הכלי זמין לסוחרים מאושרים בלבד" }, { status: 403 });
  const parsed = Input.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "סינון לא תקין" }, { status: 400 });
  const f = parsed.data;
  const pool = await getPool({ includeDemo: false });
  const now = new Date();
  // The demo account also gets sample listings, so a customer demo shows a full feed. Real dealers never do.
  const rows = findDeals(pool, f, now, dealer.is_demo ? showcaseListings(pool, now) : []);

  const page = f.page ?? 0;
  const items = rows.slice(page * PAGE, page * PAGE + PAGE).map(({ l, m, gross, pct, prep, net, roi, speed, medianDaysListed, suspicious }) => {
    return {
      id: l.id, title: l.title, make: l.make, model: l.model, year: l.year, km: l.km, hand: l.hand, price: l.price,
      city: l.city, region: l.region, imageUrl: l.imageUrl ?? l.images?.[0], source: l.source, sourceHost: l.sourceHost, sourceUrl: l.sourceUrl,
      sellerType: l.sellerType, seenAt: seenAt(l), previousPrice: l.previousPrice, sample: isShowcaseId(l.id) || undefined,
      estimate: Math.round(m.estimate / 500) * 500, comparables: m.comparables, confidence: m.confidence, gross, pct, prep, net, roi, speed, medianDaysListed, suspicious,
      floor: m.floor ? Math.round(m.floor / 500) * 500 : undefined,
    };
  });
  const summary = f.models?.length && page === 0 ? summarizeDeals(rows) : null;
  return NextResponse.json({ total: rows.length, page, pageSize: PAGE, items, summary });
}
