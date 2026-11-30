import fs from "node:fs";
import path from "node:path";
import type { Listing } from "./types";
import { generateSeedListings } from "./data/seed";

/**
 * Minimal JSON-file store. Swap for Postgres/Supabase when you deploy:
 * keep the same function signatures and nothing else needs to change.
 */
const FILE = path.join(process.cwd(), "data", "listings.json");

let cache: Listing[] | null = null;

function load(): Listing[] {
  if (cache) return cache;
  try {
    cache = JSON.parse(fs.readFileSync(FILE, "utf8")) as Listing[];
  } catch {
    cache = generateSeedListings();
    persist();
  }
  return cache;
}

function persist() {
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(cache, null, 2));
  } catch {
    // Read-only filesystems (e.g. serverless): keep in memory only.
  }
}

export function allListings(): Listing[] {
  return load();
}

export function getListing(id: string): Listing | undefined {
  return load().find((l) => l.id === id);
}

/** Insert or update by id; also de-duplicates the same car posted in several places. */
export function upsertListings(items: Listing[]): { added: number; updated: number; duplicates: number } {
  const list = load();
  let added = 0, updated = 0, duplicates = 0;
  for (const item of items) {
    const byId = list.findIndex((l) => l.id === item.id);
    if (byId >= 0) {
      list[byId] = { ...list[byId], ...item };
      updated++;
      continue;
    }
    const dup = list.find((l) => isLikelySameCar(l, item));
    if (dup) {
      duplicates++;
      continue;
    }
    list.push(item);
    added++;
  }
  persist();
  return { added, updated, duplicates };
}

/** Same car cross-posted on Yad2 + a WhatsApp group + Marketplace is common. */
export function isLikelySameCar(a: Listing, b: Listing): boolean {
  return (
    a.make.toLowerCase() === b.make.toLowerCase() &&
    a.model.toLowerCase() === b.model.toLowerCase() &&
    a.year === b.year &&
    Math.abs(a.km - b.km) <= 2000 &&
    Math.abs(a.price - b.price) / Math.max(a.price, 1) <= 0.05 &&
    (!a.city || !b.city || a.city.toLowerCase() === b.city.toLowerCase())
  );
}
