import type { Fuel, Listing } from "./types";
import { CATALOG, MAKE_ALIASES } from "./data/catalog";
import { describeRow } from "./yad2api";

/**
 * Facebook Marketplace vehicle listings via SocialAPIs (api.socialapis.io).
 * Docs: https://socialapis.io/api-sources/marketplace-vehicles
 *
 * Privacy: seller information is never read or stored. Buyers contact the
 * seller through the original Marketplace listing.
 */
const BASE = () => process.env.SOCIALAPIS_BASE || "https://api.socialapis.io";
export const fbApiEnabled = () => Boolean(process.env.SOCIALAPIS_TOKEN);

export interface FbSearchParams { lat: number; lng: number; radiusKm: number; cursor?: string }
export interface FbSearchResult { items: Record<string, unknown>[]; endCursor?: string; hasNext: boolean }

export class FbApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | undefined => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : undefined);
const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : undefined);
const num = (v: unknown): number | undefined => {
  const n = typeof v === "string" ? Number(v.replace(/[^\d.]/g, "")) : Number(v);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};
/** First defined value among dotted paths, e.g. "price.amount". */
function pick(o: Obj, ...paths: string[]): unknown {
  for (const p of paths) {
    let cur: unknown = o;
    for (const k of p.split(".")) cur = Array.isArray(cur) && /^\d+$/.test(k) ? cur[Number(k)] : obj(cur)?.[k];
    if (cur !== undefined && cur !== null && cur !== "") return cur;
  }
  return undefined;
}

function query(p: FbSearchParams) {
  const q = new URLSearchParams({
    filter_location_latitude: String(p.lat),
    filter_location_longitude: String(p.lng),
    filter_radius_km: String(p.radiusKm),
    sort_by: "CREATION_TIME_DESCEND",
  });
  if (p.cursor) q.set("end_cursor", p.cursor);
  return q;
}

async function call(p: FbSearchParams): Promise<unknown> {
  const res = await fetch(`${BASE()}/facebook/marketplace/vehicles?${query(p)}`, {
    headers: { "x-api-token": process.env.SOCIALAPIS_TOKEN!, "content-type": "application/json" },
    cache: "no-store",
  });
  if (!res.ok) throw new FbApiError(res.status, `marketplace/vehicles ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

/** The listings array: the first non-empty array of objects under `data`. */
function findItems(data: Obj | undefined): Obj[] {
  if (!data) return [];
  for (const k of ["listings", "results", "items", "vehicles", "edges", "data"]) {
    const v = data[k];
    if (Array.isArray(v) && v.length) return v.map((x) => obj(obj(x)?.node) ?? obj(x) ?? {}) as Obj[];
  }
  for (const v of Object.values(data)) if (Array.isArray(v) && v.length && obj(v[0])) return v as Obj[];
  return [];
}

export async function searchMarketplaceVehicles(p: FbSearchParams): Promise<FbSearchResult> {
  const body = obj(await call(p));
  const data = obj(body?.data) ?? body;
  const info = obj(data?.page_info) ?? obj(body?.page_info);
  return {
    items: findItems(data),
    endCursor: str(info?.end_cursor) ?? str(data?.next_cursor) ?? str(body?.next_cursor),
    hasNext: Boolean(info?.has_next ?? info?.has_next_page ?? data?.next_cursor),
  };
}

/* ---------------- normalization ---------------- */

const KNOWN_MAKES = [...new Set(CATALOG.map((c) => c.make))];
const ENGLISH_MAKES = [...KNOWN_MAKES, "Mercedes-Benz", "Land Rover", "Lynk & Co", "MG", "Geely", "Subaru", "Nissan", "Renault", "Chevrolet", "Ford", "Opel", "Citroen", "Jeep", "Cupra", "Porsche", "Mini", "Isuzu", "Fiat", "Dacia", "Jaecoo", "Xpeng", "Zeekr", "Polestar", "GMC"];

/** Split a Marketplace vehicle title like "2018 Toyota Corolla" or "2019 טויוטה קורולה". */
export function parseVehicleTitle(title: string): { year?: number; make?: string; model?: string } {
  const t = title.replace(/\s+/g, " ").trim();
  const yearM = t.match(/\b(19[89]\d|20[0-3]\d)\b/);
  const year = yearM ? Number(yearM[1]) : undefined;
  const rest = t.replace(yearM?.[0] ?? "", "").trim();
  const lower = rest.toLowerCase();
  let make: string | undefined, after = rest;
  const eng = ENGLISH_MAKES.sort((a, b) => b.length - a.length).find((m) => lower.startsWith(m.toLowerCase()));
  if (eng) { make = eng === "Mercedes-Benz" ? "Mercedes" : eng; after = rest.slice(eng.length).trim(); }
  else {
    const he = Object.keys(MAKE_ALIASES).sort((a, b) => b.length - a.length).find((a) => lower.startsWith(a.toLowerCase()));
    if (he) { make = MAKE_ALIASES[he]; after = rest.slice(he.length).trim(); }
  }
  let model: string | undefined;
  if (make && after) {
    const words = after.split(" ");
    const cat = CATALOG.filter((c) => c.make === make).find((c) => {
      const names = [c.model, ...(c.aliases ?? [])].map((n) => n.toLowerCase());
      return names.some((n) => after.toLowerCase().startsWith(n));
    });
    model = cat?.model ?? words.slice(0, words[0].length <= 2 && words[1] ? 2 : 1).join(" ");
  }
  return { year, make, model };
}

function fuelFrom(s: string): Fuel | undefined {
  const t = s.toLowerCase();
  if (/plug|פלאג|נטען/.test(t)) return "plugin_hybrid";
  if (/hybrid|היבריד/.test(t)) return "hybrid";
  if (/electric|חשמל/.test(t)) return "electric";
  if (/diesel|דיזל/.test(t)) return "diesel";
  if (/gasoline|petrol|בנזין/.test(t)) return "petrol";
  return undefined;
}

function httpsUrl(v: unknown): string | undefined {
  const s = str(v);
  if (!s) return undefined;
  try { const u = new URL(s); return u.protocol === "https:" ? u.toString() : undefined; } catch { return undefined; }
}

/** "120K km", "120,000 ק\"מ", "95 אלף ק\"מ" -> kilometres. */
function kmFromText(s: string): number | undefined {
  const m = s.match(/(\d[\d,.]*)\s*(k|K|אלף)?\s*(km|ק"מ|ק״מ|קמ|קילומטר)/);
  if (!m) return undefined;
  const n = Number(m[1].replace(/,/g, ""));
  if (!Number.isFinite(n)) return undefined;
  return Math.round(m[2] ? n * 1000 : n);
}

function facebookUrl(v: unknown): string | undefined {
  const u = httpsUrl(v);
  return u && /^https:\/\/(www\.|m\.)?facebook\.com\//.test(u) ? u : undefined;
}

/** Motorcycles, scooters, ATVs and bicycles: not cars. */
const TWO_WHEELERS = /אופנוע|קטנוע|טוסטוס|טרקטורון|אופני|motorcycle|motorbike|scooter|\batv\b|quad\b|dirt ?bike|\b(xf|cbr|yzf|ninja|vespa)\s?\d{2,4}\b/i;

export function normalizeFbListing(it: Obj): Listing | null {
  const id = str(pick(it, "id", "listing_id", "listingId", "marketplace_listing_id"));
  if (!id || !/^\d{5,25}$/.test(id)) return null;
  const title = str(pick(it, "marketplace_listing_title", "title", "name", "custom_title")) ?? "";
  if (TWO_WHEELERS.test(title)) return null;
  const subtitles = (Array.isArray(it.custom_sub_titles_with_rendering_flags) ? it.custom_sub_titles_with_rendering_flags : [])
    .map((s) => str(obj(s)?.subtitle) ?? "").filter(Boolean);
  const parsed = parseVehicleTitle(title);
  // The year is often in a subtitle ("2018 · 120K km") rather than the title.
  if (!parsed.year) for (const s of subtitles) { const y = s.match(/\b(19[89]\d|20[0-3]\d)\b/); if (y) { parsed.year = Number(y[1]); break; } }
  const make = str(pick(it, "vehicle_make_display_name", "vehicle_make", "make")) ?? parsed.make;
  const modelRaw = str(pick(it, "vehicle_model_display_name", "vehicle_model", "model")) ?? parsed.model;
  const year = num(pick(it, "vehicle_year", "year")) ?? parsed.year;
  const price = num(pick(it, "listing_price.amount", "price.amount", "price.value", "listing_price", "price", "formatted_price.text", "formatted_price"));
  if (!make || !modelRaw || !year || year < 1980 || !price || price < 5000) return null;

  const mk = MAKE_ALIASES[make] ?? (make === "Mercedes-Benz" ? "Mercedes" : make);
  const cat = CATALOG.find((c) => c.make === mk && [c.model, ...(c.aliases ?? [])].some((n) => n.toLowerCase() === modelRaw.toLowerCase()));
  const model = cat?.model ?? modelRaw;
  const mileage = num(pick(it, "vehicle_odometer_data.value", "odometer.value", "mileage.value", "mileage", "odometer")) ?? kmFromText(subtitles.join(" "));
  const miles = String(pick(it, "vehicle_odometer_data.unit", "odometer.unit", "mileage.unit") ?? "").toUpperCase().includes("MILE");
  const km = mileage ? Math.round(miles ? mileage * 1.609 : mileage) : 0;
  const city = str(pick(it, "location.reverse_geocode.city", "location.city", "location_text.text", "city", "location"));
  const desc = [title, str(pick(it, "vehicle_transmission_type", "transmission")), str(pick(it, "vehicle_fuel_type", "fuel_type"))].filter(Boolean).join(" · ");
  const trans = String(pick(it, "vehicle_transmission_type", "transmission") ?? "").toLowerCase();
  const created = num(pick(it, "creation_time", "created_time", "listing_time"));

  return {
    id: `fb-${id}`,
    source: "facebook",
    sourceUrl: facebookUrl(pick(it, "listingUrl", "listing_url", "url")) ?? `https://www.facebook.com/marketplace/item/${id}/`,
    sourceHost: "facebook.com",
    title: `${mk} ${model} ${year}`,
    make: mk,
    model,
    year,
    price,
    km: km > 0 && km < 2_000_000 ? km : 0,
    fuel: fuelFrom(`${pick(it, "vehicle_fuel_type", "fuel_type") ?? ""} ${title}`),
    gearbox: /auto/.test(trans) ? "automatic" : /manual/.test(trans) ? "manual" : undefined,
    bodyType: cat?.bodyType,
    city: city && city.length <= 60 ? city : undefined,
    description: desc.slice(0, 200) || undefined,
    imageUrl: httpsUrl(pick(it, "primary_listing_photo.photo_image_url", "primary_listing_photo.image.uri", "primary_listing_photo.uri", "image.uri", "image_url", "image", "photos.0.uri", "photos.0", "images.0")),
    postedAt: created ? new Date(created < 1e12 ? created * 1000 : created).toISOString() : new Date().toISOString(),
  };
}

/** One page, structure only, to check the live response format. */
export async function debugMarketplace(lat: number, lng: number) {
  const body = obj(await call({ lat, lng, radiusKm: 40 }));
  const data = obj(body?.data) ?? body;
  const items = findItems(data);
  return {
    topLevelKeys: body ? Object.keys(body) : null,
    dataKeys: data ? Object.fromEntries(Object.entries(data).map(([k, v]) => [k, Array.isArray(v) ? `array(${v.length})` : describeRow(v)])) : null,
    firstItem: items[0] ? describeRow(items[0]) : null,
    normalized: items.slice(0, 3).map(normalizeFbListing),
  };
}
