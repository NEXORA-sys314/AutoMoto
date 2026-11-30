import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { chat, fallbackChat, type ChatTurn } from "@/lib/agent";
import type { Preferences } from "@/lib/types";
import { parsePersonal } from "@/lib/personal";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { history?: ChatTurn[]; preferences?: Preferences; personal?: unknown; includeDemo?: boolean } | null;
  const history = (body?.history ?? []).filter((t) => t && (t.role === "user" || t.role === "assistant") && typeof t.text === "string").slice(-30);
  if (!history.length || history[history.length - 1].role !== "user") {
    return NextResponse.json({ error: "history must end with a user message" }, { status: 400 });
  }
  const prefs = body?.preferences ?? {};
  const personal = parsePersonal(body?.personal);
  try {
    return NextResponse.json(await chat(history, prefs, personal, body?.includeDemo !== false));
  } catch (e) {
    // Degrade gracefully to the rule-based assistant if the API is unavailable.
    if (e instanceof Anthropic.APIError) {
      console.error(`Claude API error ${e.status}:`, e.message);
      const res = await fallbackChat(history, prefs, personal, body?.includeDemo !== false);
      return NextResponse.json({ ...res, reply: `${res.reply}\n\n_(ה־AI לא זמין כרגע — מוצגות תוצאות בסיסיות.)_` });
    }
    throw e;
  }
}
