import { NextResponse } from "next/server";
import { z } from "zod";
import { approvedDealer } from "@/lib/dealer";
import { canonKey, canonMake } from "@/lib/carNames";
import { cachedDeals, type CachedDeal } from "@/lib/dealCache";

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

type F = z.infer<typeof Input>;
const lc = (s: string) => s.toLowerCase();

/** The same filters as findDeals, applied to the cached deal list. */
function matches(f: F) {
  const minGap = (f.minGapPct ?? 7) / 100;
  const makes = f.makes?.map((m) => lc(canonMake(m)));
  const models = f.models?.length ? new Set(f.models) : null;
  const narrowed = new Set([...(models ?? [])].map((k) => k.split("|")[0]));
  return (d: CachedDeal) => {
    if (d.price / d.estimate > 1 - minGap) return false;
    if (f.maxPrice && d.price > f.maxPrice) return false;
    if (f.minPrice && d.price < f.minPrice) return false;
    if (makes?.length && !makes.includes(lc(canonMake(d.make)))) return false;
    const key = canonKey(d);
    if (models && narrowed.has(key.split("|")[0]) && !models.has(key)) return false;
    if (f.minYear && d.year < f.minYear) return false;
    if (f.maxYear && d.year > f.maxYear) return false;
    if (f.maxKm && d.km > f.maxKm) return false;
    if (f.regions?.length && (!d.region || !f.regions.includes(d.region))) return false;
    if (f.privateOnly && d.sellerType === "dealer") return false;
    if (f.minSell && d.sell < f.minSell) return false;
    return true;
  };
}

function sortDeals(rows: CachedDeal[], sort: NonNullable<F["sort"]>) {
  return rows.sort((a, b) =>
    sort === "new" ? +new Date(b.seenAt) - +new Date(a.seenAt)
    : sort === "sell" ? b.sell - a.sell || b.score - a.score
    : sort === "pct" ? b.pct - a.pct
    : sort === "profit" ? b.net - a.net
    : b.score - a.score);
}

function summarize(rows: CachedDeal[]) {
  if (!rows.length) return null;
  const avg = (f: (r: CachedDeal) => number) => Math.round(rows.reduce((s, r) => s + f(r), 0) / rows.length);
  return {
    count: rows.length, avgBuy: avg((r) => r.price), avgSale: avg((r) => r.estimate * 0.97), avgPrep: avg((r) => r.prep),
    avgNet: avg((r) => r.net), avgRoi: Math.round((rows.reduce((s, r) => s + r.roi, 0) / rows.length) * 10) / 10,
  };
}
