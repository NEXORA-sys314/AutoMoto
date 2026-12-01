import { NextResponse } from "next/server";
import { z } from "zod";
import { approvedDealer } from "@/lib/dealer";
import { getPool } from "@/lib/pool";
import { estimateMarket } from "@/lib/market";
import { liquidityFor } from "@/lib/flip";
import type { Listing } from "@/lib/types";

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
const lc = (s: string) => s.toLowerCase();
const seenAt = (l: Listing) => l.firstSeen ?? l.postedAt;

/**
 * Approved dealers only. Cars listed under their market value, ranked by gross profit:
 * typical selling price (3% under the market estimate) minus the asking price.
 * Only cars valued from at least 4 real comparables; asks under half the estimate are left out
 * (usually a monthly payment, a down payment, a wreck or a typo).
 */
export async function POST(req: Request) {
  if (!(await approvedDealer(req))) return NextResponse.json({ error: "הכלי זמין לסוחרים מאושרים בלבד" }, { status: 403 });
  const parsed = Input.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "סינון לא תקין" }, { status: 400 });
  const f = parsed.data;
  const minGap = (f.minGapPct ?? 7) / 100;
  const pool = await getPool({ includeDemo: false });
  const now = new Date();

  const rows = [];
  for (const l of pool) {
    if (l.price < 5000) continue;
    if (f.maxPrice && l.price > f.maxPrice) continue;
    if (f.minPrice && l.price < f.minPrice) continue;
    if (f.makes?.length && !f.makes.map(lc).includes(lc(l.make))) continue;
    if (f.minYear && l.year < f.minYear) continue;
    if (f.maxYear && l.year > f.maxYear) continue;
    if (f.maxKm && l.km > f.maxKm) continue;
    if (f.regions?.length && (!l.region || !f.regions.includes(l.region))) continue;
    if (f.privateOnly && l.sellerType === "dealer") continue;
    const m = estimateMarket(l, pool, now);
    if (m.method !== "comparables" || m.comparables < 4) continue;
    const ratio = l.price / m.estimate;
    if (ratio < 0.5 || ratio > 1 - minGap) continue;
    const sale = m.estimate * 0.97;
    rows.push({ l, m, gross: Math.round(sale - l.price), pct: Math.round((1 - ratio) * 100) });
  }
  const sort = f.sort ?? "profit";
  rows.sort((a, b) => sort === "new" ? +new Date(seenAt(b.l)) - +new Date(seenAt(a.l)) : sort === "pct" ? b.pct - a.pct : b.gross - a.gross);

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
