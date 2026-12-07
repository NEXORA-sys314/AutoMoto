import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { approvedDealer, bearer } from "@/lib/dealer";
import { dealerAgent, fallbackAgent, userClient, type AgentEvent, type AgentTurn } from "@/lib/dealerAgent";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Approved dealers only. Streams the assistant's work as newline-delimited JSON events. */
export async function POST(req: Request) {
  const dealer = await approvedDealer(req);
  if (!dealer) return NextResponse.json({ error: "העוזר זמין לסוחרים מאושרים בלבד" }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { history?: AgentTurn[]; page?: string } | null;
  const history = (body?.history ?? [])
    .filter((t) => t && (t.role === "user" || t.role === "assistant") && typeof t.text === "string" && t.text.trim())
    .map((t) => ({ role: t.role, text: t.text.slice(0, 4000) }))
    .slice(-24);
  while (history.length && history[0].role !== "user") history.shift();
  if (!history.length || history[history.length - 1].role !== "user") return NextResponse.json({ error: "history must end with a user message" }, { status: 400 });
  const page = typeof body?.page === "string" ? body.page.slice(0, 120) : undefined;
  const token = bearer(req)!;
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (e: AgentEvent) => { try { controller.enqueue(enc.encode(JSON.stringify(e) + "\n")); } catch { /* client gone */ } };
      try {
        await dealerAgent(history, dealer, token, page, emit);
      } catch (e) {
        console.error("Dealer agent error:", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
        emit({ t: "reset" });
        await fallbackAgent(history, { dealer, sb: userClient(token), emit, seen: new Map(), proposals: 0 });
      } finally {
        try { controller.close(); } catch { /* closed */ }
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}
