import Anthropic from "@anthropic-ai/sdk";

/** Default: Claude Sonnet 5.5 - strong at tool use and reading photos, for the dealer assistant. Override with CLAUDE_MODEL. */
export const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";

/** Models that accept server-side refusal fallbacks (Haiku does not). */
const FALLBACK_MODELS = ["claude-fable-5-2", "claude-fable-5-1", "claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5"];
export const supportsFallbacks = (model: string) => FALLBACK_MODELS.includes(model);

type Effort = "low" | "medium" | "high" | "xhigh" | "max";
const EFFORTS: Effort[] = ["low", "medium", "high", "xhigh", "max"];
/** Chat effort: CLAUDE_EFFORT if valid, else "low" (quick, cheap replies). */
export const CHAT_EFFORT: Effort = EFFORTS.includes(process.env.CLAUDE_EFFORT as Effort) ? (process.env.CLAUDE_EFFORT as Effort) : "low";

let client: Anthropic | null = null;

/** Returns a client only when credentials are configured; callers fall back otherwise. */
export function getClaude(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) return null;
  client ??= new Anthropic();
  return client;
}
