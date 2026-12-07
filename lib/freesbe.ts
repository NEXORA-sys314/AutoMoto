import type { BodyType, Fuel, Listing } from "./types";
import { CATALOG } from "./data/catalog";

/**
 * Freesbe (freesbe.com), a dealer chain selling its own used cars. We read
 * only public pages allowed by its robots.txt: the sitemap and the per-make /
 * per-model listing pages, whose cars are embedded in the page (__NEXT_DATA__).
 * The internal API (/prod/usedCars/) is disallowed there and never called.
 */
const ORIGIN = () => process.env.FREESBE_BASE || "https://freesbe.com";
export const USER_AGENT = "AutoMotoBot/1.0 (+https://automoto-three.vercel.app; car-deal comparison)";

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | undefined => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : undefined);
const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const num = (v: unknown): number | undefined => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : undefined; };

async function get(url: string): Promise<string> {
  const res = await fetch(url, { headers: { "user-agent": USER_AGENT, accept: "text/html,application/xml" }, cache: "no-store" });
  if (!res.ok) throw new Error(`freesbe ${res.status} for ${url}`);
  return res.text();
}

/** Per-make and per-model listing pages, from the public sitemap. */
export async function listingPageUrls(): Promise<string[]> {
  const xml = await get(`${ORIGIN()}/sitemap.xml`);
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim())
    .filter((u) => /\/used-car-for-sale\/listings\/[a-z0-9-]+(\/[a-z0-9-]+)?\/?$/.test(u));
  return [...new Set(urls)];
}

export interface FreesbePage { cars: Obj[]; links: Map<string, string>; total: number }

/** Cars embedded in one listing page, plus each car's page URL by documentId. */
export async function fetchListingPage(url: string): Promise<FreesbePage> {
  const html = await get(url);
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return { cars: [], links: new Map(), total: 0 };
  const data = JSON.parse(m[1]) as Obj;
  const ssr = obj(obj(obj(data.props)?.pageProps)?.carsSSR);
  const cars = Array.isArray(ssr?.cars) ? (ssr!.cars as Obj[]) : [];
  const links = new Map<string, string>();
  for (const h of html.matchAll(/href="(https:\/\/freesbe\.com\/used-car-for-sale\/[^"]+--([a-z0-9]{16,40}))"/g)) links.set(h[2], h[1]);
  return { cars, links, total: Number(obj(ssr?.pagination)?.total) || cars.length };
}

/* ---------------- normalization ---------------- */

const FUEL: Record<string, Fuel> = { "בנזין": "petrol", "דיזל": "diesel", "היברידי": "hybrid", "חשמלי": "electric", "פלאג-אין": "plugin_hybrid", "היברידי נטען": "plugin_hybrid" };
const BODY: Record<string, BodyType> = { SUV: "suv", "קרוסאובר": "crossover", "משפחתי": "sedan", "סדאן": "sedan", "האצ'בק": "hatchback", "מיני": "hatchback", "סטיישן": "wagon", "מיניוואן": "minivan", "טנדר": "pickup", "קופה": "coupe" };
const slug = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function imageUrl(v: unknown): string | undefined {
  const s = str(v);
  if (!s) return undefined;
  try {
    const u = new URL(encodeURI(decodeURI(s))); // URLs contain raw Hebrew characters
    return u.protocol === "https:" ? u.toString() : undefined;
  } catch { return undefined; }
}

export function normalizeFreesbeCar(c: Obj, links: Map<string, string> = new Map()): Listing | null {
  const id = num(c.id), doc = str(c.documentId);
  if (!id || !doc || (str(c.status) && c.status !== "available")) return null;
  const spec = obj(c.usedCarSpec);
  const makeEn = str(spec?.makeNameEn);
  const modelEn = str(spec?.seriesNameEn) ?? str(spec?.modelNameEn) ?? str(c.carZoneModelName);
  const year = num(c.year);
  const price = num(c.websitePrice) ?? num(c.carPrice);
  if (!makeEn || !modelEn || !year || !price || price < 5000) return null;

  const make = makeEn === "Mercedes-Benz" ? "Mercedes" : makeEn;
  const cat = CATALOG.find((x) => x.make === make && x.model.toLowerCase() === modelEn.toLowerCase());
  const model = cat?.model ?? modelEn;
  const list = num(c.carPrice);
  const kit = Array.isArray(c.imagesKit) ? (c.imagesKit as Obj[]) : [];
  const plain = Array.isArray(c.images) ? (c.images as Obj[]) : [];
  const images = [...new Set([...kit, ...plain].map((i) => imageUrl(i.url)).filter((u): u is string => !!u))].slice(0, 20);
  const url = links.get(doc) ?? `https://freesbe.com/used-car-for-sale/${slug(makeEn)}/${slug(modelEn)}/${year}-${slug(modelEn)}--${doc}`;
  const ownership = str(c.previousCarOwnershipHand);
  const trim = str(c.carZoneFinishedLevelName);

  return {
    // The numeric id changes whenever Freesbe re-lists the car (daily); the document id stays with the car.
    id: `fz-${doc}`,
    source: "web",
    sourceHost: "freesbe.com",
    sourceUrl: url,
    title: `${make} ${model} ${year}`,
    make,
    model,
    year,
    price,
    km: num(c.kms) ?? 0,
    hand: num(c.carHand),
    fuel: FUEL[str(c.engine) ?? ""],
    gearbox: c.gir === 1 ? "automatic" : c.gir === 0 ? "manual" : undefined,
    bodyType: BODY[str(c.categories) ?? ""] ?? cat?.bodyType,
    engineCc: num(c.engineVolume),
    sellerType: "dealer",
    description: [trim, ownership ? `בעלות קודמת: ${ownership}` : undefined, "freesbe"].filter(Boolean).join(" · "),
    imageUrl: images[0],
    images: images.length > 1 ? images : undefined,
    postedAt: new Date().toISOString(),
    previousPrice: list && list > price ? list : undefined,
  };
}
