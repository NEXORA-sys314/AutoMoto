import type { Listing } from "./types";
import { getPool } from "./pool";
import { slug } from "./site";

/** Real listings only (no demo cars, no personal imports) for indexable pages. */
export async function publicPool(): Promise<Listing[]> {
  return (await getPool({ includeDemo: false })).filter((l) => !l.id.startsWith("demo-") && !l.id.startsWith("mine-"));
}

export interface MakeGroup { make: string; count: number; models: { model: string; count: number; avg: number; min: number }[] }

export function groupByMake(pool: Listing[]): MakeGroup[] {
  const by = new Map<string, Map<string, number[]>>();
  for (const l of pool) {
    const m = by.get(l.make) ?? new Map<string, number[]>();
    const prices = m.get(l.model) ?? [];
    prices.push(l.price); m.set(l.model, prices); by.set(l.make, m);
  }
  return [...by.entries()].map(([make, models]) => ({
    make,
    count: [...models.values()].reduce((n, p) => n + p.length, 0),
    models: [...models.entries()].map(([model, p]) => ({ model, count: p.length, avg: Math.round(p.reduce((a, b) => a + b, 0) / p.length), min: Math.min(...p) }))
      .sort((a, b) => b.count - a.count),
  })).sort((a, b) => b.count - a.count);
}

export const findMake = (groups: MakeGroup[], s: string) => groups.find((g) => slug(g.make) === decodeURIComponent(s).toLowerCase());
