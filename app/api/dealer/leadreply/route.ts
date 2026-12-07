import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { bearer, dealerFromToken } from "@/lib/dealer";
import { getClaude, MODEL } from "@/lib/claude";
import { adFacts } from "@/lib/marketing";
import { timeline, viewingSlots, type CrmLead } from "@/lib/leads";
import type { DealerCar } from "@/lib/dealerTypes";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const Input = z.object({ leadId: z.string().uuid(), guidance: z.string().max(300).optional() });

/**
 * Approved dealers only. A reply to a lead written by Claude from the conversation and the car file's
 * recorded facts (both read here with the dealer's own token). The dealer reviews and sends it; nothing is sent here.
 */
export async function POST(req: Request) {
  const token = bearer(req);
  const dealer = await dealerFromToken(token);
  if (dealer?.status !== "approved") return NextResponse.json({ error: "זמין לסוחרים מאושרים בלבד" }, { status: 403 });
  const p = Input.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "בקשה לא תקינה" }, { status: 400 });
  const claude = getClaude();
  if (!claude) return NextResponse.json({ error: "תשובה אוטומטית לא זמינה כרגע. אפשר לבחור אחת מהתשובות המוכנות.", basic: true }, { status: 503 });
  const get = async (q: string) => {
    const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/${q}`, { headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY!, authorization: `Bearer ${token}` }, cache: "no-store" });
    return r.ok ? ((await r.json()) as unknown[]) : [];
  };
  const lead = (await get(`automoto_leads?id=eq.${p.data.leadId}&select=*`))[0] as CrmLead | undefined;
  if (!lead) return NextResponse.json({ error: "הליד לא נמצא" }, { status: 404 });
  const car = lead.car_id ? ((await get(`automoto_dealer_cars?id=eq.${lead.car_id}&select=*`))[0] as DealerCar | undefined) : undefined;
  const convo = timeline(lead).slice(-12).map((e) => `${e.kind === "in" ? "Customer" : e.kind === "note" ? "Dealer note" : "Dealer"} (${e.at.slice(0, 16)}): ${e.text}`).join("\n");
  try {
    const r = await claude.messages.create({
      model: MODEL, max_tokens: 1200,
      output_config: { effort: "low" },
      system: [
        "You draft a short WhatsApp reply in Hebrew from an Israeli used-car dealer to a potential buyer. Reply with the message text only.",
        "Use only the facts given about the car. Do not promise a discount, financing approval, warranty, accident-free history, test validity or anything not in the facts. If asked something the facts do not answer, offer to check and get back.",
        car?.status === "sold" ? "The car was sold: say so politely and offer to update when a similar car arrives." : "Move toward a viewing; you may offer the suggested slots.",
        "Warm, direct, 2-4 short sentences. Sign with the dealer's first name.",
      ].join("\n"),
      messages: [{ role: "user", content: `Dealer: ${dealer.contact_name}, ${dealer.business_name}.\nCustomer: ${lead.name}.\nCar facts: ${car ? JSON.stringify(adFacts(car, dealer)) : "no specific car"}.\nSuggested viewing slots: ${viewingSlots().join(", ")}.\nConversation:\n${convo || "(no messages yet)"}\n${p.data.guidance ? `Dealer's request: ${p.data.guidance}` : ""}` }],
    });
    const text = r.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("").trim();
    if (!text) throw new Error("empty");
    return NextResponse.json({ text: text.slice(0, 1000) });
  } catch (e) {
    console.error("leadreply", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
    return NextResponse.json({ error: "הכתיבה נכשלה. אפשר לבחור אחת מהתשובות המוכנות.", basic: true }, { status: 503 });
  }
}
