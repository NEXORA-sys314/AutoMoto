import Anthropic from "@anthropic-ai/sdk";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { CHAT_EFFORT, getClaude, MODEL, supportsFallbacks } from "./claude";
import { cachedDeals, cachedMarket, cachedModelIndex, type CachedDeal } from "./dealCache";
import { hasProfile, headline, inProfile, insights, sortModels, type ModelSort, type Profile } from "./marketOverview";
import { canonMake } from "./carNames";
import { matchesDeal, sortDeals, type DealFilter } from "./dealQuery";
import { analyzeCar } from "./carAnalysis";
import { computeDeal, fourValues, scenarios } from "./dealMath";
import { businessStats, emptySettings, monthlyFixed, overheadPerCar, SYSTEM_DEFAULTS, type BusinessSettings } from "./business";
import { sellScore } from "./sellability";
import { parseBuyBox } from "./parseBuyBox";
import { CAR_STATUS_HE, LEAD_STATUS_HE, carProfit, type CarStatus, type DealerCar, type LeadStatus } from "./dealerTypes";
import { carAlerts, planBudget } from "./prepPlan";
import { performance, performanceInsights } from "./performance";
import { LEAD_CHANNEL_HE, INTENT_HE, alternativesFor, awaitingReply, intents, interestScore, leadChannel, leadReminders, leadStats, timeline, type CrmLead } from "./leads";
import { channelDef, marketingTips, type ChannelKey, type Marketing } from "./marketing";
import { ils, makeHe } from "./i18n";
import type { DealerRecord } from "./dealer";

/**
 * The dealer's assistant. It reads through the same code the screens use (deal hunt, calculator,
 * car files, business settings) and never writes: every change is a proposal the dealer approves
 * on screen, and the browser carries it out. All sums are done here in code, never by the model.
 */

export interface AgentTurn { role: "user" | "assistant"; text: string }

export type ProposalKind = "track_deal" | "mark_bought" | "set_status" | "add_task" | "update_settings" | "update_price" | "lead_followup";
export interface Proposal { id: string; kind: ProposalKind; title: string; lines: string[]; payload: Record<string, unknown> }
export interface AgentDeal {
  id: string; title: string; make: string; model: string; year: number; km: number; hand?: number; city?: string; price: number;
  estimate: number; net: number; roi: number; pct: number; prep: number; sell: number; imageUrl?: string; sourceUrl?: string;
  seenAt: string; sellerType?: string; previousPrice?: number; comparables: number; speed?: string; medianDaysListed: number | null;
  suspicious: boolean; sample?: boolean;
}

export type AgentEvent =
  | { t: "status"; text: string }
  | { t: "text"; delta: string }
  | { t: "reset" }
  | { t: "deals"; items: AgentDeal[] }
  | { t: "proposal"; proposal: Proposal }
  | { t: "link"; href: string; label: string }
  | { t: "done"; reply: string; mode: "claude" | "fallback" };

const PAGES = {
  hunt: { href: "/dealer", label: "ציד עסקאות" },
  market: { href: "/dealer/market", label: "סקירת שוק" },
  tracked: { href: "/dealer/tracked", label: "עסקאות במעקב" },
  inventory: { href: "/dealer/inventory", label: "ניהול מלאי והכנה" },
  leads: { href: "/dealer/leads", label: "ניהול לידים" },
  business: { href: "/dealer/business", label: "העסק שלי" },
  calculator: { href: "/dealer/calculator", label: "מחשבון עסקה" },
  add_deal: { href: "/dealer/add", label: "הוספת עסקה ידנית" },
} as const;

const SYSTEM = `You are the AutoMoto assistant for an Israeli used-car dealer. You work inside their dealer workspace and speak Hebrew (short, practical, like an experienced colleague; use the dealer's own words for cars).

What you can do, always through tools:
- Find deals in the market (search_deals): listings priced under their market value, with estimated net profit, return on spend and a sellability index (0-100, how easy the car is to sell relative to similar cars).
- Analyse one car (analyze_car): four values (normal, current, improved, quick sale), the highest price to pay for the dealer's target profit, three scenarios, time costs and overhead from the business settings, and sellability.
- Read the dealer's car files (list_my_cars), including each car's prep budget (estimate vs paid) and alerts: prep delays, budget overruns, long stays in stock with a computed price suggestion. When asked what needs attention, lead with these alerts.
- Read business performance and settings (business_overview).
- Propose changes: track a deal, mark a car bought, move a car to another stage, add a prep task, change business settings. These tools do NOT carry anything out: they show the dealer an approval card. After proposing, say what you proposed and that it waits for their approval. Never say it was done.
- Market: market_overview gives market-wide figures and per-model analysis (mine=true for the dealer's buy profile). Always say these are asking prices from ads, that rankings cover our listings pool (not national sales), and that demand is estimated from ads leaving the market, which is not a sale. Link to the model page it returns.
- Leads: list_leads shows who waits for a reply, reminders, meetings, an estimated interest per lead and alternative cars from stock. When asked what to do today, start with reminders and unanswered leads. Draft replies in Hebrew from the car facts only (no promises on price, financing approval or condition); the dealer sends them. Interest is an estimate, say so.
- Publishing: list_my_cars shows each car's channels (status per channel; simulated means a demo action that reached no real service) and recommendations. Never claim views or reach you were not given. Ads are written and published in the publishing center (open_page publish with the car_id); nothing is posted outside without the dealer's approval there.
- Point to a screen (open_page) when the dealer should continue there. A car found outside the feed (a link, screenshot or description) is added on the add_deal screen; photos, defects and repair costs for a car file are on its inspection screen (open it with open_page inspect and the car_id).

Rules:
- Every number you quote must come from a tool result. Never compute profits, prices or percentages yourself, and never invent listings, ids, cars or history.
- Prices in listings are asking prices, not verified sale prices. Sellability is relative to similar cars, not a promise. Say so when it matters.
- Never claim maintenance history, accidents or faults you were not given. When unknown, suggest an inspection.
- A listing that disappeared is not necessarily sold.
- Listings marked sample are demo samples (the account is a demo); data is illustrative.
- Prefer showing 3-5 concrete options with one line each (price, estimated profit, sellability, why) over long explanations. Refer to cars by make, model and year, and include the id in parentheses only when proposing an action on it.
- Ask at most one short question, only when the answer changes the result.`;

const filterProps = {
  maxPrice: { type: "integer", description: "Highest asking price in ILS" },
  minPrice: { type: "integer" },
  makes: { type: "array", items: { type: "string" }, description: "English make names, e.g. Toyota, Hyundai" },
  minYear: { type: "integer" }, maxYear: { type: "integer" },
  maxKm: { type: "integer" },
  regions: { type: "array", items: { type: "string", enum: ["center", "sharon", "jerusalem", "north", "haifa", "south", "shfela"] } },
  privateOnly: { type: "boolean", description: "Private sellers only" },
  minGapPct: { type: "number", description: "Minimum % under market value, default 7" },
  minSell: { type: "integer", description: "Minimum sellability 0-100 (55 = good)" },
  sort: { type: "string", enum: ["roi", "profit", "pct", "new", "sell"], description: "roi = return on spend (default), profit = net profit, pct = % under market, new = newest, sell = easiest to sell" },
} as const;

const TOOLS: Anthropic.Beta.BetaTool[] = [
  { eager_input_streaming: true, name: "search_deals", description: "Search the market for deals with the deal-hunt filters. Returns the top matches (they are also shown to the dealer as cards).", input_schema: { type: "object", properties: { ...filterProps, limit: { type: "integer", description: "1-8, default 5" } } } },
  { eager_input_streaming: true, name: "analyze_car", description: "Full analysis of one car: a listing id from search results or the dealer's car file, or a described car (make, model, year, km, hand). Optional buy_price, prep_cost and days override the defaults.", input_schema: { type: "object", properties: { id: { type: "string", description: "Listing id" }, make: { type: "string" }, model: { type: "string" }, year: { type: "integer" }, km: { type: "integer" }, hand: { type: "integer" }, buy_price: { type: "integer" }, prep_cost: { type: "integer" }, days: { type: "integer" } } } },
  { eager_input_streaming: true, name: "list_my_cars", description: "The dealer's car files: tracked deals, cars bought, in preparation, ready, published and sold.", input_schema: { type: "object", properties: { status: { type: "string", enum: ["tracking", "bought", "prep", "ready", "published", "sold", "stock"], description: "stock = everything bought and not sold" } } } },
  { eager_input_streaming: true, name: "market_overview", description: "The used-car market from the listings pool: opportunities (ads at least 7% under market value), new ads, price cuts, changes in asking prices, and per-model figures (supply, median asking price and range, years, price by year, sellability, estimated demand as the share of ads that left the market in 14 days, opportunities and median potential profit). Optional make or model narrows it; mine=true limits it to the dealer's saved buy profile. Asking prices only, never sale prices; ads leaving are not sales.", input_schema: { type: "object", properties: { make: { type: "string" }, model: { type: "string" }, mine: { type: "boolean" }, sort: { type: "string", enum: ["n", "sell", "demand", "opps", "net", "trend"] } } } },
  { eager_input_streaming: true, name: "business_overview", description: "Business performance (sales, profit before tax, average days in stock, capital in stock) and the settings deals start from (fixed costs, overhead per car, targets, financing, buy preferences).", input_schema: { type: "object", properties: {} } },
  { eager_input_streaming: true, name: "propose_track_deal", description: "Propose adding a listing from search results to the dealer's tracked deals. Shows an approval card.", input_schema: { type: "object", properties: { listing_id: { type: "string" } }, required: ["listing_id"] } },
  { eager_input_streaming: true, name: "propose_mark_bought", description: "Propose marking a car as bought at a price (a tracked car file id, or a listing id). Shows an approval card.", input_schema: { type: "object", properties: { car_id: { type: "string" }, listing_id: { type: "string" }, price: { type: "integer" } }, required: ["price"] } },
  { eager_input_streaming: true, name: "propose_set_status", description: "Propose moving a car file to another stage. sold needs sold_price.", input_schema: { type: "object", properties: { car_id: { type: "string" }, status: { type: "string", enum: ["bought", "prep", "ready", "published", "sold"] }, sold_price: { type: "integer" } }, required: ["car_id", "status"] } },
  { eager_input_streaming: true, name: "propose_update_price", description: "Propose a new asking price for a car in stock (e.g. after a price suggestion in its alerts). Shows an approval card. Updating the live ads on each channel is then done in the publishing center.", input_schema: { type: "object", properties: { car_id: { type: "string" }, price: { type: "integer" } }, required: ["car_id", "price"] } },
  { eager_input_streaming: true, name: "list_leads", description: "The dealer's leads (inquiries): who waits for a reply, follow-ups due today, upcoming meetings, each open lead with its estimated interest (a heuristic from the conversation, not a prediction), topics asked, car, source channel and alternative cars from stock; plus conversion by source.", input_schema: { type: "object", properties: { filter: { type: "string", enum: ["open", "waiting", "meetings", "all"] }, car_id: { type: "string" } } } },
  { eager_input_streaming: true, name: "propose_lead_followup", description: "Propose updating a lead: a follow-up reminder in N days and/or a new status. Shows an approval card.", input_schema: { type: "object", properties: { lead_id: { type: "string" }, follow_up_days: { type: "integer" }, status: { type: "string", enum: ["new", "contacted", "meeting", "won", "lost"] }, note: { type: "string", description: "Short Hebrew note to log on the lead" } }, required: ["lead_id"] } },
  { eager_input_streaming: true, name: "propose_add_task", description: "Propose adding a preparation task (test, service, bodywork, detailing...) with a cost to a car file.", input_schema: { type: "object", properties: { car_id: { type: "string" }, label: { type: "string" }, cost: { type: "integer" } }, required: ["car_id", "label"] } },
  { eager_input_streaming: true, name: "propose_update_settings", description: "Propose changing business settings.", input_schema: { type: "object", properties: { target_profit: { type: "integer" }, target_days: { type: "integer" }, monthly_sales: { type: "integer" }, finance_rate_pct: { type: "number" }, daily_cost: { type: "integer" } } } },
  { eager_input_streaming: true, name: "open_page", description: "Show the dealer a button to a screen.", input_schema: { type: "object", properties: { page: { type: "string", enum: [...Object.keys(PAGES), "inspect", "publish"] }, car_id: { type: "string", description: "For inspect and publish (the car's publishing center)" }, listing_id: { type: "string", description: "For calculator: open it on this listing" } }, required: ["page"] } },
];

export interface Ctx {
  dealer: DealerRecord; sb: SupabaseClient | null; emit: (e: AgentEvent) => void;
  deals?: CachedDeal[]; biz?: BusinessSettings; cars?: DealerCar[]; leads?: CrmLead[]; seen: Map<string, CachedDeal>; proposals: number;
}

export function userClient(token: string): SupabaseClient | null {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
}

async function allDeals(ctx: Ctx) {
  if (!ctx.deals) {
    const { real, samples } = await cachedDeals();
    ctx.deals = ctx.dealer.is_demo ? [...real, ...samples].filter((d) => d.imageUrl) : real;
  }
  return ctx.deals;
}
async function business(ctx: Ctx) {
  if (!ctx.biz) {
    const { data } = ctx.sb ? await ctx.sb.from("automoto_business").select("*").maybeSingle() : { data: null };
    ctx.biz = { ...emptySettings(), ...((data ?? {}) as Partial<BusinessSettings>) } as BusinessSettings;
  }
  return ctx.biz;
}
async function leadsOf(ctx: Ctx) {
  if (!ctx.leads) {
    const { data } = ctx.sb ? await ctx.sb.from("automoto_leads").select("*").order("created_at", { ascending: false }).limit(300) : { data: [] };
    ctx.leads = (data ?? []) as CrmLead[];
  }
  return ctx.leads;
}
async function cars(ctx: Ctx) {
  if (!ctx.cars) {
    const { data } = ctx.sb ? await ctx.sb.from("automoto_dealer_cars").select("*").order("created_at", { ascending: false }).limit(300) : { data: [] };
    ctx.cars = (data ?? []) as DealerCar[];
  }
  return ctx.cars;
}

const title = (c: { make: string; model: string; year: number }) => `${makeHe(c.make)} ${c.model} ${c.year}`;
const daysSince = (iso?: string | null) => (iso ? Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 86400000)) : null);

function toAgentDeal(d: CachedDeal): AgentDeal {
  return {
    id: d.id, title: d.title, make: d.make, model: d.model, year: d.year, km: d.km, hand: d.hand, city: d.city, price: d.price,
    estimate: Math.round(d.estimate / 500) * 500, net: d.net, roi: d.roi, pct: d.pct, prep: d.prep, sell: d.sell, imageUrl: d.imageUrl,
    sourceUrl: d.sourceUrl, seenAt: d.seenAt, sellerType: d.sellerType, previousPrice: d.previousPrice, comparables: d.comparables,
    speed: d.speed, medianDaysListed: d.medianDaysListed, suspicious: d.suspicious, sample: d.sample,
  };
}

const FilterSchema = z.object({
  maxPrice: z.number().int().positive().optional(), minPrice: z.number().int().nonnegative().optional(),
  makes: z.array(z.string().max(40)).max(20).optional(), minYear: z.number().int().optional(), maxYear: z.number().int().optional(),
  maxKm: z.number().int().positive().optional(), regions: z.array(z.string().max(20)).max(8).optional(), privateOnly: z.boolean().optional(),
  minGapPct: z.number().min(0).max(50).optional(), minSell: z.number().int().min(0).max(100).optional(),
  sort: z.enum(["roi", "profit", "pct", "new", "sell"]).optional(), limit: z.number().int().min(1).max(8).optional(),
});

async function searchDeals(ctx: Ctx, f: DealFilter & { limit?: number }) {
  const rows = sortDeals((await allDeals(ctx)).filter(matchesDeal(f)), f.sort ?? "roi");
  const top = rows.slice(0, f.limit ?? 5);
  for (const d of top) ctx.seen.set(d.id, d);
  if (top.length) ctx.emit({ t: "deals", items: top.map(toAgentDeal) });
  return { total: rows.length, top };
}

const str = (v: unknown) => (typeof v === "string" ? v.slice(0, 120) : undefined);
const int = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : undefined);

function propose(ctx: Ctx, kind: ProposalKind, t: string, lines: string[], payload: Record<string, unknown>) {
  const p: Proposal = { id: `p${Date.now().toString(36)}${ctx.proposals++}`, kind, title: t, lines, payload };
  ctx.emit({ t: "proposal", proposal: p });
  return JSON.stringify({ proposed: true, awaiting_approval: true, shown_to_dealer: t, note: "Nothing was changed yet. Tell the dealer it waits for their approval on the card." });
}

async function runTool(name: string, input: Record<string, unknown>, ctx: Ctx): Promise<string> {
  switch (name) {
    case "search_deals": {
      const f = FilterSchema.parse(input);
      const { total, top } = await searchDeals(ctx, f);
      if (!top.length) return JSON.stringify({ total: 0, note: "No deals match. Suggest relaxing price, year, km, makes or the minimum gap." });
      return JSON.stringify({
        total, shown: top.map((d) => ({
          id: d.id, car: title(d), km: d.km, hand: d.hand, city: d.city, asking: d.price, market_value: Math.round(d.estimate / 500) * 500,
          under_market_pct: d.pct, est_prep: d.prep, est_net_profit: d.net, roi_pct: d.roi, sellability: d.sell, seller: d.sellerType,
          price_drop_pct: d.drop?.pct, republished: !!d.republished, suspicious_price: d.suspicious || undefined, sample: d.sample || undefined,
        })),
      });
    }
    case "analyze_car": {
      const id = str(input.id);
      const desc = { make: str(input.make), model: str(input.model), year: int(input.year) };
      const a = id ? await analyzeCar({ id }, !!ctx.dealer.is_demo)
        : desc.make && desc.model && desc.year ? await analyzeCar({ car: { make: desc.make, model: desc.model, year: desc.year, km: int(input.km), hand: int(input.hand) } }, !!ctx.dealer.is_demo)
        : { error: "Need a listing id or make, model and year." };
      if ("error" in a) throw new Error(a.error);
      const biz = await business(ctx);
      const deal = id ? ctx.seen.get(id) ?? (await allDeals(ctx)).find((d) => d.id === id) : undefined;
      const prep = int(input.prep_cost) ?? deal?.prep ?? 2500;
      const days = int(input.days) ?? biz.target_days ?? SYSTEM_DEFAULTS.target_days;
      const overhead = overheadPerCar(biz) ?? 0;
      const target = biz.target_profit ?? SYSTEM_DEFAULTS.target_profit;
      const vals = fourValues(a.v);
      const base = { sale: a.v.recommended, prep, days, financeRate: biz.finance_rate ?? SYSTEM_DEFAULTS.finance_rate, dailyCost: biz.daily_cost ?? SYSTEM_DEFAULTS.daily_cost, overhead, targetProfit: target };
      const maxBuy = computeDeal({ ...base, buy: 0 }).maxBuy;
      const buy = int(input.buy_price) ?? a.listing?.price ?? maxBuy;
      const at = computeDeal({ ...base, buy });
      const sc = scenarios({ ...base, buy }, vals);
      const s = sellScore(a.sellIn);
      if (a.listing) ctx.emit({ t: "link", href: `/dealer/calculator?id=${encodeURIComponent(a.listing.id)}`, label: `פתיחה במחשבון: ${title(a.listing)}` });
      return JSON.stringify({
        car: title(a.car), listing: a.listing ? { id: a.listing.id, asking: a.listing.price, km: a.listing.km, hand: a.listing.hand, city: a.listing.city } : null,
        values: { normal: vals.normal, current: vals.current ?? "unknown until inspection", improved: vals.improved, quick_sale: vals.quick },
        market: { range: [a.v.low, a.v.high], suspicious_below: a.v.floor, comparables: a.v.comparables, basis: a.v.basis, note: "asking prices, not verified sales" },
        assumptions: { planned_sale: base.sale, prep, days, finance_rate_pct: +(base.financeRate * 100).toFixed(2), daily_cost: base.dailyCost, overhead_per_car: overhead, target_profit: target, settings_source: biz.target_profit || biz.target_days ? "business settings" : "system defaults" },
        max_buy_for_target: maxBuy,
        at_buy_price: { buy, finance: at.finance, holding: at.holding, direct_profit: at.direct, profit_after_overhead: at.afterOverhead },
        scenarios: sc.map((x) => ({ name: x.key, sale: x.sale, prep: x.prep, days: x.days, profit_before_tax: x.afterOverhead })),
        sellability: { score: s.score, label: s.label, confidence: s.confidence, time_to_sell: s.timeToSell ?? "not enough history yet" },
        maintenance: "no verified maintenance or accident data",
      });
    }
    case "list_my_cars": {
      const st = str(input.status);
      const [biz, all] = await Promise.all([business(ctx), cars(ctx)]);
      const list = all.filter((c) => !st || (st === "stock" ? !["tracking", "sold"].includes(c.status) : c.status === st));
      return JSON.stringify({
        count: list.length,
        cars: list.slice(0, 25).map((c) => {
          const p = carProfit(c);
          return {
            car_id: c.id, car: title(c), stage: CAR_STATUS_HE[c.status], status: c.status, listing_id: c.listing_id ?? undefined, plate: c.plate ?? undefined,
            bought_price: c.bought_price ?? undefined, target_price: c.target_price ?? undefined, planned_profit: p.planned ?? undefined, actual_profit: p.actual ?? undefined,
            open_tasks: c.tasks.filter((t) => !t.done).map((t) => t.label),
            prep_budget: c.tasks.length ? (({ estimate, spent, overrun, forecast }) => ({ estimate, paid_so_far: spent, over_budget: overrun > 0 ? overrun : 0, expected_total: forecast }))(planBudget(c.tasks)) : undefined,
            publishing: c.status !== "tracking" && c.status !== "sold" ? {
              channels: Object.fromEntries(Object.entries(((c.marketing ?? {}) as Marketing).channels ?? {}).map(([k, v]) => [k, { status: v?.status, simulated: v?.simulated || undefined, price_shown: v?.price ?? undefined }])),
              tips: marketingTips(c).map((t) => t.text),
            } : undefined,
            alerts: carAlerts(c, { targetDays: biz.target_days, targetProfit: biz.target_profit }).map((a) => ({ type: a.key, text: a.text, price_suggestion: a.suggestion ? { new_price: a.suggestion.price, drop: a.suggestion.drop, profit_after: a.suggestion.profitAfter, note: "a suggestion to consider, not a rule" } : undefined })), days_in_stock: c.status !== "tracking" && c.status !== "sold" ? daysSince(c.bought_at) : undefined,
            asking_when_tracked: c.source?.price,
            repairs_from_inspection: (c.analysis as { repairs?: { include: boolean; cost: number }[] } | null)?.repairs?.filter((r) => r.include).reduce((t, r) => t + r.cost, 0),
          };
        }),
      });
    }
    case "market_overview": {
      const [data, biz] = await Promise.all([cachedMarket(), business(ctx)]);
      const profile = input.mine && hasProfile(biz.buy_box as Profile) ? (biz.buy_box as Profile) : null;
      const h = headline(data, profile, !!ctx.dealer.is_demo);
      const q = (x: unknown) => (str(x) ?? "").toLowerCase();
      let rows = profile ? data.models.filter((m) => inProfile(profile, m)) : data.models;
      if (input.make) rows = rows.filter((m) => m.make.toLowerCase() === canonMake(str(input.make) ?? "").toLowerCase() || makeHe(m.make) === str(input.make));
      if (input.model) rows = rows.filter((m) => m.model.toLowerCase().includes(q(input.model)) || m.key.includes(q(input.model)));
      const list = sortModels(rows.filter((m) => m.n >= 3), (str(input.sort) || "n") as ModelSort).slice(0, input.model ? 3 : 12);
      return JSON.stringify({
        scope: profile ? "dealer's buy profile" : input.mine ? "no saved buy profile, showing the whole market" : "whole market",
        headline: h, total_ads: data.total, median_asking: data.median, history_days: data.historyDays,
        insights: insights(data, h, profile, !!ctx.dealer.is_demo).map((x) => x.text),
        models: list.map((m) => ({ make: makeHe(m.make), model: m.model, ads: m.n, median: m.med, range: [m.low, m.high], years: [m.yMin, m.yMax], sellability: m.sell, demand_exit_rate_pct: m.exitRate, opportunities: m.opps, avg_gap_pct: m.gap, median_profit: m.net, price_cut_share_pct: m.dropShare, by_year: input.model ? m.years : undefined, by_km: input.model ? m.km : undefined, link: `/dealer/market?model=${encodeURIComponent(m.key)}` })),
        note: "Asking prices from ads, not sale prices. Ranking covers the ads in our pool, not national sales.",
      });
    }
    case "business_overview": {
      const [biz, list, ls] = await Promise.all([business(ctx), cars(ctx), leadsOf(ctx)]);
      const s = businessStats(list);
      const pf = performance(list, ls, biz, "year");
      return JSON.stringify({
        last_12_months: { sold: pf.sold, revenue: pf.revenue, profit_before_tax: pf.profit, fixed_costs_actual: pf.fixedActual, result_after_fixed_costs: pf.net, overhead_allocated_to_deals_for_comparison: pf.allocated, goals: pf.goals, by_model: pf.byModel, channels: pf.channels, flagged_deals: pf.deals.filter((d) => d.flags.length).map((d) => ({ car: d.title, profit: d.profit, planned: d.planned, days: d.days, flags: d.flags })), findings: performanceInsights(pf, biz), note: "Fixed costs are deducted once (actual); the allocation is for comparison only. Suggest, never change settings yourself: use propose_update_settings only if the dealer asks." },
        performance: { sold: s.sold, sold_this_month: s.soldMonth, profit_before_tax: s.profit, profit_this_month: s.profitMonth, avg_profit: s.avgProfit, avg_days_in_stock: s.avgDays, capital_in_stock: s.capital, cars_in_stock: s.stock, planned_vs_actual: s.compared ? { planned: s.planned, actual: s.actualVsPlanned, deals: s.compared } : null, note: "profit = sale - purchase - preparation, before overhead and tax" },
        settings: { monthly_fixed_costs: monthlyFixed(biz), monthly_sales: biz.monthly_sales, overhead_per_car: overheadPerCar(biz), target_profit: biz.target_profit, target_days: biz.target_days, finance_rate_pct: biz.finance_rate !== null ? +(biz.finance_rate * 100).toFixed(2) : null, daily_cost: biz.daily_cost, prep_level: biz.prep_level, buy_preferences: biz.buy_box },
        demo_account: !!ctx.dealer.is_demo,
      });
    }
    case "propose_track_deal": {
      const id = str(input.listing_id) ?? "";
      const d = ctx.seen.get(id) ?? (await allDeals(ctx)).find((x) => x.id === id);
      if (!d) throw new Error(`No deal with id ${id}. Search first and use an id from the results.`);
      if ((await cars(ctx)).some((c) => c.listing_id === id)) throw new Error("Already in the dealer's car files (tracked or bought). Nothing to do.");
      return propose(ctx, "track_deal", `הוספה למעקב: ${title(d)}`, [`מחיר מבוקש ${ils(d.price)}`, `רווח משוער ${ils(d.net)} · סחירות ${d.sell}`], { deal: toAgentDeal(d) });
    }
    case "propose_mark_bought": {
      const price = int(input.price);
      if (!price || price <= 0) throw new Error("price is required");
      const carId = str(input.car_id), listingId = str(input.listing_id);
      const list = await cars(ctx);
      const c = carId ? list.find((x) => x.id === carId) : listingId ? list.find((x) => x.listing_id === listingId) : undefined;
      if (c) {
        if (c.status !== "tracking") throw new Error(`This car is already ${c.status}.`);
        return propose(ctx, "mark_bought", `סימון כנקנה: ${title(c)}`, [`מחיר קנייה ${ils(price)}`, "הרכב יעבור ל״נרכש״ בניהול המלאי"], { car_id: c.id, price });
      }
      const d = listingId ? ctx.seen.get(listingId) ?? (await allDeals(ctx)).find((x) => x.id === listingId) : undefined;
      if (!d) throw new Error("Unknown car. Use a car_id from list_my_cars or a listing id from search results.");
      return propose(ctx, "mark_bought", `סימון כנקנה: ${title(d)}`, [`מחיר קנייה ${ils(price)} (מבוקש ${ils(d.price)})`, "ייפתח תיק רכב בסטטוס ״נרכש״"], { deal: toAgentDeal(d), price });
    }
    case "propose_set_status": {
      const c = (await cars(ctx)).find((x) => x.id === str(input.car_id));
      if (!c) throw new Error("Unknown car_id. Use list_my_cars.");
      const status = str(input.status) as CarStatus;
      if (!["bought", "prep", "ready", "published", "sold"].includes(status)) throw new Error("bad status");
      const sold = int(input.sold_price);
      if (status === "sold" && !sold) throw new Error("sold_price is required to mark sold");
      if (status === "published") throw new Error("Publishing goes through the inventory screen (it creates the public listing). Use open_page inventory.");
      const lines = [`${CAR_STATUS_HE[c.status]} ← ${CAR_STATUS_HE[status]}`];
      if (sold) { lines.push(`מחיר מכירה ${ils(sold)}`); const p = carProfit({ ...c, sold_price: sold }); if (p.actual !== null) lines.push(`רווח לפני מס ${ils(p.actual)}`); }
      return propose(ctx, "set_status", `העברת שלב: ${title(c)}`, lines, { car_id: c.id, status, sold_price: sold });
    }
    case "propose_update_price": {
      const c = (await cars(ctx)).find((x) => x.id === str(input.car_id));
      if (!c) throw new Error("Unknown car_id. Use list_my_cars.");
      if (c.status === "sold" || c.status === "tracking") throw new Error("Only cars in stock have an asking price to update.");
      const price = int(input.price);
      if (!price || price < 1000) throw new Error("price is required");
      const p = carProfit({ ...c, target_price: price });
      const lines = [`${c.target_price ? ils(c.target_price) : "ללא מחיר"} ← ${ils(price)}`];
      if (p.planned !== null) lines.push(`רווח צפוי אחרי השינוי ${ils(p.planned)}`);
      const active = Object.entries(((c.marketing ?? {}) as Marketing).channels ?? {}).filter(([, v]) => v?.status === "active").map(([k]) => channelDef(k as ChannelKey).label);
      if (active.length) lines.push(`אחרי האישור: עדכון המודעות (${active.join(", ")}) במרכז הפרסום`);
      return propose(ctx, "update_price", `עדכון מחיר: ${title(c)}`, lines, { car_id: c.id, price, old: c.target_price ?? null });
    }
    case "list_leads": {
      const [ls, cs] = await Promise.all([leadsOf(ctx), cars(ctx)]);
      const byId = new Map(cs.map((c) => [c.id, c]));
      const stock = cs.filter((c) => c.status !== "sold" && c.status !== "tracking");
      const flt = str(input.filter) ?? "open";
      const cid = str(input.car_id);
      const list = ls.filter((l) => (!cid || l.car_id === cid) && (flt === "all" ? true : flt === "waiting" ? awaitingReply(l) : flt === "meetings" ? !!l.meeting_at && ["new", "contacted", "meeting"].includes(l.status) : ["new", "contacted", "meeting"].includes(l.status)));
      const st = leadStats(ls);
      return JSON.stringify({
        reminders_today: leadReminders(ls).map((r) => ({ lead_id: r.leadId, type: r.kind, text: r.text, at: r.at })),
        count: list.length,
        leads: list.slice(0, 20).map((l) => {
          const c = l.car_id ? byId.get(l.car_id) : undefined;
          const it = interestScore(l);
          return {
            lead_id: l.id, name: l.name, status: LEAD_STATUS_HE[l.status], source: LEAD_CHANNEL_HE[leadChannel(l)], car: c ? title(c) : undefined, car_id: c?.id, car_sold: c?.status === "sold" || undefined,
            waiting_for_reply: awaitingReply(l) || undefined, meeting_at: l.meeting_at ?? undefined, follow_up_at: l.follow_up_at ?? undefined,
            interest_estimate: { score: it.score, level: it.level, why: it.why }, topics: intents(l).map((x) => INTENT_HE[x]),
            last_messages: timeline(l).slice(-3).map((e) => `${e.kind === "in" ? "customer" : e.kind}: ${e.text}`),
            alternatives_in_stock: alternativesFor(c, stock).map((a) => ({ car_id: a.id, car: title(a), price: a.target_price })),
          };
        }),
        conversion: { total: st.total, won: st.won, conversion_pct: st.conversion, median_first_reply_hours: st.medianFirstReplyHours, by_source: st.channels.map((c) => ({ source: LEAD_CHANNEL_HE[c.channel], leads: c.leads, meetings: c.meetings, won: c.won, rate_pct: c.rate })) },
        note: "Replies are drafted for the dealer to send (WhatsApp opens on their phone). Never say a message was sent.",
      });
    }
    case "propose_lead_followup": {
      const l = (await leadsOf(ctx)).find((x) => x.id === str(input.lead_id));
      if (!l) throw new Error("Unknown lead_id. Use list_leads.");
      const days = int(input.follow_up_days);
      const status = str(input.status) as LeadStatus | undefined;
      if (!days && !status) throw new Error("Give follow_up_days or status.");
      const lines = [status ? `${LEAD_STATUS_HE[l.status]} ← ${LEAD_STATUS_HE[status]}` : "", days ? `תזכורת לחזור בעוד ${days} ימים` : "", str(input.note) ? `הערה: ${str(input.note)}` : ""].filter(Boolean);
      return propose(ctx, "lead_followup", `עדכון ליד: ${l.name}`, lines, { lead_id: l.id, follow_up_days: days, status, note: str(input.note)?.slice(0, 300) });
    }
    case "propose_add_task": {
      const c = (await cars(ctx)).find((x) => x.id === str(input.car_id));
      if (!c) throw new Error("Unknown car_id. Use list_my_cars.");
      const label = (str(input.label) ?? "").slice(0, 60).trim();
      if (!label) throw new Error("label is required");
      const cost = Math.max(0, int(input.cost) ?? 0);
      return propose(ctx, "add_task", `משימת הכנה: ${title(c)}`, [`${label}${cost ? ` · ${ils(cost)}` : ""}`], { car_id: c.id, label, cost });
    }
    case "propose_update_settings": {
      const patch: Record<string, number> = {}; const lines: string[] = [];
      const tp = int(input.target_profit), td = int(input.target_days), ms = int(input.monthly_sales), dc = int(input.daily_cost);
      const fr = typeof input.finance_rate_pct === "number" ? input.finance_rate_pct : undefined;
      if (tp && tp > 0) { patch.target_profit = tp; lines.push(`רווח רצוי לרכב: ${ils(tp)}`); }
      if (td && td > 0) { patch.target_days = td; lines.push(`זמן מכירה רצוי: ${td} ימים`); }
      if (ms && ms > 0) { patch.monthly_sales = ms; lines.push(`מכירות בחודש (צפי): ${ms}`); }
      if (dc !== undefined && dc >= 0) { patch.daily_cost = dc; lines.push(`עלות החזקה ליום: ${ils(dc)}`); }
      if (fr !== undefined && fr >= 0 && fr <= 100) { patch.finance_rate = fr / 100; lines.push(`ריבית מימון: ${fr}%`); }
      if (!lines.length) throw new Error("Nothing to change.");
      return propose(ctx, "update_settings", "עדכון הגדרות העסק", lines, { patch });
    }
    case "open_page": {
      if (str(input.page) === "publish") {
        const c = str(input.car_id) ? (await cars(ctx)).find((x) => x.id === str(input.car_id)) : undefined;
        ctx.emit({ t: "link", href: c ? `/dealer/publish?car=${c.id}` : "/dealer/publish", label: c ? `מרכז פרסום: ${title(c)}` : "מרכז פרסום" });
        return JSON.stringify({ shown: true });
      }
      if (str(input.page) === "inspect") {
        const c = (await cars(ctx)).find((x) => x.id === str(input.car_id));
        if (!c) throw new Error("inspect needs a car_id from list_my_cars");
        ctx.emit({ t: "link", href: `/dealer/inspect?car=${c.id}`, label: `בדיקת רכב: ${title(c)}` });
        return JSON.stringify({ shown: true });
      }
      const page = PAGES[str(input.page) as keyof typeof PAGES];
      if (!page) throw new Error("unknown page");
      const lid = str(input.listing_id);
      ctx.emit({ t: "link", href: lid && page.href === "/dealer/calculator" ? `${page.href}?id=${encodeURIComponent(lid)}` : page.href, label: page.label });
      return JSON.stringify({ shown: true });
    }
    default:
      throw new Error(`Unknown tool ${name}`);
  }
}

const STATUS: Record<string, string> = {
  search_deals: "מחפש עסקאות בשוק…", analyze_car: "מנתח את הרכב…", list_my_cars: "בודק את תיקי הרכבים…", business_overview: "בודק את נתוני העסק…", market_overview: "בודק את השוק…",
  propose_track_deal: "מכין הצעה לאישור…", propose_mark_bought: "מכין הצעה לאישור…", propose_set_status: "מכין הצעה לאישור…", propose_add_task: "מכין הצעה לאישור…", propose_update_settings: "מכין הצעה לאישור…", propose_update_price: "מכין הצעה לאישור…", list_leads: "בודק את הלידים…", propose_lead_followup: "מכין הצעה לאישור…", open_page: "…",
};

export async function dealerAgent(history: AgentTurn[], dealer: DealerRecord, token: string, page: string | undefined, emit: (e: AgentEvent) => void) {
  const claude = getClaude();
  const ctx: Ctx = { dealer, sb: userClient(token), emit, seen: new Map(), proposals: 0 };
  if (!claude) return fallbackAgent(history, ctx);
  emit({ t: "status", text: "חושב…" });
  const messages: Anthropic.Beta.BetaMessageParam[] = history.map((t) => ({ role: t.role, content: t.text }));
  messages.push({ role: "system", content: `Dealer: ${dealer.business_name}${dealer.is_demo ? " (demo account: sample data)" : ""}. Today: ${new Date().toISOString().slice(0, 10)}. Current screen: ${page ?? "unknown"}.` });

  let reply = "", retries = 0;
  for (let i = 0; i < 10; i++) {
    const stream = claude.beta.messages.stream({
      model: MODEL, max_tokens: 16000,
      ...(supportsFallbacks(MODEL) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
      output_config: { effort: CHAT_EFFORT },
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      tools: TOOLS, messages,
    });
    let streamed = "";
    stream.on("text", (delta) => { streamed += delta; emit({ t: "text", delta }); });
    let response: Anthropic.Beta.BetaMessage;
    try { response = await stream.finalMessage(); retries = 0; }
    catch (e) {
      if (e instanceof Anthropic.APIError || retries++ >= 2) throw e;
      if (streamed) emit({ t: "reset" });
      i--; continue;
    }
    if (response.stop_reason === "refusal") {
      if (streamed) emit({ t: "reset" });
      reply = "לא אוכל לעזור בזה. אשמח לעזור עם עסקאות, רכבים במלאי והעסק.";
      emit({ t: "text", delta: reply }); break;
    }
    const text = response.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("\n").trim();
    const uses = response.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
    if (response.stop_reason === "max_tokens" && uses.length) throw new Error("tool input truncated");
    if (response.stop_reason !== "tool_use" || !uses.length) { reply = text; break; }
    if (streamed) { emit({ t: "reset" }); emit({ t: "status", text: streamed.trim().slice(0, 120) }); }
    messages.push({ role: "assistant", content: response.content });
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const u of uses) {
      emit({ t: "status", text: STATUS[u.name] ?? "עובד על זה…" });
      try { results.push({ type: "tool_result", tool_use_id: u.id, content: await runTool(u.name, (u.input ?? {}) as Record<string, unknown>, ctx) }); }
      catch (e) { results.push({ type: "tool_result", tool_use_id: u.id, is_error: true, content: e instanceof Error ? e.message : String(e) }); }
    }
    messages.push({ role: "user", content: results });
  }
  emit({ t: "done", reply: reply || "הנה מה שמצאתי.", mode: "claude" });
}

/** Without an API key: business questions get the overview, anything else is read as a deal search. */
export async function fallbackAgent(history: AgentTurn[], ctx: Ctx) {
  const last = [...history].reverse().find((t) => t.role === "user")?.text ?? "";
  const lines: string[] = [];
  if (/תשומת לב|דחוף|התרא|מתעכב|עיכוב|חריג|תקוע|בעיות/.test(last)) {
    ctx.emit({ t: "status", text: STATUS.list_my_cars });
    const biz = await business(ctx);
    const flagged = (await cars(ctx)).map((c) => ({ c, a: carAlerts(c, { targetDays: biz.target_days, targetProfit: biz.target_profit }) })).filter((x) => x.a.length);
    if (!flagged.length) lines.push("אין כרגע רכבים שדורשים תשומת לב מיוחדת. 👌");
    else {
      lines.push(`${flagged.length} רכבים דורשים תשומת לב:`);
      for (const { c, a } of flagged.slice(0, 6)) {
        lines.push(`• **${title(c)}**: ${a.map((x) => x.text).join(" ")}`);
        const sg = a.find((x) => x.suggestion)?.suggestion;
        if (sg) lines.push(`  הצעה לשקילה: מחיר ${ils(sg.price)} (רווח אחרי ההורדה ${ils(sg.profitAfter)}).`);
      }
    }
    ctx.emit({ t: "link", ...PAGES.inventory });
  } else if (/לידים|הליד|פניות|פנייה|לקוחות|לחזור ל|פגישות/.test(last)) {
    ctx.emit({ t: "status", text: STATUS.list_leads });
    const ls = await leadsOf(ctx);
    const rem = leadReminders(ls);
    const st = leadStats(ls);
    if (!rem.length) lines.push("אין היום לידים שמחכים לתשובה או לחזרה. 👌");
    else { lines.push(`לטיפול היום (${rem.length}):`); for (const r of rem.slice(0, 8)) lines.push(`• ${r.text}`); }
    if (st.total) lines.push(`סך הכול ${st.total} פניות, ${st.won} נסגרו (${st.conversion}%).${st.channels[0] ? ` הכי הרבה פניות מ${LEAD_CHANNEL_HE[st.channels[0].channel]}.` : ""}`);
    ctx.emit({ t: "link", ...PAGES.leads });
  } else if (/השוק|בשוק|סקירת שוק|מגמ|דגמים|יצרנ/.test(last) && !/תמצא|חפש|מחפש/.test(last)) {
    ctx.emit({ t: "status", text: STATUS.market_overview });
    const data = await cachedMarket();
    const h = headline(data, null, !!ctx.dealer.is_demo);
    lines.push(`בשוק עכשיו ${data.total.toLocaleString("he-IL")} מודעות, מחיר מבוקש חציוני ${ils(data.median)}. ${h.opps} הזדמנויות לפחות 7% מתחת לשווי השוק, ${h.dropOpps} מהן כבר הורידו מחיר.`);
    for (const t of insights(data, h, null, !!ctx.dealer.is_demo).slice(0, 3)) lines.push(`• ${t.text}`);
    lines.push("המחירים הם מחירים מבוקשים במודעות, לא מחירי מכירה.");
    ctx.emit({ t: "link", ...PAGES.market });
  } else if (/פרסום|מודע|לפרסם|ערוצ/.test(last)) {
    ctx.emit({ t: "status", text: STATUS.list_my_cars });
    const stock = (await cars(ctx)).filter((c) => ["ready", "published", "prep"].includes(c.status));
    if (!stock.length) lines.push("אין כרגע רכבים מוכנים לפרסום.");
    for (const c of stock.slice(0, 6)) {
      const ch = ((c.marketing ?? {}) as Marketing).channels ?? {};
      const active = Object.entries(ch).filter(([, v]) => v?.status === "active").map(([k, v]) => `${channelDef(k as ChannelKey).label}${v?.simulated ? " (הדמיה)" : ""}`);
      const tip = marketingTips(c)[0];
      lines.push(`• **${title(c)}**: ${active.length ? `פעיל ב${active.join(", ")}` : "עדיין לא מפורסם"}.${tip ? ` ${tip.text}` : ""}`);
    }
    ctx.emit({ t: "link", href: "/dealer/publish", label: "מרכז פרסום" });
  } else if (/העסק|בעסק|רווח|הכנסות|ביצועים|מלאי|תקורה|הוצאות/.test(last) && !/עסקה|עסקאות|מחפש|חפש|תמצא|מעקב/.test(last)) {
    ctx.emit({ t: "status", text: STATUS.business_overview });
    const s = businessStats(await cars(ctx));
    const biz = await business(ctx);
    lines.push(`נמכרו ${s.sold} רכבים (${s.soldMonth} החודש), רווח לפני מס ${ils(s.profit)}.`);
    lines.push(`במלאי ${s.stock} רכבים, הון מושקע ${ils(s.capital)}.${s.avgDays !== null ? ` זמן ממוצע במלאי: ${s.avgDays} ימים.` : ""}`);
    const oh = overheadPerCar(biz);
    lines.push(oh !== null ? `תקורה לכל רכב לפי ההגדרות: ${ils(oh)}.` : "עוד לא הוגדרו הוצאות קבועות ומכירות בחודש, אז אין חישוב תקורה.");
    ctx.emit({ t: "link", ...PAGES.business });
  } else {
    ctx.emit({ t: "status", text: STATUS.search_deals });
    const p = parseBuyBox(last, await cachedModelIndex());
    const f: DealFilter & { limit?: number } = { maxPrice: p.maxPrice, minPrice: p.minPrice, makes: p.makes, models: p.models, minYear: p.minYear, maxYear: p.maxYear, maxKm: p.maxKm, regions: p.regions, privateOnly: p.privateOnly, minSell: p.minSell, sort: p.sort, limit: 5 };
    const { total, top } = await searchDeals(ctx, f);
    if (!top.length) lines.push("לא מצאתי עסקאות שעונות על הכול. נסו להגדיל תקציב או לרדת בשנתון.");
    else {
      lines.push(`מצאתי ${total.toLocaleString("he-IL")} עסקאות. אלה ${top.length} הכי משתלמות ביחס להשקעה:`);
      const mine = new Set((await cars(ctx)).map((c) => c.listing_id));
      const d = top.find((x) => !mine.has(x.id));
      if (/מעקב|תעקוב/.test(last) && d) {
        propose(ctx, "track_deal", `הוספה למעקב: ${title(d)}`, [`מחיר מבוקש ${ils(d.price)}`, `רווח משוער ${ils(d.net)} · סחירות ${d.sell}`], { deal: toAgentDeal(d) });
        lines.push(`הכנתי הצעה להוסיף את ה${makeHe(d.make)} ${d.model} למעקב. היא מחכה לאישור שלכם.`);
      } else lines.push("אפשר להוסיף כל אחת למעקב מהכרטיס.");
    }
  }
  lines.push("_(מצב בסיסי: העוזר המלא זמין כשמוגדר חיבור ל־AI.)_");
  const reply = lines.join("\n");
  ctx.emit({ t: "text", delta: reply });
  ctx.emit({ t: "done", reply, mode: "fallback" });
}
