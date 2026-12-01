import type { Fuel, Listing } from "./types";
import { CATALOG, MAKE_ALIASES } from "./data/catalog";

/**
 * Client for the Happy Endpoint Yad2 API on RapidAPI (yad21.p.rapidapi.com).
 * Docs: https://documenter.getpostman.com/view/56555678/2sBYHYtdGP
 *
 * Privacy: seller fields (`customer`, `searchText`, phone numbers, names) are
 * never read or stored. Buyers contact sellers through the original Yad2 ad.
 */
const HOST = "yad21.p.rapidapi.com";

export const yad2ApiEnabled = () => Boolean(process.env.RAPIDAPI_KEY);

export interface Yad2SearchParams {
  vertical?: "cars";
  yearMin?: number;
  yearMax?: number;
  page?: number;
}

export interface Yad2SearchResult {
  ads: Record<string, unknown>[];
  total: number;
  totalPages: number;
}

export class Yad2ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function searchVehicles(p: Yad2SearchParams): Promise<Yad2SearchResult> {
  const q = new URLSearchParams({ vertical: p.vertical ?? "cars", page: String(p.page ?? 1) });
  if (p.yearMin) q.set("yearMin", String(p.yearMin));
  if (p.yearMax) q.set("yearMax", String(p.yearMax));
  const base = process.env.YAD2_API_BASE || `https://${HOST}`; // override only for local tests
  const res = await fetch(`${base}/vehicles-search?${q}`, {
    headers: { "x-rapidapi-key": process.env.RAPIDAPI_KEY!, "x-rapidapi-host": HOST },
    cache: "no-store",
  });
  if (!res.ok) throw new Yad2ApiError(res.status, `vehicles-search ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const body = (await res.json()) as { success?: boolean; data?: { ads?: unknown[]; pagination?: { total?: number; totalPages?: number } } };
  const ads = Array.isArray(body.data?.ads) ? (body.data!.ads as Record<string, unknown>[]) : [];
  return { ads, total: Number(body.data?.pagination?.total) || 0, totalPages: Number(body.data?.pagination?.totalPages) || 0 };
}

/* ---------------- normalization ---------------- */

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | undefined => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : undefined);
const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const num = (v: unknown): number | undefined => { const n = typeof v === "string" ? Number(v.replace(/[^\d.]/g, "")) : Number(v); return Number.isFinite(n) && n > 0 ? n : undefined; };
const text = (v: unknown) => str(obj(v)?.text);
const textEng = (v: unknown) => str(obj(v)?.textEng);

const KNOWN_MAKES = [...new Set(CATALOG.map((c) => c.make))];

function normalizeMake(m: unknown): string | undefined {
  const eng = textEng(m);
  if (eng) return KNOWN_MAKES.find((k) => k.toLowerCase() === eng.toLowerCase()) ?? eng;
  const he = text(m);
  if (!he) return undefined;
  return MAKE_ALIASES[he] ?? MAKE_ALIASES[he.replace(/['׳]/g, "'")] ?? he;
}

/** Hebrew (or English) make and model names -> the catalog's names where known. */
export function hebrewMakeModel(make?: string, model?: string): { make?: string; model?: string } {
  const mk = normalizeMake({ text: make });
  return { make: mk, model: normalizeModel(mk, model) };
}

/** Map a Hebrew or English model name to the catalog's model name when we know it. */
function normalizeModel(make: string | undefined, model: string | undefined): string | undefined {
  if (!model) return undefined;
  const m = model.trim().toLowerCase();
  const hit = CATALOG.find((c) => (!make || c.make === make) && (c.model.toLowerCase() === m || (c.aliases ?? []).some((a) => a.toLowerCase() === m)));
  return hit?.model ?? model.trim();
}

function normalizeFuel(e: unknown): Fuel | undefined {
  const s = `${text(e) ?? ""} ${textEng(e) ?? ""}`.toLowerCase();
  if (/plug|נטען|פלאג/.test(s)) return "plugin_hybrid";
  if (/hybrid|היבריד/.test(s)) return "hybrid";
  if (/electric|חשמל/.test(s)) return "electric";
  if (/diesel|דיזל|טורבו דיזל/.test(s)) return "diesel";
  if (/petrol|gasoline|בנזין/.test(s)) return "petrol";
  return undefined;
}

function gearboxFrom(subModel: string | undefined, gear: unknown): Listing["gearbox"] {
  const s = `${subModel ?? ""} ${text(gear) ?? ""}`.toLowerCase();
  if (/אוט|automatic|\bat\b|רובוטי|cvt|dsg/.test(s)) return "automatic";
  if (/ידני|manual/.test(s)) return "manual";
  return undefined;
}

function allImages(cover: unknown, rest: unknown[]): string[] | undefined {
  const urls = [cover, ...rest].map(httpsUrl).filter((u): u is string => !!u);
  const unique = [...new Set(urls)].slice(0, 20);
  return unique.length > 1 ? unique : undefined;
}

function firstYear(ad: Obj): number | undefined {
  const dates = obj(ad.vehicleDates);
  for (const v of [ad.year, ad.yearOfProduction, ad.productionYear, dates?.yearOfProduction, text(ad.year)]) {
    const n = num(v);
    if (n && n >= 1980 && n <= new Date().getFullYear() + 1) return Math.round(n);
  }
  return undefined;
}

function httpsUrl(v: unknown): string | undefined {
  const s = str(v);
  if (!s) return undefined;
  try { const u = new URL(s); return u.protocol === "https:" ? u.toString() : undefined; } catch { return undefined; }
}

/**
 * Convert one /vehicles-search row into a Listing. `yearHint` is the year the
 * row was searched with (we sweep one production year at a time), used when
 * the row itself has no year field.
 */
export function normalizeYad2Ad(ad: Obj, yearHint?: number): Listing | null {
  const token = str(ad.token);
  const price = num(ad.price);
  const make = normalizeMake(ad.manufacturer);
  const model = normalizeModel(make, text(ad.model));
  const year = firstYear(ad) ?? yearHint;
  // Under 5,000 ILS is a monthly payment or a placeholder, not a car's asking price.
  if (!token || !/^[a-z0-9]{4,20}$/i.test(token) || !price || price < 5000 || !make || !model || !year) return null;

  const subModel = text(ad.subModel);
  const address = obj(ad.address);
  const area = text(address?.area);
  const rawCity = text(address?.city) ?? (area && area !== "כל הארץ" ? area : undefined);
  const city = rawCity?.replace(/^אזור\s+/, "").replace(/\s+והסביבה$/, "");
  const meta = obj(ad.metaData);
  const images = Array.isArray(meta?.images) ? (meta!.images as unknown[]) : [];
  const cat = CATALOG.find((c) => c.make === make && c.model.toLowerCase() === model.toLowerCase());
  const dates = obj(ad.dates);
  const created = str(dates?.createdAt) ?? str(ad.createdAt);
  const before = num(ad.priceBeforeTag);
  const handId = num(obj(ad.hand)?.id);

  return {
    id: `y2-${token.toLowerCase()}`,
    source: "yad2",
    sourceUrl: `https://www.yad2.co.il/vehicles/item/${token}`,
    sourceHost: "yad2.co.il",
    title: `${make} ${model} ${year}`,
    make,
    model,
    year,
    price,
    km: num(ad.km) ?? 0,
    hand: handId && handId < 20 ? handId : undefined,
    fuel: normalizeFuel(ad.engineType),
    gearbox: gearboxFrom(subModel, ad.gearBox),
    bodyType: cat?.bodyType,
    engineCc: num(ad.engineVolume),
    city,
    sellerType: ad.adType === "commercial" ? "dealer" : ad.adType === "private" ? "private" : undefined,
    description: subModel,
    imageUrl: httpsUrl(meta?.coverImage) ?? httpsUrl(images[0]),
    images: allImages(meta?.coverImage, images),
    postedAt: created && !Number.isNaN(Date.parse(created)) ? new Date(created).toISOString() : new Date().toISOString(),
    previousPrice: before && before > price ? before : undefined,
  };
}

/* ---------------- diagnostics ---------------- */

const PERSONAL_KEYS = /customer|contact|phone|searchtext|email|merchant|user|seller|actor|profile|owner_name|^name$/i;

/**
 * Describe the structure of a raw API row for debugging: keys, value types and
 * a few non-personal values (ids, prices, years). Seller fields are dropped.
 */
export function describeRow(v: unknown, depth = 0): unknown {
  if (depth > 3) return typeof v;
  if (Array.isArray(v)) return v.length ? [describeRow(v[0], depth + 1), `(${v.length} items)`] : [];
  if (v && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v as Obj)) {
      if (PERSONAL_KEYS.test(k)) { out[k] = "[removed]"; continue; }
      out[k] = describeRow(val, depth + 1);
    }
    return out;
  }
  if (typeof v === "number" || typeof v === "boolean") return v;
  if (typeof v === "string") return /^https?:/.test(v) ? "url" : v.length <= 40 ? v : `string(${v.length})`;
  return v === null ? null : typeof v;
}

/** One search page, returned as structure only, for checking the live format. */
export async function debugSearch(year: number) {
  const base = process.env.YAD2_API_BASE || `https://${HOST}`;
  const q = new URLSearchParams({ vertical: "cars", page: "1", yearMin: String(year), yearMax: String(year) });
  const res = await fetch(`${base}/vehicles-search?${q}`, {
    headers: { "x-rapidapi-key": process.env.RAPIDAPI_KEY!, "x-rapidapi-host": HOST }, cache: "no-store",
  });
  const raw = await res.text();
  let json: unknown = null;
  try { json = JSON.parse(raw); } catch { /* not JSON */ }
  const data = obj(obj(json)?.data);
  const firstArrayKey = data ? Object.keys(data).find((k) => Array.isArray(data[k]) && (data[k] as unknown[]).length) : undefined;
  const rows = firstArrayKey ? (data![firstArrayKey] as Obj[]) : [];
  return {
    status: res.status,
    topLevelKeys: json && typeof json === "object" ? Object.keys(json as Obj) : `non-JSON: ${raw.slice(0, 120)}`,
    dataKeys: data ? Object.fromEntries(Object.entries(data).map(([k, v]) => [k, Array.isArray(v) ? `array(${v.length})` : describeRow(v)])) : null,
    firstRow: rows[0] ? describeRow(rows[0]) : null,
    normalized: rows.slice(0, 3).map((r) => normalizeYad2Ad(r, year)),
  };
}
