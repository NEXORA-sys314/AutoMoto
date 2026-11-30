import type { BodyType, Fuel, Preferences } from "./types";
import { CATALOG, MAKE_ALIASES } from "./data/catalog";

/**
 * Rule-based preference parser (English + some Hebrew). Used when no
 * Claude key is configured, and as a cheap first pass.
 */
export function parsePreferences(text: string, base: Preferences = {}): Preferences {
  const t = text.toLowerCase();
  const p: Preferences = { ...base };

  const money = t.match(/(?:under|below|up to|max|budget|עד|תקציב)[^\d]{0,12}(\d[\d,.]*)\s*(k|אלף|thousand)?/);
  if (money) {
    let n = parseFloat(money[1].replace(/,/g, ""));
    if (money[2] || n < 1000) n *= 1000;
    p.maxPrice = Math.round(n);
  }
  const year = t.match(/(?:from|after|newer than|since|מ-?|משנת)\s*(20\d{2})/) ?? t.match(/(20\d{2})\s*(?:or newer|\+|and up|ומעלה)/);
  if (year) p.minYear = parseInt(year[1], 10);
  const km = t.match(/(?:under|below|up to|max|עד)\s*(\d[\d,]*)\s*(k)?\s*(?:km|ק"מ|קמ)/);
  if (km) {
    let n = parseFloat(km[1].replace(/,/g, ""));
    if (km[2] || n < 1000) n *= 1000;
    p.maxKm = n;
  }
  const hand = t.match(/(?:hand|יד)\s*(\d)/);
  if (hand) p.maxHand = parseInt(hand[1], 10);

  const makes = new Set(p.makes ?? []);
  for (const c of CATALOG) if (t.includes(c.make.toLowerCase())) makes.add(c.make);
  for (const [alias, make] of Object.entries(MAKE_ALIASES)) if (t.includes(alias)) makes.add(make);
  if (makes.size) p.makes = [...makes];

  const models = new Set(p.models ?? []);
  for (const c of CATALOG) {
    const names = [c.model.toLowerCase(), ...(c.aliases ?? [])];
    // Skip bare-number models like Mazda "3" unless the make is mentioned with it.
    if (/^\d+$/.test(c.model) ? t.includes(`${c.make.toLowerCase()} ${c.model}`) : names.some((n) => t.includes(n.toLowerCase()))) {
      models.add(c.model);
      makes.add(c.make);
    }
  }
  if (models.size) { p.models = [...models]; p.makes = [...makes]; }

  const fuel: Fuel[] = [];
  if (/plug-?in|phev|פלאג/.test(t)) fuel.push("plugin_hybrid");
  else if (/hybrid|היברידי/.test(t)) fuel.push("hybrid");
  if (/electric|\bev\b|חשמלי/.test(t)) fuel.push("electric");
  if (/diesel|דיזל/.test(t)) fuel.push("diesel");
  if (fuel.length) p.fuel = fuel;

  if (/automatic|auto\b|אוטומט/.test(t)) p.gearbox = "automatic";
  if (/manual|stick|ידני/.test(t)) p.gearbox = "manual";

  const bodies: BodyType[] = [];
  if (/\bsuv\b|ג'יפ|גיפ/.test(t)) bodies.push("suv");
  if (/crossover|קרוסאובר/.test(t)) bodies.push("crossover");
  if (/sedan|סדאן/.test(t)) bodies.push("sedan");
  if (/hatch|קטנה|small car/.test(t)) bodies.push("hatchback");
  if (/wagon|סטיישן/.test(t)) bodies.push("wagon");
  if (/minivan|7 seats|seven seats|7 מקומות/.test(t)) bodies.push("minivan");
  if (bodies.length) p.bodyTypes = bodies;

  const pri = new Set(p.priorities ?? []);
  if (/reliab|אמין/.test(t)) pri.add("reliable");
  if (/family|kids|משפח|ילדים/.test(t)) pri.add("family");
  if (/cheap to run|economical|fuel efficient|חסכוני/.test(t)) pri.add("cheap to run");
  if (/city|parking|עיר|חניה/.test(t)) pri.add("city");
  if (pri.size) p.priorities = [...pri];

  if (/dealer|סוחר|סוכנות/.test(t)) p.sellerType = "dealer";
  if (/private seller|פרטי/.test(t)) p.sellerType = "private";

  return p;
}
