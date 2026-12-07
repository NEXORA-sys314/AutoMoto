import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { bearer, dealerFromToken } from "@/lib/dealer";
import { getClaude, MODEL } from "@/lib/claude";
import { CHANNELS, EMPHASIS, STYLE_HE, adFacts, channelDef, unsupportedNumbers, type ChannelKey } from "@/lib/marketing";
import type { DealerCar } from "@/lib/dealerTypes";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const KEYS = CHANNELS.map((c) => c.key) as [ChannelKey, ...ChannelKey[]];
const Input = z.object({
  carId: z.string().uuid(),
  mode: z.enum(["generate", "improve"]),
  channels: z.array(z.enum(KEYS)).min(1).max(5),
  style: z.enum(["short", "detailed", "factual"]),
  emphasis: z.array(z.enum(Object.keys(EMPHASIS) as [keyof typeof EMPHASIS, ...(keyof typeof EMPHASIS)[]])).max(6),
  text: z.string().max(3000).optional(),
  guidance: z.string().max(500).optional(),
});
const Out = z.object({ ads: z.array(z.object({ channel: z.enum(KEYS), title: z.string(), text: z.string() })) });

/**
 * Approved dealers only. Ad copy per channel written by Claude from the car file's recorded facts
 * (read here with the dealer's own token, so the facts cannot be supplied by the browser).
 * Numbers the facts do not support are reported back as warnings.
 */
export async function POST(req: Request) {
  const token = bearer(req);
  const dealer = await dealerFromToken(token);
  if (dealer?.status !== "approved") return NextResponse.json({ error: "זמין לסוחרים מאושרים בלבד" }, { status: 403 });
  const p = Input.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "בקשה לא תקינה" }, { status: 400 });
  const claude = getClaude();
  if (!claude) return NextResponse.json({ error: "כתיבה אוטומטית לא זמינה כרגע. נוצר נוסח בסיסי מנתוני הרכב.", basic: true }, { status: 503 });

  const res = await fetch(`${process.env.SUPABASE_URL}/rest/v1/automoto_dealer_cars?id=eq.${p.data.carId}&select=*`, {
    headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY!, authorization: `Bearer ${token}` }, cache: "no-store",
  });
  const car = res.ok ? ((await res.json()) as DealerCar[])[0] : undefined;
  if (!car) return NextResponse.json({ error: "הרכב לא נמצא" }, { status: 404 });
  const f = adFacts(car, dealer);
  const { mode, channels, style, emphasis, text, guidance } = p.data;
  const chLines = channels.map((k) => `- ${k} (${channelDef(k).label}): up to ${channelDef(k).maxLen} characters`).join("\n");

  try {
    const r = await claude.messages.parse({
      model: MODEL, max_tokens: 4000,
      output_config: { effort: "low", format: zodOutputFormat(Out) },
      system: [
        "You write used-car ads in Hebrew for an Israeli car dealer.",
        "Use ONLY the facts given. Do not add mileage, year, price, owners, accident history, test validity dates, warranty, service history, extras or condition claims that are not in the facts. Work done is worded as given (what was done), never as a guarantee.",
        "Do not describe photos you have not seen. Do not invent urgency, discounts or other buyers.",
        "Per channel: yad2 plain and structured, no emojis; facebook friendly, a few emojis at most; instagram short with relevant Hebrew hashtags at the end; whatsapp short with the price and phone; automoto a clean description for the dealer's own site (no phone, it is shown separately).",
      ].join("\n"),
      messages: [{
        role: "user",
        content: `Facts (JSON): ${JSON.stringify(f)}\nStyle: ${STYLE_HE[style]}. Emphasize: ${emphasis.map((e) => EMPHASIS[e]).join(", ") || "nothing specific"}.\nChannels:\n${chLines}\n${mode === "improve" && text ? `Improve this dealer-written text (keep its meaning and any facts it states that match the facts above; drop claims that contradict them):\n${text}\n` : "Write a complete ad for each channel from the facts.\n"}${guidance ? `Dealer's request: ${guidance}` : ""}`,
      }],
    });
    const out = r.parsed_output;
    if (!out) throw new Error("no output");
    const ads = out.ads.filter((a) => channels.includes(a.channel)).map((a) => ({ ...a, text: a.text.slice(0, channelDef(a.channel).maxLen), warnings: unsupportedNumbers(a.text, f) }));
    return NextResponse.json({ ads });
  } catch (e) {
    console.error("adcopy", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
    return NextResponse.json({ error: "הכתיבה האוטומטית נכשלה. נוצר נוסח בסיסי מנתוני הרכב.", basic: true }, { status: 503 });
  }
}
