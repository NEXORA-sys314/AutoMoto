import type { Fuel } from "./types";
import { CATALOG, MAKE_ALIASES } from "./data/catalog";
import { MAKE_HE } from "./i18n";

/**
 * Israel Ministry of Transport open data (data.gov.il, CKAN datastore).
 * - ACTIVE: every licensed private/commercial vehicle by plate number.
 * - CANCELLED: vehicles taken off the road for good (scrapped, total loss).
 * No owner details are published; ownership is checked by hand against the license photo.
 */
const API = "https://data.gov.il/api/3/action/datastore_search";
const ACTIVE = "053cea08-09bc-40ec-8f7a-156f0677aff3";
const CANCELLED = "851ecab1-0622-4dbe-a6c7-f950cf82abf9";

export interface RegistryCar {
  plate: string;
  status: "active" | "cancelled" | "not_found";
  make?: string;          // catalog name when known (e.g. "Toyota")
  makeHe?: string;        // as written in the registry (e.g. "טויוטה יפן")
  model?: string;         // commercial name (e.g. "Corolla")
  trim?: string;
  year?: number;
  color?: string;
  fuel?: Fuel;
  ownership?: string;     // פרטי / ליסינג / השכרה / חברה …
  testValidUntil?: string;
  lastTest?: string;
  firstOnRoad?: string;
}

/** Plates are 7 or 8 digits; people type them with dashes or spaces. */
export function normalizePlate(input: string): string | null {
  const d = String(input ?? "").replace(/[^\d]/g, "");
  return /^\d{5,8}$/.test(d) ? d : null;
}

const FUEL: Record<string, Fuel> = { "בנזין": "petrol", "דיזל": "diesel", "סולר": "diesel", "חשמל": "electric", "חשמלי": "electric", "היברידי": "hybrid", "חשמל/בנזין": "hybrid", "בנזין/חשמל": "hybrid" };

/** "טויוטה יפן" / "יונדאי קוריאה" -> "Toyota" / "Hyundai". */
export function registryMake(name?: string): string | undefined {
  if (!name) return undefined;
  const n = name.trim();
  for (const [en, he] of Object.entries(MAKE_HE)) if (n.startsWith(he)) return en;
  for (const [he, en] of Object.entries(MAKE_ALIASES)) if (n.startsWith(he)) return en;
  const first = n.split(/\s+/)[0];
  return MAKE_ALIASES[first];
}

/** "COROLLA" -> "Corolla" when the catalog knows it, otherwise title case. */
export function registryModel(make: string | undefined, name?: string): string | undefined {
  if (!name) return undefined;
  const n = name.trim();
  const hit = CATALOG.find((c) => (!make || c.make === make) && c.model.toLowerCase().replace(/[\s-]/g, "") === n.toLowerCase().replace(/[\s-]/g, ""));
  if (hit) return hit.model;
  return n.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_, a, b) => a + b.toUpperCase());
}

async function find(resource: string, plate: string): Promise<Record<string, unknown> | null> {
  const url = `${API}?resource_id=${resource}&limit=1&filters=${encodeURIComponent(JSON.stringify({ mispar_rechev: Number(plate) }))}`;
  const res = await fetch(url, { headers: { accept: "application/json", "user-agent": "AutoMotoBot/1.0" }, signal: AbortSignal.timeout(12000), next: { revalidate: 3600 } });
  if (!res.ok) throw new Error(`registry ${res.status}`);
  const data = (await res.json()) as { success?: boolean; result?: { records?: Record<string, unknown>[] } };
  return data.result?.records?.[0] ?? null;
}

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

export async function lookupPlate(input: string): Promise<RegistryCar> {
  const plate = normalizePlate(input);
  if (!plate) throw new Error("invalid plate");
  const [active, cancelled] = await Promise.all([find(ACTIVE, plate), find(CANCELLED, plate).catch(() => null)]);
  const r = active ?? cancelled;
  if (!r) return { plate, status: "not_found" };
  const makeHe = str(r.tozeret_nm);
  const make = registryMake(makeHe);
  const fuelName = str(r.sug_delek_nm);
  return {
    plate,
    status: cancelled && !active ? "cancelled" : "active",
    make, makeHe,
    model: registryModel(make, str(r.kinuy_mishari) ?? str(r.degem_nm)),
    trim: str(r.ramat_gimur),
    year: typeof r.shnat_yitzur === "number" ? r.shnat_yitzur : Number(r.shnat_yitzur) || undefined,
    color: str(r.tzeva_rechev),
    fuel: fuelName ? FUEL[fuelName] : undefined,
    ownership: str(r.baalut),
    testValidUntil: str(r.tokef_dt),
    lastTest: str(r.mivchan_acharon_dt),
    firstOnRoad: str(r.moed_aliya_lakvish),
  };
}

/** Israeli ID number check digit (Luhn-style). */
export function validIsraeliId(input: string): boolean {
  const id = String(input ?? "").replace(/\D/g, "");
  if (id.length < 5 || id.length > 9) return false;
  const p = id.padStart(9, "0");
  let sum = 0;
  for (let i = 0; i < 9; i++) { let d = Number(p[i]) * ((i % 2) + 1); if (d > 9) d -= 9; sum += d; }
  return sum % 10 === 0;
}

/** Israeli mobile or landline. */
export const validPhone = (p: string) => /^0(5\d|[2-4]|[89]|7\d)\d{7}$/.test(String(p ?? "").replace(/[\s-]/g, ""));
