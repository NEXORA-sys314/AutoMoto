import type { BodyType, Listing } from "./types";
import { CATALOG } from "./data/catalog";
import { hebrewMakeModel } from "./yad2api";
import { USER_AGENT } from "./freesbe";

/**
 * Carwiz (carwiz.co.il): used cars from agencies and dealer lots. We read only
 * public pages allowed by its robots.txt: the make/model search sitemap and the
 * search result pages, whose cars are embedded in the page (__NEXT_DATA__).
 */
const ORIGIN = () => process.env.CARWIZ_BASE || "https://carwiz.co.il";
const IMG = "https://images.carwiz.co.il/date/tr:w-1000/media/";

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | undefined => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : undefined);
const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const num = (v: unknown): number | undefined => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : undefined; };

async function get(url: string): Promise<string> {
  const res = await fetch(url, { headers: { "user-agent": USER_AGENT, accept: "text/html,application/xml" }, cache: "no-store" });
  if (!res.ok) throw new Error(`carwiz ${res.status} for ${url}`);
  return res.text();
}

/** Make/model search pages (cars only, not trucks) from the public sitemap. */
export async function carwizPageUrls(): Promise<string[]> {
  const xml = await get(`${ORIGIN()}/sitemaps/sitemap_search-makes-models.xml`);
  return [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim()).filter((u) => u.includes("/used-cars/")))];
}

export interface CarwizPage { posts: Obj[]; morePages: string[] }

/** Cars on one search page, plus the URLs of that search's further pages (from the pager). */
export async function fetchCarwizPage(url: string): Promise<CarwizPage> {
  const html = await get(url);
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return { posts: [], morePages: [] };
  const data = JSON.parse(m[1]) as Obj;
  const rp = obj(obj(obj(data.props)?.pageProps)?.resultsPage);
  const posts = Array.isArray(rp?.posts) ? (rp!.posts as Obj[]) : [];
  let morePages: string[] = [];
  if (!/[?&]page=\d+/.test(url)) {
    const nums = [...html.matchAll(/href="[^"]*\?page=(\d+)"/g)].map((x) => Number(x[1])).filter((n) => n > 1 && n <= 60);
    const max = nums.length ? Math.max(...nums) : 1;
    morePages = Array.from({ length: max - 1 }, (_, i) => `${url}?page=${i + 2}`);
  }
  return { posts, morePages };
}

const BODY: Record<string, BodyType> = { "משפחתיות": "sedan", "פנאי שטח": "suv", "ג'יפונים": "suv", "קרוסאוברים": "crossover", "מיניוואנים": "minivan", "קטנות": "hatchback", "מנהלים": "sedan", "יוקרה": "sedan", "ספורט": "coupe", "סטיישן": "wagon", "טנדרים": "pickup" };

export function normalizeCarwizPost(p: Obj): Listing | null {
  const id = str(p.carId);
  if (!id || !/^[0-9a-f-]{20,40}$/i.test(id) || p.isTruck === true) return null;
  const { make, model } = hebrewMakeModel(str(p.manufacture), str(p.model));
  const year = num(p.year), price = num(p.price);
  if (!make || !model || !year || !price || price < 5000) return null;
  const cat = CATALOG.find((c) => c.make === make && c.model === model);
  const images = (Array.isArray(p.images) ? (p.images as Obj[]) : [])
    .filter((i) => i.isImage !== false && i.isVideo !== true)
    .map((i) => str(i.originalUrl) ?? (str(i.fileName) && /^[\w-]+\.(jpe?g|png|webp)$/i.test(str(i.fileName)!) ? IMG + str(i.fileName) : undefined))
    .filter((u): u is string => !!u && u.startsWith("https://"))
    .slice(0, 20);
  const link = str(p.link);
  const diff = num(p.priceDifference);
  const trim = str(p.finishLevel);
  return {
    id: `cw-${id.toLowerCase()}`,
    source: "web",
    sourceHost: "carwiz.co.il",
    sourceUrl: link && link.startsWith("/used-cars/") ? `https://carwiz.co.il${link}` : `https://carwiz.co.il/used-cars/${id}`,
    title: `${make} ${model} ${year}`,
    make,
    model,
    year,
    price,
    km: num(p.kilometrage) ?? 0,
    hand: num(p.hand),
    bodyType: BODY[str(p.category) ?? ""] ?? cat?.bodyType,
    city: str(p.city),
    sellerType: "dealer",
    description: [trim, p.parallelImport === true ? "יבוא מקביל" : undefined, "carwiz"].filter(Boolean).join(" · "),
    imageUrl: images[0],
    images: images.length > 1 ? images : undefined,
    postedAt: new Date().toISOString(),
    previousPrice: p.hasDiscount === true && diff ? price + diff : undefined,
    fuel: cat?.fuel,
  };
}
