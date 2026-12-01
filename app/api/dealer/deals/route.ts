import { NextResponse } from "next/server";
import { z } from "zod";
import { approvedDealer } from "@/lib/dealer";
import { getPool } from "@/lib/pool";
import { findDeals, seenAt } from "@/lib/deals";
import { liquidityFor } from "@/lib/flip";

export const dynamic = "force-dynamic";

const Input = z.object({
  maxPrice: z.number().int().positive().optional(),
  minPrice: z.number().int().nonnegative().optional(),
  makes: z.array(z.string().max(40)).max(30).optional(),
  minYear: z.number().int().optional(),
  maxYear: z.number().int().optional(),
  maxKm: z.number().int().positive().optional(),
  regions: z.array(z.string().max(20)).max(10).optional(),
  privateOnly: z.boolean().optional(),
  minGapPct: z.number().min(0).max(50).optional(),
  sort: z.enum(["profit", "pct", "new"]).optional(),
  page: z.number().int().min(0).max(50).optional(),
});

const PAGE = 24;

/** Approved dealers only. See findDeals for how deals are picked. */
export async function POST(req: Request) {
  if (!(await approvedDealer(req))) return NextResponse.json({ error: "הכלי זמין לסוחרים מאושרים בלבד" }, { status: 403 });
  const parsed = Input.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "סינון לא תקין" }, { status: 400 });
  const f = parsed.data;
  const pool = await getPool({ includeDemo: false });
  const now = new Date();
  const rows = findDeals(pool, f, now);

  const page = f.page ?? 0;
  const items = rows.slice(page * PAGE, page * PAGE + PAGE).map(({ l, m, gross, pct }) => {
    const liq = liquidityFor(l, pool, now, l.id);
    return {
      id: l.id, title: l.title, make: l.make, model: l.model, year: l.year, km: l.km, hand: l.hand, price: l.price,
      city: l.city, region: l.region, imageUrl: l.imageUrl ?? l.images?.[0], source: l.source, sourceHost: l.sourceHost, sourceUrl: l.sourceUrl,
      sellerType: l.sellerType, seenAt: seenAt(l), previousPrice: l.previousPrice,
      estimate: Math.round(m.estimate / 500) * 500, comparables: m.comparables, gross, pct, speed: liq.speed, medianDaysListed: liq.medianDaysListed,
    };
  });
  return NextResponse.json({ total: rows.length, page, pageSize: PAGE, items });
}
