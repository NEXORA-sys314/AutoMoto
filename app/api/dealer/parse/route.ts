import { NextResponse } from "next/server";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { approvedDealer } from "@/lib/dealer";
import { getPool } from "@/lib/pool";
import { getClaude, MODEL } from "@/lib/claude";
import { makeModelIndex } from "@/lib/valuation";
import { parseBuyBox, type ParsedBox } from "@/lib/parseBuyBox";

export const dynamic = "force-dynamic";

const Input = z.object({ text: z.string().trim().min(2).max(600) });

const AiBox = z.object({
  vehicles: z.array(z.string()).describe("Each make or make+model the dealer wants, in English, e.g. 'Kia Picanto', 'Hyundai i10', 'Toyota'. Empty if any car is fine."),
  min_price: z.number().describe("Minimum asking price in ILS, 0 if not stated"),
  max_price: z.number().describe("Maximum asking price in ILS, 0 if not stated. '40 אלף' = 40000"),
  min_year: z.number().int().describe("Earliest model year, 0 if not stated"),
  max_year: z.number().int().describe("Latest model year, 0 if not stated"),
  max_km: z.number().describe("Maximum odometer in km, 0 if not stated"),
  regions: z.array(z.enum(["center", "sharon", "jerusalem", "north", "haifa", "south", "shfela"])),
  private_only: z.boolean().describe("True only if they asked for private sellers"),
  min_gap_pct: z.number().describe("Minimum % below market value, 0 if not stated"),
  sort: z.enum(["roi", "profit", "pct", "new", "sell", "none"]).describe("sell = easiest to sell first"),
  min_sellability: z.number().describe("Minimum sellability index 0-100 if they asked for cars that sell fast/easily (use 55, or 75 for 'very'), 0 otherwise"),
});

/** A dealer's free-text request → deal hunt filters. Claude when configured, the rule-based parser otherwise. */
export async function POST(req: Request) {
  if (!(await approvedDealer(req))) return NextResponse.json({ error: "הכלי זמין לסוחרים מאושרים בלבד" }, { status: 403 });
  const parsed = Input.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "כתבו בכמה מילים מה אתם מחפשים" }, { status: 400 });
  const { text } = parsed.data;
  const index = makeModelIndex(await getPool({ includeDemo: false }));
  const rules = parseBuyBox(text, index);

  const claude = getClaude();
  if (!claude) return NextResponse.json({ box: rules, by: "rules" });
  try {
    const res = await claude.messages.parse({
      model: MODEL,
      max_tokens: 1500,
      output_config: { effort: "low", format: zodOutputFormat(AiBox) },
      system:
        "You turn an Israeli used-car dealer's request (usually Hebrew) into search filters for cars to buy and resell. " +
        "Use 0, empty or 'none' for anything they did not say; never invent constraints. Prices and mileage like '40 אלף' mean 40000. " +
        "Category words (family car, small car, SUV, ג'יפון) should become a short list of the popular matching models in Israel.",
      messages: [{ role: "user", content: `<request>\n${text}\n</request>` }],
    });
    const a = res.parsed_output;
    if (!a) return NextResponse.json({ box: rules, by: "rules" });
    // Map the names Claude gives onto the listings we actually have.
    const names = a.vehicles.length ? parseBuyBox(a.vehicles.join(", "), index) : {};
    const box: ParsedBox = {
      minPrice: a.min_price || rules.minPrice, maxPrice: a.max_price || rules.maxPrice,
      minYear: a.min_year || rules.minYear, maxYear: a.max_year || rules.maxYear, maxKm: a.max_km || rules.maxKm,
      regions: a.regions.length ? a.regions : rules.regions, privateOnly: a.private_only || rules.privateOnly,
      minGapPct: a.min_gap_pct || rules.minGapPct, sort: a.sort !== "none" ? a.sort : rules.sort,
      minSell: Math.min(100, Math.max(0, Math.round(a.min_sellability))) || rules.minSell,
      makes: names.makes?.length ? names.makes : rules.makes, models: names.models?.length ? names.models : rules.models,
    };
    for (const k of Object.keys(box) as (keyof ParsedBox)[]) if (box[k] === undefined || box[k] === false) delete box[k];
    return NextResponse.json({ box, by: "ai" });
  } catch {
    return NextResponse.json({ box: rules, by: "rules" });
  }
}
