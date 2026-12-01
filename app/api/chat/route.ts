import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { chat, fallbackChat, type ChatEvent, type ChatTurn } from "@/lib/agent";
import type { Preferences } from "@/lib/types";
import { parsePersonal } from "@/lib/personal";

export const dynamic = "force-dynamic";

/** Streams the reply as newline-delimited JSON events (status, text, prefs, done). */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { history?: ChatTurn[]; preferences?: Preferences; personal?: unknown; includeDemo?: boolean } | null;
  const history = (body?.history ?? []).filter((t) => t && (t.role === "user" || t.role === "assistant") && typeof t.text === "string").slice(-30);
  if (!history.length || history[history.length - 1].role !== "user") {
    return NextResponse.json({ error: "history must end with a user message" }, { status: 400 });
  }
  const prefs = body?.preferences ?? {};
  const personal = parsePersonal(body?.personal);
  const includeDemo = body?.includeDemo !== false;
  const enc = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (e: ChatEvent) => { try { controller.enqueue(enc.encode(JSON.stringify(e) + "\n")); } catch { /* client gone */ } };
      try {
        await chat(history, prefs, personal, includeDemo, emit);
      } catch (e) {
        // Degrade gracefully to the rule-based assistant if the API is unavailable.
        console.error("Chat error:", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
        emit({ t: "reset" });
        await fallbackChat(history, prefs, personal, includeDemo, (ev) => {
          if (ev.t === "done") ev = { t: "done", result: { ...ev.result, reply: `${ev.result.reply}\n\n_(ה־AI לא זמין כרגע — מוצגות תוצאות בסיסיות.)_` } };
          emit(ev);
        });
      } finally {
        try { controller.close(); } catch { /* already closed */ }
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}
