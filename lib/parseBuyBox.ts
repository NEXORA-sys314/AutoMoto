import { canonKey, canonMake, canonModel, makeSpellings, modelSpellings, squashName } from "./carNames";
import { MAKE_HE } from "./i18n";
import type { Region } from "./types";

/** What a dealer is looking for, as the deal hunt's filters. Models are canonKey()s ("kia|picanto"). */
export interface ParsedBox {
  maxPrice?: number; minPrice?: number; makes?: string[]; models?: string[]; minYear?: number; maxYear?: number; maxKm?: number;
  regions?: Region[]; privateOnly?: boolean; minGapPct?: number; sort?: "roi" | "profit" | "pct" | "new" | "sell"; minSell?: number;
}

const REGIONS: [RegExp, Region][] = [
  [/מרכז|גוש דן|תל.?אביב|center/i, "center"], [/שרון|נתניה|sharon/i, "sharon"], [/ירושלים|jerusalem/i, "jerusalem"],
  [/צפון|גליל|north/i, "north"], [/חיפה|קריות|haifa/i, "haifa"], [/דרום|באר.?שבע|south/i, "south"], [/שפלה|shfela/i, "shfela"],
];

const num = (s: string) => parseFloat(s.replace(/[,\s]/g, ""));
/** "40", "40 אלף", "40k", "40,000" → shekels / km. */
const amount = (n: string, unit?: string) => { let v = num(n); if (unit || v < 1000) v *= 1000; return Math.round(v); };
const KM = `(?:ק["״']?מ|קמ|קילומטר|km)`;
const K = `(אלף|אלפים|k|K)?`;

/**
 * Rule-based reading of a free-text request ("פיקנטו או i10 עד 40 אלף, 2019 ומעלה, עד 120 אלף ק"מ, במרכז").
 * Used as-is when no AI is configured, and to map makes/models the AI names onto the listings we have.
 */
export function parseBuyBox(text: string, index: Record<string, string[]>): ParsedBox {
  const t = ` ${text.replace(/[–—]/g, "-")} `;
  const box: ParsedBox = {};

  // Mileage first, so "עד 100 אלף ק"מ" isn't read as a price.
  const km = t.match(new RegExp(`(?:עד|מתחת ל-?|פחות מ-?|max|under)\\s*([\\d.,]+)\\s*${K}\\s*${KM}`, "i"));
  if (km) box.maxKm = amount(km[1], km[2]);
  const rest = t.replace(new RegExp(`[\\d.,]+\\s*${K}\\s*${KM}`, "gi"), " ");

  const range = rest.match(new RegExp(`(?:בין|מ-?)\\s*([\\d.,]+)\\s*${K}\\s*(?:ל-?|עד|-)\\s*([\\d.,]+)\\s*${K}\\s*(?:₪|ש"ח|שח|שקל)?`));
  const isYear = (s: string) => /^(19|20)\d{2}$/.test(s.replace(/,/g, ""));
  if (range && !isYear(range[1]) && !isYear(range[3])) { box.minPrice = amount(range[1], range[2]); box.maxPrice = amount(range[3], range[4] ?? range[2]); }
  else {
    const max = rest.match(new RegExp(`(?:עד|תקציב(?: של)?|מקסימום|לא יותר מ-?|up to|under|max)\\s*₪?\\s*([\\d.,]+)\\s*${K}`, "i"));
    if (max && !isYear(max[1])) box.maxPrice = amount(max[1], max[2]);
    const min = rest.match(new RegExp(`(?:מעל|לפחות|החל מ-?|from)\\s*₪?\\s*([\\d.,]+)\\s*${K}\\s*(?:₪|ש"ח|שח)`, "i"));
    if (min && !isYear(min[1])) box.minPrice = amount(min[1], min[2]);
  }

  const yr = rest.match(/(?:בין\s*)?((?:19|20)\d{2})\s*(?:-|עד|ל-?)\s*((?:19|20)\d{2})/);
  if (yr) { box.minYear = +yr[1]; box.maxYear = +yr[2]; }
  else {
    const from = rest.match(/(?:משנת|מ-?|החל מ-?|from|since)\s*((?:19|20)\d{2})/) ?? rest.match(/((?:19|20)\d{2})\s*(?:ומעלה|והלאה|\+|and up|or newer)/);
    if (from) box.minYear = +from[1];
    const to = rest.match(/(?:עד שנת|עד|until)\s*((?:19|20)\d{2})/);
    if (to) box.maxYear = +to[1];
  }

  const gap = t.match(/(\d{1,2})\s*%/);
  if (gap) box.minGapPct = Math.min(50, +gap[1]);
  const regions = REGIONS.filter(([re]) => re.test(t)).map(([, r]) => r);
  if (regions.length) box.regions = regions;
  if (/פרטי|פרטיים|private/i.test(t)) box.privateOnly = true;
  if (/סחיר|נמכר(?:ים)? מהר|מהיר(?:ים)? למכירה/.test(t)) box.minSell = 55;
  if (/הכי סחיר/.test(t)) box.sort = "sell";
  else if (/הכי משתלם|תשואה|roi/i.test(t)) box.sort = "roi";
  else if (/הכי חדש|אחרונ|newest/i.test(t)) box.sort = "new";
  else if (/רווח (?:הכי )?גבוה|הכי הרבה רווח/.test(t)) box.sort = "profit";

  // Makes and models: every spelling we know, matched on the squashed text (spaces and punctuation removed).
  const sq = squashName(t);
  const makes = new Set<string>(), models = new Set<string>();
  for (const make of Object.keys(index)) {
    const mk = canonMake(make);
    const mkNames = [...makeSpellings(mk), MAKE_HE[mk]].filter(Boolean).map((s) => squashName(s!));
    const mkHit = mkNames.some((n) => n.length >= 2 && sq.includes(n));
    for (const model of index[make]) {
      const c = canonModel(make, model);
      const names = [...new Set([...modelSpellings(c), squashName(model)])];
      // Short or numeric names ("3", "x", "i10"?) only count right after the make ("מאזדה 3").
      const hit = names.some((n) => n.length >= 3 && !/^\d+$/.test(n) ? sq.includes(n) : mkHit && mkNames.some((m) => sq.includes(m + n)));
      if (hit) { models.add(canonKey({ make, model })); makes.add(make); }
    }
    if (mkHit) makes.add(make);
  }
  if (models.size) box.models = [...models];
  if (makes.size) box.makes = [...new Set([...makes].map(canonMake))].map((m) => Object.keys(index).find((k) => canonMake(k) === m) ?? m);
  return box;
}
