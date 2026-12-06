import type { Listing, MarketEstimate } from "./types";
import { findCatalogModel } from "./data/catalog";
import { canonKey, canonMake, canonModel, prevOwnershipOf, trimOf } from "./carNames";
import { newPriceFor } from "./priceList";

/**
 * Market value of a used car, read from the cars for sale right now.
 *
 * 1. Names are unified (Hebrew/English, spacing, fuel words) so "קשקאי" and "Qashqai" are one model.
 * 2. New cars (no mileage, this or last model year) and the same car listed on two sites are left out
 *    of the comparables: they would pull used prices up or count one car twice.
 * 3. How price falls with age, mileage, owners and a rental/lease past is learned from all listings,
 *    then per model where there are enough of them (a Picanto and a Land Cruiser age differently).
 * 4. Each comparable is moved to the target's year, mileage and owners with those rates; the closest
 *    ones (same trim, fuel, year and mileage) count most, outliers are dropped and the weighted
 *    median is the estimate.
 * Backtested on 20k live listings: see docs/MARKET_RESEARCH.md.
 */

const KM_PER_YEAR = 15000;

interface Car {
  l: Listing; key: string; year: number; km: number; kmKnown: boolean; hand: number;
  fuel?: string; trim?: string; lease: number; rental: number; y: number; isNew: boolean; dupOf?: string;
}
interface Group { cars: Car[]; b: number[]; a: number }
/** log(used price / new list price) = a + b·features, learned from listings whose model is in the price list. */
interface FromNew { a: number; b: number[]; spread: number; byMake: Map<string, number> }
interface Index { groups: Map<string, Group>; byId: Map<string, Car>; global: number[]; fromNew: FromNew; memo: Map<string, MarketEstimate> }

// Feature vector: age (years), mileage (10k km), extra owners, ex-lease, ex-rental.
const NF = 5;
function feats(c: Pick<Car, "year" | "km" | "kmKnown" | "hand" | "lease" | "rental">, nowYear: number): number[] {
  const age = Math.max(0, nowYear - c.year);
  const km = c.kmKnown ? c.km : age * KM_PER_YEAR;
  return [age, km / 10000, Math.max(0, c.hand - 1), c.lease, c.rental];
}

function fuelOf(l: Listing): string | undefined {
  if (l.fuel) return l.fuel === "plugin_hybrid" ? "phev" : l.fuel;
  const m = l.model?.toLowerCase() ?? "";
  if (/\bphev\b|plug/.test(m)) return "phev";
  if (/\bhev\b|hybrid/.test(m)) return "hybrid";
  if (/\b(bev|ev)\b/.test(m)) return "electric";
  return undefined;
}

function prepare(l: Listing, nowYear: number): Car {
  const own = prevOwnershipOf(l);
  return {
    l, key: canonKey(l), year: l.year, km: l.km, kmKnown: l.km > 500, hand: l.hand ?? 1, fuel: fuelOf(l), trim: trimOf(l),
    lease: own === "lease" ? 1 : 0, rental: own === "rental" ? 1 : 0, y: Math.log(l.price),
    // A dealer listing with no mileage for this or last model year is a new car, not a used one.
    isNew: l.km <= 500 && l.year >= nowYear - 1,
  };
}

/** Solve A x = b (small, symmetric positive definite) by Gaussian elimination. */
function solve(A: number[][], b: number[]): number[] {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]];
    if (Math.abs(M[i][i]) < 1e-12) continue;
    for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c]; }
  }
  return M.map((r, i) => (Math.abs(r[i]) < 1e-12 ? 0 : r[n] / r[i]));
}

/** Within-model least squares: X'X and X'y on features centred on each model's mean. */
function moments(cars: Car[], nowYear: number) {
  const X = cars.map((c) => feats(c, nowYear));
  const mx = Array.from({ length: NF }, (_, j) => X.reduce((s, x) => s + x[j], 0) / X.length);
  const my = cars.reduce((s, c) => s + c.y, 0) / cars.length;
  const XtX = Array.from({ length: NF }, () => new Array(NF).fill(0)), Xty = new Array(NF).fill(0);
  X.forEach((x, i) => {
    const d = x.map((v, j) => v - mx[j]), dy = cars[i].y - my;
    for (let a = 0; a < NF; a++) { Xty[a] += d[a] * dy; for (let b = 0; b < NF; b++) XtX[a][b] += d[a] * d[b]; }
  });
  return { XtX, Xty, mx, my };
}

// Sensible priors where the data is thin: ~12%/year, ~1.5% per 10k km, ~3% per extra owner.
const PRIOR = [-0.12, -0.015, -0.03, -0.02, -0.04];
const PRIOR_W = 40; // pseudo-cars behind each per-model rate

const indexes = new WeakMap<Listing[], Map<number, Index>>();

function buildIndex(pool: Listing[], nowYear: number): Index {
  const byId = new Map<string, Car>(), groups = new Map<string, Group>();
  const seen = new Map<string, Car>();
  const cars = pool.filter((l) => l.price > 0 && l.year > 1980).map((l) => prepare(l, nowYear));
  // Real listings first so a demo car never stands in for a real one.
  cars.sort((a, b) => Number(a.l.id.startsWith("demo-")) - Number(b.l.id.startsWith("demo-")));
  for (const c of cars) {
    byId.set(c.l.id, c);
    if (c.kmKnown) {
      // The same car on two sites: same model, year and mileage, price within 5%.
      const sig = `${c.key}|${c.year}|${c.km}`, prev = seen.get(sig);
      if (prev && Math.abs(prev.y - c.y) < 0.05) c.dupOf = prev.l.id; else seen.set(sig, c);
    }
    const g = groups.get(c.key);
    if (g) g.cars.push(c); else groups.set(c.key, { cars: [c], b: PRIOR, a: 0 });
  }
  // Global rates from every model with a few used, real cars.
  const used = (g: Group) => g.cars.filter((c) => !c.isNew && !c.dupOf && !c.l.id.startsWith("demo-"));
  const A = Array.from({ length: NF }, () => new Array(NF).fill(0)), B = new Array(NF).fill(0);
  for (const g of groups.values()) {
    const u = used(g);
    if (u.length < 3) continue;
    const m = moments(u, nowYear);
    for (let i = 0; i < NF; i++) { B[i] += m.Xty[i]; for (let j = 0; j < NF; j++) A[i][j] += m.XtX[i][j]; }
  }
  const tot = A[0][0] > 0 ? A : null;
  const global = tot ? solve(A.map((r, i) => r.map((v, j) => v + (i === j ? PRIOR_W * 4 : 0))), B.map((v, i) => v + PRIOR_W * 4 * PRIOR[i])) : PRIOR;
  // Per-model rates, pulled towards the global ones (ridge with PRIOR_W pseudo-observations).
  for (const g of groups.values()) {
    let u = used(g);
    if (u.length < 3) u = g.cars.filter((c) => !c.isNew && !c.dupOf);
    if (u.length < 2) { g.b = global; g.a = u.length ? u[0].y - dot(global, feats(u[0], nowYear)) : 0; continue; }
    const m = moments(u, nowYear);
    const n = u.length, lam = PRIOR_W;
    const scale = m.XtX.map((r, i) => Math.max(r[i] / n, 0.05));
    const b = solve(m.XtX.map((r, i) => r.map((v, j) => v + (i === j ? lam * scale[i] : 0))), m.Xty.map((v, i) => v + lam * scale[i] * global[i]));
    // Cars don't get dearer with age, mileage or owners.
    g.b = b.map((v, i) => (i < 3 ? Math.min(v, 0) : v));
    g.a = m.my - dot(g.b, m.mx);
  }
  return { groups, byId, global, fromNew: fitFromNew(groups, used, global, nowYear), memo: new Map() };
}
/**
 * How a used car's price relates to its price when new: the share of the list price it keeps, by age,
 * mileage, owners and lease/rental past. Fitted on every real used listing whose model and year are in
 * the price list, so a model with no cars for sale can still be valued from its list price.
 */
function fitFromNew(groups: Map<string, Group>, used: (g: Group) => Car[], global: number[], nowYear: number): FromNew {
  const pts: { x: number[]; z: number; make: string }[] = [];
  for (const g of groups.values()) for (const c of used(g)) {
    const np = newPriceFor(c.l.make, c.l.model, c.year);
    if (np && np.year === c.year) pts.push({ x: feats(c, nowYear), z: c.y - Math.log(np.price), make: canonMake(c.l.make) });
  }
  if (pts.length < 200) return { a: -0.15, b: global, spread: 0.2, byMake: new Map() };
  // Ridge regression with an intercept, pulled towards the market-wide rates.
  const n = NF + 1, A = Array.from({ length: n }, () => new Array(n).fill(0)), B = new Array(n).fill(0);
  for (const p of pts) {
    const x = [1, ...p.x];
    for (let i = 0; i < n; i++) { B[i] += x[i] * p.z; for (let j = 0; j < n; j++) A[i][j] += x[i] * x[j]; }
  }
  for (let i = 1; i < n; i++) { A[i][i] += PRIOR_W * 4; B[i] += PRIOR_W * 4 * global[i - 1]; }
  const w = solve(A, B), b = w.slice(1).map((v, i) => (i < 3 ? Math.min(v, 0) : v));
  // Some makes keep their value better than others: each make's average gap, shrunk towards zero.
  const sum = new Map<string, [number, number]>();
  for (const p of pts) { const r = p.z - w[0] - dot(b, p.x), e = sum.get(p.make) ?? [0, 0]; sum.set(p.make, [e[0] + r, e[1] + 1]); }
  const byMake = new Map([...sum.entries()].map(([m, [t, n]]) => [m, t / (n + 30)]));
  const res = pts.map((p) => Math.abs(p.z - w[0] - dot(b, p.x) - (byMake.get(p.make) ?? 0))).sort((x, y) => x - y);
  return { a: w[0], b, spread: Math.max(0.08, res[Math.floor(res.length / 2)] * 1.4826), byMake };
}

const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0);

function indexFor(pool: Listing[], nowYear: number): Index {
  let byYear = indexes.get(pool);
  if (!byYear) { byYear = new Map(); indexes.set(pool, byYear); }
  let idx = byYear.get(nowYear);
  if (!idx) { idx = buildIndex(pool, nowYear); byYear.set(nowYear, idx); }
  return idx;
}

function wQuantile(xs: { v: number; w: number }[], q: number): number {
  const s = [...xs].sort((a, b) => a.v - b.v), tot = s.reduce((t, x) => t + x.w, 0);
  let acc = 0;
  for (const x of s) { acc += x.w; if (acc >= q * tot) return x.v; }
  return s[s.length - 1].v;
}

export function estimateMarket(target: Listing, pool: Listing[], now = new Date()): MarketEstimate {
  const nowYear = now.getFullYear();
  const idx = indexFor(pool, nowYear);
  // Listings in the pool are valued once per pool (the pool is cached for a few minutes).
  const inPool = idx.byId.get(target.id)?.l === target;
  const hit = inPool ? idx.memo.get(target.id) : undefined;
  if (hit) return hit;
  const m = estimate(target, idx, nowYear);
  if (inPool) idx.memo.set(target.id, m);
  return m;
}

function estimate(target: Listing, idx: Index, nowYear: number): MarketEstimate {
  const t = idx.byId.get(target.id) ?? prepare(target, nowYear);
  const g = idx.groups.get(t.key);
  const xt = feats(t, nowYear);
  const sameCar = (c: Car) => c.l.id === target.id || c.dupOf === target.id || (t.dupOf && (c.l.id === t.dupOf || c.dupOf === t.dupOf));
  const near = (g?.cars ?? []).filter((c) => !sameCar(c) && c.isNew === t.isNew && !c.dupOf && Math.abs(c.year - t.year) <= 3);
  const real = near.filter((c) => !c.l.id.startsWith("demo-"));
  const comps = real.length >= 3 ? real : near;

  if (g && comps.length >= 3) {
    const pts = comps.map((c) => {
      const v = c.y + dot(g.b, xt.map((x, i) => x - feats(c, nowYear)[i]));
      let w = Math.exp(-Math.abs(c.year - t.year) / 1.5);
      if (c.kmKnown && t.kmKnown) w *= Math.exp(-Math.abs(c.km - t.km) / 60000);
      if (c.fuel && t.fuel && c.fuel !== t.fuel) w *= 0.15;
      if (c.l.engineCc && target.engineCc && Math.abs(c.l.engineCc - target.engineCc) > 150) w *= 0.4;
      if (c.trim && t.trim) w *= c.trim === t.trim ? 5 : 0.6;
      return { v, w };
    });
    // Drop outliers: more than 3 robust standard deviations from the weighted median.
    const med = wQuantile(pts, 0.5);
    const mad = wQuantile(pts.map((p) => ({ v: Math.abs(p.v - med), w: p.w })), 0.5);
    const lim = Math.max(0.1, 3 * 1.4826 * mad);
    const kept = pts.filter((p) => Math.abs(p.v - med) <= lim);
    const center = wQuantile(kept, 0.5);
    const est = Math.exp(center);
    const wSum = kept.reduce((s, p) => s + p.w, 0), wSq = kept.reduce((s, p) => s + p.w * p.w, 0);
    const nEff = wSum * wSum / wSq;
    const spread = wQuantile(kept.map((p) => ({ v: Math.abs(p.v - center), w: p.w })), 0.5) * 1.4826;
    // 0..1: many close comparables that agree with each other.
    const confidence = Math.max(0, Math.min(1, (1 - Math.exp(-nEff / 4)) * (1 - Math.min(1, spread / 0.25))));
    const band = Math.max(0.05, spread);
    return {
      estimate: Math.round(est),
      low: Math.round(est * Math.exp(-band)),
      high: Math.round(est * Math.exp(band)),
      comparables: kept.length,
      method: "comparables",
      confidence: Math.round(confidence * 100) / 100,
      // Cheapest believable ask: the bottom 3% of the adjusted comparables, kept between 70% and 80% of the estimate.
      // Below it a listing is suspicious (fault, accident, a down payment posted as the price, bait).
      floor: Math.round(Math.max(est * 0.7, Math.min(est * 0.8, Math.exp(wQuantile(kept, 0.03))))),
    };
  }

  // Too few comparables: the model's own depreciation line when it rests on a few cars, else the
  // official new price aged at market rates, else a line through one or two cars, else the catalogue.
  const others = (g?.cars ?? []).filter((c) => !sameCar(c) && !c.isNew);
  const lineFrom = (n: number) => g && others.length >= n;
  if (lineFrom(3)) {
    const est = Math.exp(g!.a + dot(g!.b, xt));
    return { estimate: Math.round(est), low: Math.round(est * 0.88), high: Math.round(est * 1.12), comparables: comps.length, method: "depreciation", confidence: 0.2, floor: Math.round(est * 0.8) };
  }
  const np = newPriceFor(target.make, target.model, target.year);
  if (np) {
    const f = idx.fromNew, est = np.price * Math.exp(f.a + dot(f.b, xt) + (f.byMake.get(canonMake(target.make)) ?? 0)), band = Math.min(0.25, f.spread);
    return {
      estimate: Math.round(est), low: Math.round(est * Math.exp(-band)), high: Math.round(est * Math.exp(band)),
      comparables: comps.length, method: "pricelist", confidence: 0.15, floor: Math.round(est * 0.8),
      newPrice: np.price, newPriceYear: np.year,
    };
  }
  if (lineFrom(1)) {
    const est = Math.exp(g!.a + dot(g!.b, xt));
    return { estimate: Math.round(est), low: Math.round(est * 0.85), high: Math.round(est * 1.15), comparables: comps.length, method: "depreciation", confidence: 0.1, floor: Math.round(est * 0.8) };
  }
  const cat = findCatalogModel(target.make, target.model) ?? findCatalogModel(target.make, canonModel(target.make, target.model));
  const newPrice = cat?.newPrice ?? target.price * Math.exp(-dot(idx.global, xt)); // unknown model: assume the ask is fair
  const est = newPrice * Math.exp(dot(idx.global, xt));
  return {
    estimate: Math.round(est), low: Math.round(est * 0.88), high: Math.round(est * 1.12),
    comparables: comps.length, method: "depreciation", confidence: cat ? 0.15 : 0, floor: Math.round(est * 0.8),
  };
}

/** Same model (unified names) and year ±2, for supply and time-on-market. */
export function sameModel(a: { make: string; model: string }, b: { make: string; model: string }): boolean {
  return canonKey(a) === canonKey(b);
}
