/**
 * Builds lib/data/priceList.json from the Ministry of Transport new-car price list
 * ("יבואנים ומחירוני רכב חדש", data.gov.il resource 39f455bf-6db0-4926-859d-017f34eacbcb).
 *
 *   npx tsx scripts/build-price-list.ts <rows.json>
 *
 * <rows.json> is the dataset's records joined into one array, paged from
 *   https://data.gov.il/api/3/action/datastore_search?resource_id=39f455bf-6db0-4926-859d-017f34eacbcb&limit=10000&offset=N
 * (the CSV download is behind a bot wall). Run with the Supabase env set: model names are Model names are
 * matched to the spellings the site already uses (from the live listings) so a lookup by the
 * listing's make and model finds them. Output: make → model key → { name, years: { year: [median, min, max] } }.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { MAKE_NAMES, canonMake, canonModel } from "../lib/carNames";
import { getPool } from "../lib/pool";

interface Row { sug_degem: string; tozeret_nm: string; kinuy_mishari: string; shnat_yitzur: number; mehir: number }

// Make names in the dataset are "<make> <country>", cut to 14 characters. Prefixes not in carNames.
const MAKE_PREFIX: [string, string][] = [
  ["ב מ וו", "BMW"], ["מרצדס בנץ", "Mercedes"], ["דימלרקריזלר", "Mercedes"], ["רובר", "Land Rover"], ["לנדרובר", "Land Rover"],
  ["אודי", "Audi"], ["אאודי", "Audi"], ["דאצ'יה", "Dacia"], ["דאציה", "Dacia"], ["די אס", "DS"], ["אקספנג", "Xpeng"],
  ["ג'י.אמ.סי", "GMC"], ["ג'י.אם.סי", "GMC"], ["דודג'", "Dodge"], ["סמארט", "Smart"], ["בנטלי", "Bentley"], ["דייהו", "Daewoo"],
  ["סאאב", "Saab"], ["לנצ'יה", "Lancia"], ["לנציה", "Lancia"], ["רולס רויס", "Rolls Royce"], ["לינקולן", "Lincoln"],
  ["פולסטאר", "Polestar"], ["ליפמוטור", "Leapmotor"], ["אומודה", "Omoda"], ["ג'אקו", "Jaecoo"], ["זיקר", "Zeekr"],
  ["גרייט וול", "GWM"], ["אינאוס", "Ineos"], ["לוטוס", "Lotus"], ["מקלארן", "McLaren"], ["אלפין", "Alpine"], ["ניאו", "NIO"],
  ["סרס", "Seres"], ["איון", "GAC"], ["ארקפוקס", "Arcfox"], ["באייק", "BAIC"], ["מרוטי סוזוקי", "Suzuki"], ["סוזוקי-מרוטי", "Suzuki"],
  ["גיפ-ישראל", "Jeep"], ["פונטיאק", "Pontiac"], ["ג'י.אמ.", "Chevrolet"],
];
const MAKE_KEYS = Object.keys(MAKE_NAMES).filter((k) => /[א-ת]/.test(k)).sort((a, b) => b.length - a.length);

function makeOf(nm: string): string | undefined {
  const t = nm.trim();
  for (const [p, m] of MAKE_PREFIX) if (t.startsWith(p)) return m;
  for (const k of MAKE_KEYS) if (t.startsWith(k)) return canonMake(k);
  return undefined;
}

// Dataset spellings that differ from the market's.
const FIX: [RegExp, string][] = [
  [/^R ?ROVER\b/, "RANGE ROVER"], [/DISCOVRY/, "DISCOVERY"], [/^RR\b/, "RANGE ROVER"], [/^TOYOTA\s+/, ""], [/^KIA\s+/, ""],
  [/^HYUNDAI\s+/, ""], [/^MAZDA\s*/, ""], [/^SKODA\s+/, ""], [/^NISSAN\s+/, ""], [/^MITSUBISHI\s+/, ""], [/^CHEVROLET\s+/, ""],
];
const GENERIC = new Set(["MODEL", "GRAND", "NEW", "RANGE", "LAND", "SANTA", "ALL", "THE", "C", "E", "ID.", "ID", "Q", "CX", "MX", "RAV", "HR", "CR", "X", "MINI", "TOWN", "SPACE", "PROACE", "YARIS", "COROLLA", "DISCOVERY", "TIGGO"]);

function familyToken(make: string, tok: string): string | undefined {
  const t = tok.toUpperCase();
  if (make === "BMW") { const m = t.match(/^(\d)\d\d[A-Z]*$/); if (m) return m[1]; }
  if (make === "Mercedes") { const m = t.match(/^(A|B|C|E|S|G|V|CLA|CLS|CLK|GLA|GLB|GLC|GLE|GLS|GL|ML|SL|SLK|EQA|EQB|EQC|EQE|EQS)\d{2,3}/); if (m) return m[1].toLowerCase(); }
  if (make === "Lexus") { const m = t.match(/^(IS|ES|GS|LS|NX|RX|UX|LX|LBX|CT|RC|RZ)\d{3}/); if (m) return m[1].toLowerCase(); }
  return undefined;
}

function modelKey(make: string, kinuy: string, known: Set<string>): { key: string; name: string } | undefined {
  let s = kinuy.toUpperCase().replace(/\s+/g, " ").trim();
  for (const [re, to] of FIX) s = s.replace(re, to);
  const toks = s.split(" ").filter(Boolean);
  if (!toks.length) return undefined;
  const fam = familyToken(make, toks[0]);
  if (fam) return { key: fam, name: fam.toUpperCase() };
  for (let n = Math.min(3, toks.length); n >= 1; n--) {
    const name = toks.slice(0, n).join(" "), k = canonModel(make, name);
    if (known.has(k)) return { key: k, name };
  }
  const n = GENERIC.has(toks[0]) && toks.length > 1 ? 2 : 1;
  const name = toks.slice(0, n).join(" "), key = canonModel(make, name);
  return key ? { key, name } : undefined;
}

async function main() {
const file = process.argv[2];
if (!file) { console.error("usage: tsx scripts/build-price-list.ts <rows.json>"); process.exit(1); }
const rows = (JSON.parse(readFileSync(file, "utf8")) as Row[]).filter((r) => r.sug_degem === "P" && r.mehir > 10000 && r.shnat_yitzur >= 2000);

// Model spellings the site uses, per make (from the live listings).
const known = new Map<string, Set<string>>();
for (const l of await getPool({ includeDemo: false })) {
  const mk = canonMake(l.make), set = known.get(mk) ?? new Set();
  set.add(canonModel(l.make, l.model)); known.set(mk, set);
}

const acc = new Map<string, Map<string, { names: Map<string, number>; years: Map<number, number[]> }>>();
let skipped = 0;
for (const r of rows) {
  let make = makeOf(r.tozeret_nm), kinuy = (r.kinuy_mishari ?? "").trim();
  // Sub-brands filed under the parent maker ("ב מ וו אנגליה" / "MINI COOPER", "טויוטה יפן" / "LEXUS RX").
  const sub = kinuy.toUpperCase().match(/^(MINI|LEXUS|INFINITI|GENESIS|SMART|CUPRA)\b\s*(.*)$/);
  if (sub && sub[2]) { make = canonMake(sub[1][0] + sub[1].slice(1).toLowerCase()); kinuy = sub[2]; }
  const mk = make && modelKey(make, kinuy, known.get(make) ?? new Set());
  if (!make || !mk) { skipped++; continue; }
  const models = acc.get(make) ?? new Map(); acc.set(make, models);
  const e = models.get(mk.key) ?? { names: new Map(), years: new Map() }; models.set(mk.key, e);
  e.names.set(mk.name, (e.names.get(mk.name) ?? 0) + 1);
  const ys = e.years.get(r.shnat_yitzur) ?? []; ys.push(r.mehir); e.years.set(r.shnat_yitzur, ys);
}

const title = (s: string) => (/[a-z]/i.test(s) && s.length > 3 ? s.toLowerCase().replace(/(^|[\s-])\w/g, (c) => c.toUpperCase()) : s);
const out: Record<string, Record<string, { name: string; years: Record<number, [number, number, number]> }>> = {};
let models = 0, matched = 0;
for (const [make, ms] of [...acc.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  out[make] = {};
  for (const [key, e] of [...ms.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const years: Record<number, [number, number, number]> = {};
    for (const [y, ps] of [...e.years.entries()].sort((a, b) => a[0] - b[0])) {
      const s = [...ps].sort((a, b) => a - b);
      years[y] = [Math.round(s[Math.floor((s.length - 1) / 2)] / 100) * 100, s[0], s[s.length - 1]];
    }
    const name = [...e.names.entries()].sort((a, b) => b[1] - a[1])[0][0];
    out[make][key] = { name: title(name), years };
    models++; if (known.get(make)?.has(key)) matched++;
  }
}
writeFileSync(join(__dirname, "../lib/data/priceList.json"), JSON.stringify(out));
console.log(`${rows.length} rows, ${skipped} skipped, ${Object.keys(out).length} makes, ${models} models (${matched} also on the market)`);
}
main().then(() => process.exit(0));
