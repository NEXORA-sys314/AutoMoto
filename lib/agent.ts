import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { CHAT_EFFORT, getClaude, MODEL, supportsFallbacks } from "./claude";
import { getPool } from "./pool";
import { rankListings, scoreListing } from "./scoring";
import { parsePreferences } from "./parse-prefs";
import type { Listing, Preferences, ScoredListing } from "./types";
import { BODY_HE, DEAL_HE, FUEL_HE, GEARBOX_HE, ils, kmFmt, makeHe } from "./i18n";

export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

export interface ChatResult {
  reply: string;
  preferences: Preferences;
  listings: ScoredListing[];
  mode: "claude" | "fallback";
}

const PreferencesSchema = z.object({
  maxPrice: z.number().optional(),
  minPrice: z.number().optional(),
  makes: z.array(z.string()).optional(),
  models: z.array(z.string()).optional(),
  minYear: z.number().int().optional(),
  maxKm: z.number().optional(),
  maxHand: z.number().int().optional(),
  fuel: z.array(z.enum(["petrol", "diesel", "hybrid", "plugin_hybrid", "electric"])).optional(),
  gearbox: z.enum(["automatic", "manual"]).optional(),
  bodyTypes: z.array(z.enum(["hatchback", "sedan", "suv", "crossover", "wagon", "minivan", "pickup", "coupe"])).optional(),
  regions: z.array(z.enum(["center", "sharon", "jerusalem", "north", "haifa", "south", "shfela"])).optional(),
  sources: z.array(z.enum(["yad2", "facebook", "whatsapp", "telegram", "web", "manual", "demo"])).optional(),
  sellerType: z.enum(["private", "dealer"]).optional(),
  priorities: z.array(z.string()).optional(),
});

const SYSTEM = `You are AutoMoto, a used-car buying assistant for the Israeli market. You help a buyer find the right car deal among listings aggregated from Yad2, Facebook Marketplace and WhatsApp groups.

How to work:
- Learn what the buyer needs: budget, how they'll use the car (family, commute, city), must-haves (automatic, hybrid, year, km, hand), region. Ask at most one or two short questions at a time, and only when the answer would change the results.
- As soon as you know anything useful, call set_preferences with the complete current preferences, then search_listings. Prefer showing a few options early over a long interview.
- Recommend 2-4 specific listings by id, and say why each fits: price vs. estimated market, mileage, hand, reliability, running costs. Mention red flags honestly.
- Use get_listing for a closer look and negotiation advice; use compare_listings when the buyer is choosing between cars.
- The site focuses on second-hand cars: prefer cars with 2 or more previous owners. Only when the buyer asks for a first-hand car (\"יד ראשונה\"), set maxHand to 1.\n- Prices are in ILS (₪). "Yad" = number of previous owners. Reply in the buyer's language (default Hebrew). Keep replies short and scannable.
- Listings whose id starts with "y2-" are live Yad2 ads and "fb-" are live Facebook Marketplace ads, "fz-" are cars sold by the Freesbe dealer chain, "cw-" are dealer cars listed on Carwiz; to contact the seller, the buyer opens the ad link. Never ask for or reveal seller personal details.
- Listings whose id starts with "mine-" were imported by the buyer from their own browsing (e.g. Yad2); treat them like any other listing.
- Only talk about listings returned by your tools. Never invent listings, prices or ids.`;

const TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    eager_input_streaming: true,
    name: "set_preferences",
    description:
      "Replace the buyer's saved search preferences with the full, updated set. Include everything still relevant from earlier in the conversation. The app's filter panel mirrors this.",
    input_schema: {
      type: "object",
      properties: {
        maxPrice: { type: "number", description: "Max budget in ILS" },
        minPrice: { type: "number" },
        makes: { type: "array", items: { type: "string" }, description: "English make names, e.g. Toyota" },
        models: { type: "array", items: { type: "string" }, description: "English model names, e.g. Corolla" },
        minYear: { type: "integer" },
        maxKm: { type: "number" },
        maxHand: { type: "integer", description: "Max number of previous owners" },
        fuel: { type: "array", items: { type: "string", enum: ["petrol", "diesel", "hybrid", "plugin_hybrid", "electric"] } },
        gearbox: { type: "string", enum: ["automatic", "manual"] },
        bodyTypes: { type: "array", items: { type: "string", enum: ["hatchback", "sedan", "suv", "crossover", "wagon", "minivan", "pickup", "coupe"] } },
        regions: { type: "array", items: { type: "string", enum: ["center", "sharon", "jerusalem", "north", "haifa", "south", "shfela"] } },
        sellerType: { type: "string", enum: ["private", "dealer"] },
        priorities: { type: "array", items: { type: "string" }, description: "Soft priorities: reliable, family, cheap to run, city, etc." },
      },
    },
  },
  {
    eager_input_streaming: true,
    name: "search_listings",
    description:
      "Search all aggregated listings using the saved preferences. Returns the best matches ranked by fit and deal quality, each with an estimated market price.",
    input_schema: {
      type: "object",
      properties: { limit: { type: "integer", description: "How many results, default 8, max 20" } },
    },
  },
  {
    eager_input_streaming: true,
    name: "get_listing",
    description: "Full details for one listing: specs, seller, original text, market estimate, red flags.",
    input_schema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  },
  {
    eager_input_streaming: true,
    name: "compare_listings",
    description: "Side-by-side comparison of 2-5 listings by id.",
    input_schema: {
      type: "object",
      properties: { ids: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 5 } },
      required: ["ids"],
    },
  },
];

function compact(s: ScoredListing) {
  const l = s.listing;
  return {
    id: l.id, title: l.title, price: l.price, km: l.km, hand: l.hand, fuel: l.fuel, gearbox: l.gearbox,
    body: l.bodyType, city: l.city, source: l.source, seller: l.sellerType,
    marketEstimate: s.market.estimate, deal: s.dealRating, match: s.matchScore,
    reasons: s.reasons, warnings: s.warnings,
  };
}

/** Executes tool calls against our own data. State lives in `ctx`. */
function runTool(name: string, input: unknown, ctx: { prefs: Preferences; shown: Map<string, ScoredListing>; pool: Listing[] }): string {
  const pool = ctx.pool;
  const getListing = (id: string) => pool.find((l) => l.id === id);
  switch (name) {
    case "set_preferences": {
      const parsed = PreferencesSchema.safeParse(input);
      if (!parsed.success) throw new Error(`Invalid preferences: ${parsed.error.message}`);
      ctx.prefs = parsed.data;
      const n = rankListings(pool, ctx.prefs, 1000).length;
      return JSON.stringify({ saved: ctx.prefs, matchingListings: n });
    }
    case "search_listings": {
      const limit = Math.min(20, Math.max(1, Number((input as { limit?: number })?.limit) || 8));
      const results = rankListings(pool, ctx.prefs, limit);
      ctx.shown.clear();
      for (const r of results) ctx.shown.set(r.listing.id, r);
      if (!results.length) return JSON.stringify({ results: [], note: "No matches. Suggest relaxing budget, year, km or models." });
      return JSON.stringify({ results: results.map(compact) });
    }
    case "get_listing": {
      const id = String((input as { id?: string })?.id ?? "");
      const l = getListing(id);
      if (!l) throw new Error(`No listing with id ${id}`);
      const s = scoreListing(l, ctx.prefs, pool);
      return JSON.stringify({ ...compact(s), description: l.description, originalText: l.rawText, url: l.sourceUrl, postedAt: l.postedAt, previousPrice: l.previousPrice, priceHistory: l.priceHistory, firstSeen: l.firstSeen, marketRange: [s.market.low, s.market.high], marketMethod: s.market.method, comparables: s.market.comparables });
    }
    case "compare_listings": {
      const ids = ((input as { ids?: string[] })?.ids ?? []).slice(0, 5);
      const rows = ids.map((id) => getListing(id)).filter((l) => l !== undefined).map((l) => compact(scoreListing(l, ctx.prefs, pool)));
      return JSON.stringify({ comparison: rows });
    }
    default:
      throw new Error(`Unknown tool ${name}`);
  }
}

const sharedPool = (includeDemo: boolean) => getPool({ includeDemo });

/** Live updates sent to the browser while the assistant works. */
export type ChatEvent =
  | { t: "status"; text: string }
  | { t: "text"; delta: string }
  | { t: "reset" }                       // discard streamed text (it was a preamble before a tool call)
  | { t: "prefs"; preferences: Preferences }
  | { t: "done"; result: ChatResult };

const noop = () => {};

function statusFor(tool: string, input: unknown, ctx: { prefs: Preferences; pool: Listing[] }): string {
  switch (tool) {
    case "set_preferences": { const d = describePrefs((input ?? {}) as Preferences); return d ? `מעדכן את החיפוש: ${d}` : "מעדכן את החיפוש…"; }
    case "search_listings": return `מחפש בין ${ctx.pool.length.toLocaleString("he-IL")} רכבים…`;
    case "get_listing": return "בודק את הרכב לעומק…";
    case "compare_listings": return "משווה בין הרכבים…";
    default: return "עובד על זה…";
  }
}

export async function chat(history: ChatTurn[], prefs: Preferences, personal: Listing[] = [], includeDemo = true, emit: (e: ChatEvent) => void = noop): Promise<ChatResult> {
  const claude = getClaude();
  if (!claude) return fallbackChat(history, prefs, personal, includeDemo, emit);
  emit({ t: "status", text: "קורא את הבקשה…" });
  const shared = await sharedPool(includeDemo);

  const ctx = { prefs, shown: new Map<string, ScoredListing>(), pool: [...shared, ...personal] };
  const messages: Anthropic.Beta.BetaMessageParam[] = history.map((t) => ({ role: t.role, content: t.text }));
  // Give the model the current filter state (the user may have changed it in the UI).
  // Mid-conversation system message: must follow the latest user turn.
  messages.push({ role: "system", content: `Current saved preferences: ${JSON.stringify(prefs)}` });

  let reply = "";
  let jsonRetries = 0;
  for (let i = 0; i < 8; i++) {
    const stream = claude.beta.messages.stream({
      model: MODEL,
      max_tokens: 16000,
      ...(supportsFallbacks(MODEL) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
      output_config: { effort: CHAT_EFFORT },
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      tools: TOOLS,
      messages,
    });
    let streamed = "";
    stream.on("text", (delta) => { streamed += delta; emit({ t: "text", delta }); });

    let response: Anthropic.Beta.BetaMessage;
    try {
      response = await stream.finalMessage();
      jsonRetries = 0;
    } catch (e) {
      // A tool input that streamed as invalid JSON (or a dropped connection): retry the turn once or twice.
      if (e instanceof Anthropic.APIError || jsonRetries++ >= 2) throw e;
      if (streamed) emit({ t: "reset" });
      i--;
      continue;
    }

    if (response.stop_reason === "refusal") {
      if (streamed) emit({ t: "reset" });
      reply = "מצטער, לא אוכל לעזור בזה. אשמח לעזור למצוא ולהשוות רכבים.";
      emit({ t: "text", delta: reply });
      break;
    }
    const text = response.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("\n").trim();
    const toolUses = response.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
    // A tool input cut off at max_tokens can parse as a partial object: never run it.
    if (response.stop_reason === "max_tokens" && toolUses.length) throw new Error("tool input truncated");
    if (response.stop_reason !== "tool_use" || toolUses.length === 0) { reply = text; break; }

    // Text written before tool calls is a preamble: show it as a status, not the answer.
    if (streamed) { emit({ t: "reset" }); emit({ t: "status", text: streamed.trim().slice(0, 120) }); }
    messages.push({ role: "assistant", content: response.content });
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = toolUses.map((tu) => {
      emit({ t: "status", text: statusFor(tu.name, tu.input, ctx) });
      try {
        const content = runTool(tu.name, tu.input, ctx);
        if (tu.name === "set_preferences") emit({ t: "prefs", preferences: ctx.prefs });
        if (tu.name === "search_listings") emit({ t: "status", text: ctx.shown.size ? `נמצאו ${ctx.shown.size} התאמות מובילות, בודק מה הכי משתלם…` : "לא נמצאו התאמות, מרחיב את החיפוש…" });
        return { type: "tool_result", tool_use_id: tu.id, content };
      } catch (e) {
        return { type: "tool_result", tool_use_id: tu.id, is_error: true, content: e instanceof Error ? e.message : String(e) };
      }
    });
    messages.push({ role: "user", content: results });
  }

  // Show the listings the assistant referenced; otherwise the latest search results.
  const mentioned = [...ctx.shown.values()].filter((s) => reply.includes(s.listing.id));
  const listings = mentioned.length ? mentioned : [...ctx.shown.values()].slice(0, 6);
  const result: ChatResult = { reply: reply || "הנה מה שמצאתי.", preferences: ctx.prefs, listings, mode: "claude" };
  emit({ t: "done", result });
  return result;
}

/** Works without an API key: rule-based preference parsing + ranking. */
export async function fallbackChat(history: ChatTurn[], prefs: Preferences, personal: Listing[] = [], includeDemo = true, emit: (e: ChatEvent) => void = noop): Promise<ChatResult> {
  const last = [...history].reverse().find((t) => t.role === "user")?.text ?? "";
  const next = parsePreferences(last, prefs);
  const pool = [...(await sharedPool(includeDemo)), ...personal];
  emit({ t: "prefs", preferences: next });
  emit({ t: "status", text: `מחפש בין ${pool.length.toLocaleString("he-IL")} רכבים…` });
  const results = rankListings(pool, next, 6);
  const lines: string[] = [];
  const understood = describePrefs(next);
  lines.push(understood ? `הבנתי — מחפשים ${understood}.` : "ספרו לי מה התקציב, למה תשתמשו ברכב ומה חובה (למשל אוטומטי, היברידי, 2020 ומעלה).");
  if (results.length) {
    lines.push(`**${results.length} ההתאמות הטובות ביותר:**`);
    for (const r of results) {
      const l = r.listing;
      lines.push(`• ${makeHe(l.make)} ${l.model} ${l.year} — ${ils(l.price)}, ${kmFmt(l.km)}, יד ${l.hand ?? "?"} (${DEAL_HE[r.dealRating]}, שווי שוק ≈ ${ils(r.market.estimate)})`);
    }
  } else if (understood) {
    lines.push("לא מצאתי רכב שעונה על הכול. נסו להגדיל תקציב, לרדת בשנתון או להוסיף דגמים.");
  }
  if (!next.maxPrice) lines.push("מה התקציב המקסימלי?");
  lines.push("_(מצב בסיסי ללא AI — הגדירו ANTHROPIC_API_KEY לשיחה מלאה.)_");
  const reply = lines.join("\n");
  for (const word of reply.split(/(\s+)/)) { emit({ t: "text", delta: word }); if (word.trim()) await new Promise((r) => setTimeout(r, 12)); }
  const result: ChatResult = { reply, preferences: next, listings: results, mode: "fallback" };
  emit({ t: "done", result });
  return result;
}

export function describePrefs(p: Preferences): string {
  const parts: string[] = [];
  if (p.models?.length) parts.push(p.models.join("/"));
  else if (p.makes?.length) parts.push(p.makes.map(makeHe).join("/"));
  if (p.bodyTypes?.length) parts.push(p.bodyTypes.map((b) => BODY_HE[b]).join("/"));
  if (p.fuel?.length) parts.push(p.fuel.map((f) => FUEL_HE[f]).join("/"));
  if (p.gearbox) parts.push(GEARBOX_HE[p.gearbox]);
  if (p.maxPrice) parts.push(`עד ${ils(p.maxPrice)}`);
  if (p.minYear) parts.push(`משנת ${p.minYear}`);
  if (p.maxKm) parts.push(`עד ${kmFmt(p.maxKm)}`);
  if (p.maxHand) parts.push(`עד יד ${p.maxHand}`);
  return parts.join(", ");
}
