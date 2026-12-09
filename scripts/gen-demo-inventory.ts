/**
 * Builds lib/data/demoInventory.json: the demo dealer's sample inventory (over 100 cars at every stage,
 * many makes and segments). Each car is a model/year/km from the demo showcase (Wikimedia photos), and
 * its prices come from the real market value of that model and year at the time this script ran.
 * Dates are stored as "days ago" and turned into dates when an account is seeded.
 * Run: npx tsx scripts/gen-demo-inventory.ts (needs SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY).
 */
import { writeFileSync } from "node:fs";
import raw from "../lib/data/showcase.json";
import { remoteListings } from "../lib/remote";
import { estimateMarket } from "../lib/market";
import type { Listing } from "../lib/types";

interface S { id: string; make: string; model: string; year: number; km: number; hand: number; fuel?: string; gearbox?: string; city: string; images: string[] }
let seed = 20261209;
const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const round = (n: number, step: number) => Math.round(n / step) * step;

const COLORS = ["לבן", "כסוף", "שחור", "אפור", "כחול", "אדום", "לבן פנינה", "חום"];
const CITIES = ["חיפה", "קריות", "עכו", "נהריה", "כרמיאל", "עפולה", "נצרת עילית", "טירת כרמל", "יקנעם"];
const plate = () => rnd() < 0.5
  ? `${10 + Math.floor(rnd() * 89)}-${100 + Math.floor(rnd() * 899)}-${10 + Math.floor(rnd() * 89)}`
  : `${100 + Math.floor(rnd() * 899)}-${10 + Math.floor(rnd() * 89)}-${100 + Math.floor(rnd() * 899)}`;

// Stage mix: about 110 cars, a third already sold over the past year.
const PLAN: [string, number][] = [["bought", 10], ["prep", 24], ["ready", 14], ["published", 28], ["sold", 36]];

(async () => {
  const pool: Listing[] = await remoteListings({ strict: true });
  const now = new Date();
  // Most varied first: round-robin over models, so every make and segment shows up.
  const byModel = new Map<string, S[]>();
  for (const c of raw as S[]) { const k = `${c.make}|${c.model}`; byModel.set(k, [...(byModel.get(k) ?? []), c]); }
  const order: S[] = [];
  for (let round_ = 0; order.length < 400 && round_ < 20; round_++) for (const list of byModel.values()) if (list[round_]) order.push(list[round_]);
  const out: Record<string, unknown>[] = [];
  const used = new Set<string>();
  let i = 0;
  for (const [status, n] of PLAN) {
    let made = 0;
    while (made < n && i < order.length) {
      const c = order[i++];
      if (used.has(c.id)) continue;
      const l = { id: `gen-${c.id}`, source: "demo", title: "", make: c.make, model: c.model, year: c.year, km: c.km, price: 0, postedAt: now.toISOString() } as Listing;
      const m = estimateMarket(l, pool, now);
      if (m.method !== "comparables" || !m.estimate) continue;
      used.add(c.id);
      const est = m.estimate;
      const bought = round(est * (0.76 + rnd() * 0.08), 500);
      const target = round(est * (0.96 + rnd() * 0.05), 1000) - 100;
      const boughtDays = status === "sold" ? 20 + Math.floor(rnd() * 340) : status === "bought" ? Math.floor(rnd() * 4) : status === "prep" ? 2 + Math.floor(rnd() * 18) : status === "ready" ? 6 + Math.floor(rnd() * 10) : 10 + Math.floor(rnd() * (rnd() < 0.2 ? 50 : 22));
      const soldDays = status === "sold" ? Math.max(1, boughtDays - (8 + Math.floor(rnd() * 45))) : undefined;
      out.push({
        make: c.make, model: c.model, year: c.year, km: c.km, hand: c.hand, gearbox: c.gearbox ?? "automatic", color: pick(COLORS), city: pick(CITIES),
        plate: plate(), photos: c.images.slice(0, 3), status, bought_price: bought, target_price: target,
        bought_days: boughtDays, ...(soldDays !== undefined ? { sold_days: soldDays, sold_price: target - round(rnd() * est * 0.04, 500) } : {}),
        expensive: est > 90000,
      });
      made++;
    }
  }
  writeFileSync("lib/data/demoInventory.json", JSON.stringify(out, null, 0).replace(/\},\{/g, "},\n{") + "\n");
  const makes = new Set(out.map((o) => o.make));
  console.log(out.length, "cars,", makes.size, "makes,", new Set(out.map((o) => `${o.make} ${o.model}`)).size, "models", PLAN.map(([s]) => `${s}:${out.filter((o) => o.status === s).length}`).join(" "));
})();
