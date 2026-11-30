import { z } from "zod";
import type { Listing } from "./types";

/**
 * Listings the user imported for personal use. They live only in the user's
 * browser (localStorage) and are sent along with each request so search and
 * chat can include them. The server never stores or publishes them.
 */
export const MAX_PERSONAL = 300;

const PersonalListing = z.object({
  id: z.string().regex(/^mine-[a-z0-9-]+$/).max(40),
  source: z.enum(["yad2", "facebook", "whatsapp", "telegram", "web", "manual"]),
  sourceHost: z.string().max(80).optional(),
  imageUrl: z.string().url().startsWith("https://").max(1000).optional(),
  images: z.array(z.string().url().startsWith("https://").max(1000)).max(20).optional(),
  sourceUrl: z.string().url().max(500).optional(),
  title: z.string().max(120),
  make: z.string().max(40),
  model: z.string().max(60),
  year: z.number().int().min(1980).max(2030),
  price: z.number().min(0).max(5_000_000),
  km: z.number().min(0).max(2_000_000),
  hand: z.number().int().min(0).max(20).optional(),
  fuel: z.enum(["petrol", "diesel", "hybrid", "plugin_hybrid", "electric"]).optional(),
  gearbox: z.enum(["automatic", "manual"]).optional(),
  bodyType: z.enum(["hatchback", "sedan", "suv", "crossover", "wagon", "minivan", "pickup", "coupe"]).optional(),
  city: z.string().max(60).optional(),
  sellerType: z.enum(["private", "dealer"]).optional(),
  description: z.string().max(400).optional(),
  postedAt: z.string().max(40),
});

/** Validate whatever the client sent; silently drop anything malformed. */
export function parsePersonal(input: unknown): Listing[] {
  if (!Array.isArray(input)) return [];
  const out: Listing[] = [];
  for (const item of input.slice(0, MAX_PERSONAL)) {
    const r = PersonalListing.safeParse(item);
    if (r.success) out.push(r.data as Listing);
  }
  return out;
}

export const isPersonal = (l: Pick<Listing, "id">) => l.id.startsWith("mine-");
