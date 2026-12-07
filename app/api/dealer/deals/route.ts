import { NextResponse } from "next/server";
import { z } from "zod";
import { approvedDealer } from "@/lib/dealer";
import { cachedDeals } from "@/lib/dealCache";
import { matchesDeal as matches, sortDeals, summarizeDeals as summarize } from "@/lib/dealQuery";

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
  sort: z.enum(["roi", "profit", "pct", "new", "sell"]).optional(),
  minSell: z.number().int().min(0).max(100).optional(),
  dropOnly: z.boolean().optional(),
  newDays: z.number().int().min(1).max(30).optional(),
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
  const { real, samples } = await cachedDeals();
  // The demo account also gets sample listings, so a customer demo shows a full feed (real dealers never do),
  // and only listings with a photo, so every card is presentable.
  const all = dealer.is_demo ? [...real, ...samples].filter((d) => d.imageUrl) : real;
  const rows = sortDeals(all.filter(matches(f)), f.sort ?? "roi");

  const page = f.page ?? 0;
  const items = rows.slice(page * PAGE, page * PAGE + PAGE).map(({ score: _s, estimate, floor, ...d }) => {
    void _s;
    return { ...d, estimate: Math.round(estimate / 500) * 500, floor: floor ? Math.round(floor / 500) * 500 : undefined };
  });
  const summary = f.models?.length && page === 0 ? summarize(rows) : null;
  return NextResponse.json({ total: rows.length, page, pageSize: PAGE, items, summary });
}

