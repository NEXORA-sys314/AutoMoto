import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { chat, fallbackChat, type ChatTurn } from "@/lib/agent";
import type { Preferences } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { history?: ChatTurn[]; preferences?: Preferences } | null;
  const history = (body?.history ?? []).filter((t) => t && (t.role === "user" || t.role === "assistant") && typeof t.text === "string").slice(-30);
  if (!history.length || history[history.length - 1].role !== "user") {
    return NextResponse.json({ error: "history must end with a user message" }, { status: 400 });
  }
  const prefs = body?.preferences ?? {};
  try {
    return NextResponse.json(await chat(history, prefs));
  } catch (e) {
    // Degrade gracefully to the rule-based assistant if the API is unavailable.
    if (e instanceof Anthropic.APIError) {
      console.error(`Claude API error ${e.status}:`, e.message);
      const res = fallbackChat(history, prefs);
      return NextResponse.json({ ...res, reply: `${res.reply}\n\n_(AI temporarily unavailable — showing rule-based results.)_` });
    }
    throw e;
  }
}
