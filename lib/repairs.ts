/**
 * Repairs, expected maintenance and near-term risks for one car: one shared mechanism used by the
 * inspection, the car file and the deal calculator.
 *
 * Price sources have not been chosen yet, so every cost here is an ILLUSTRATIVE range: a base range per
 * repair, scaled by the car's segment, age and mileage. Every item carries its source, update date and a
 * confidence level, and the dealer can edit any amount for this car only. Nothing here is a diagnosis.
 */

export type RepairPriority = "safety" | "economic" | "cosmetic";
export const PRIORITY_HE: Record<RepairPriority, string> = { safety: "הכרחי (בטיחות ותקינות)", economic: "כדאי כלכלית", cosmetic: "קוסמטי, אופציונלי" };
export type Confidence = "high" | "medium" | "low";
export const CONF_HE: Record<Confidence, string> = { high: "ביטחון גבוה", medium: "ביטחון בינוני", low: "ביטחון נמוך" };

export interface DefectType {
  key: string; label: string; area: string; repair: string; low: number; high: number; priority: RepairPriority;
  /** Suspected safety or mechanical issue: needs a professional check before relying on the estimate. */
  needsPro?: boolean;
}

/** Defects the inspection can report (by key) or the dealer can mark by hand. Base ranges for a mid-segment car. */
export const DEFECTS: DefectType[] = [
  { key: "scratch", label: "שריטות בצבע", area: "מרכב", repair: "ליטוש או צבע נקודתי", low: 300, high: 1200, priority: "cosmetic" },
  { key: "dent", label: "מכה או שקע בפח", area: "מרכב", repair: "יישור פח ללא צבע / פחחות וצבע", low: 400, high: 2500, priority: "economic" },
  { key: "bumper", label: "פגוש פגוע או סדוק", area: "מרכב", repair: "תיקון או החלפת פגוש וצבע", low: 900, high: 3500, priority: "economic" },
  { key: "paint_mismatch", label: "הבדלי גוון / סימני צבע קודם", area: "מרכב", repair: "בדיקת שלדה ותאונות במכון", low: 300, high: 600, priority: "safety", needsPro: true },
  { key: "rust", label: "חלודה", area: "מרכב", repair: "טיפול בחלודה וצבע", low: 600, high: 4000, priority: "economic" },
  { key: "windshield", label: "סדק או אבן בשמשה", area: "זגגות", repair: "תיקון אבן / החלפת שמשה", low: 250, high: 2500, priority: "safety" },
  { key: "headlight", label: "פנס עכור או שבור", area: "תאורה", repair: "ליטוש או החלפת פנס", low: 250, high: 2200, priority: "safety" },
  { key: "tires", label: "צמיגים שחוקים", area: "גלגלים", repair: "החלפת צמיגים", low: 1200, high: 3200, priority: "safety" },
  { key: "rims", label: "פגיעות בג׳אנטים", area: "גלגלים", repair: "תיקון וצביעת ג׳אנטים", low: 300, high: 1600, priority: "cosmetic" },
  { key: "seats", label: "בלאי או קרעים בריפוד", area: "פנים", repair: "תיקון ריפוד / כיסויים", low: 300, high: 2000, priority: "cosmetic" },
  { key: "interior_dirty", label: "פנים מלוכלך או ריח", area: "פנים", repair: "ניקוי פנים יסודי", low: 250, high: 700, priority: "economic" },
  { key: "dash_light", label: "נורת אזהרה דולקת בלוח", area: "לוח מחוונים", repair: "סריקת תקלות ובדיקה במוסך", low: 200, high: 400, priority: "safety", needsPro: true },
  { key: "ac", label: "מיזוג לא תקין", area: "מערכות", repair: "בדיקה ומילוי גז / תיקון מזגן", low: 300, high: 2500, priority: "economic", needsPro: true },
  { key: "leak", label: "סימני נזילה מתחת לרכב או בתא המנוע", area: "מכני", repair: "אבחון מקור הנזילה במוסך", low: 300, high: 3000, priority: "safety", needsPro: true },
  { key: "brakes", label: "בלמים שחוקים / רעש בבלימה", area: "מכני", repair: "רפידות ודיסקים", low: 600, high: 2200, priority: "safety", needsPro: true },
  { key: "battery", label: "מצבר חלש", area: "חשמל", repair: "החלפת מצבר", low: 400, high: 900, priority: "economic" },
  { key: "service_due", label: "טיפול תקופתי לא בוצע / לא ידוע", area: "תחזוקה", repair: "טיפול תקופתי", low: 700, high: 1800, priority: "economic" },
  { key: "test_due", label: "טסט קרוב לפקיעה", area: "רישוי", repair: "טסט שנתי והכנה לטסט", low: 400, high: 900, priority: "safety" },
];
export const defectByKey = new Map(DEFECTS.map((d) => [d.key, d]));

export interface CostCar { make: string; model?: string; year: number; km?: number | null; fuel?: string | null }

const LUXURY = ["porsche", "land rover", "lexus", "bmw", "mercedes", "mercedes-benz", "audi", "volvo", "jaguar", "maserati", "tesla", "genesis"];
const BUDGET = ["suzuki", "dacia", "chery", "geely", "mg", "kia", "hyundai", "skoda", "seat", "toyota", "mitsubishi", "nissan", "chevrolet"];

/** How this car's parts and labour compare with a mid-segment car (segment, age, mileage). */
export function costFactor(c: CostCar, now = new Date()) {
  const make = c.make.toLowerCase();
  const segment = LUXURY.includes(make) ? 1.6 : BUDGET.includes(make) ? 0.9 : 1;
  const age = Math.max(0, now.getFullYear() - c.year);
  const ageF = age >= 12 ? 1.15 : age >= 7 ? 1.07 : 1;
  const km = c.km ?? 0;
  const kmF = km >= 200_000 ? 1.15 : km >= 120_000 ? 1.07 : 1;
  const parts = [segment !== 1 && (segment > 1 ? "יוקרה (חלקים ועבודה יקרים יותר)" : "דגם עממי (חלקים זמינים וזולים יותר)"), ageF > 1 && `גיל ${age} שנים`, kmF > 1 && `קילומטראז׳ ${km.toLocaleString("he-IL")}`].filter(Boolean) as string[];
  return { factor: Math.round(segment * ageF * kmF * 100) / 100, why: parts };
}

export const ESTIMATE_SOURCE = "הערכת מערכת להמחשה (טווח בסיס לפי סוג תיקון, מותאם לדגם, גיל וקילומטראז׳). מקורות מחירים עדיין לא נבחרו";
export const ESTIMATE_UPDATED = "2026-12";

export interface RepairItem {
  id: string; key: string; defect: string; repair: string; area: string; priority: RepairPriority;
  low: number; high: number;
  /** The amount counted in the deal: the middle of the range until the dealer edits it. */
  cost: number; edited?: boolean;
  include: boolean; needsPro?: boolean; confidence: Confidence;
  /** Where the defect came from: the photo inspection, the dealer, or both. */
  from: "inspection" | "dealer";
  note?: string; source: string; updated: string; illustrative: true;
}

const r50 = (n: number) => Math.round(n / 50) * 50;

export function repairFor(key: string, c: CostCar, opts: { from: RepairItem["from"]; note?: string; confidence?: Confidence; label?: string } = { from: "dealer" }): RepairItem | null {
  const d = defectByKey.get(key);
  if (!d) return null;
  const { factor } = costFactor(c);
  const low = r50(d.low * factor), high = r50(d.high * factor);
  return {
    id: `${key}-${Math.random().toString(36).slice(2, 8)}`, key, defect: opts.label ?? d.label, repair: d.repair, area: d.area, priority: d.priority,
    low, high, cost: r50((low + high) / 2), include: d.priority !== "cosmetic", needsPro: d.needsPro,
    confidence: opts.confidence ?? (d.needsPro ? "low" : "medium"), from: opts.from, note: opts.note,
    source: ESTIMATE_SOURCE, updated: ESTIMATE_UPDATED, illustrative: true,
  };
}

/** A repair the dealer typed in with their own price: their number, high confidence. */
export function customRepair(label: string, cost: number): RepairItem {
  return {
    id: `custom-${Math.random().toString(36).slice(2, 8)}`, key: "custom", defect: label, repair: label, area: "אחר", priority: "economic",
    low: cost, high: cost, cost, edited: true, include: true, confidence: "high", from: "dealer", source: "הוזן על ידי הסוחר", updated: new Date().toISOString().slice(0, 7), illustrative: true,
  };
}

/** Counted in the deal: included items only, each once. */
export const repairsTotal = (items: RepairItem[]) => items.filter((i) => i.include).reduce((s, i) => s + Math.max(0, i.cost), 0);
export const repairsRange = (items: RepairItem[]) => items.filter((i) => i.include).reduce((s, i) => ({ low: s.low + i.low, high: s.high + i.high }), { low: 0, high: 0 });

export interface ForecastItem { key: string; label: string; when: string; low: number; high: number; confidence: Confidence; source: string; updated: string; include: boolean; illustrative: true }

/**
 * Maintenance a buyer of this car is likely to face soon, by mileage milestones. Generic intervals,
 * not the manufacturer's schedule for this exact engine; shown as a range to plan for, not counted
 * unless the dealer includes it (and never on top of a repair that already covers it).
 */
export function expectedMaintenance(c: CostCar, repairKeys: string[] = [], now = new Date()): ForecastItem[] {
  const km = c.km ?? 0, { factor } = costFactor(c, now), age = now.getFullYear() - c.year;
  const mk = (key: string, label: string, when: string, low: number, high: number, conf: Confidence): ForecastItem =>
    ({ key, label, when, low: r50(low * factor), high: r50(high * factor), confidence: conf, source: ESTIMATE_SOURCE, updated: ESTIMATE_UPDATED, include: false, illustrative: true });
  const out: ForecastItem[] = [];
  const next15 = Math.ceil((km + 1) / 15000) * 15000;
  if (!repairKeys.includes("service_due")) out.push(mk("service", "טיפול תקופתי", `סביב ${next15.toLocaleString("he-IL")} ק״מ או תוך שנה`, 700, 1800, "medium"));
  if (km >= 50_000 && !repairKeys.includes("brakes")) out.push(mk("brakes", "רפידות בלם", "בדרך כלל כל 40–60 אלף ק״מ", 500, 1400, "low"));
  if (km >= 40_000 && !repairKeys.includes("tires")) out.push(mk("tires", "צמיגים", "בדרך כלל כל 40–60 אלף ק״מ", 1200, 3200, "low"));
  if (age >= 4 && !repairKeys.includes("battery")) out.push(mk("battery", "מצבר", "מצבר מחזיק בדרך כלל 4–6 שנים", 400, 900, "low"));
  if (km >= 90_000) out.push(mk("big_service", "טיפול גדול (נוזלים, מצתים/מסננים לפי הדגם)", "סביב 90–120 אלף ק״מ", 1500, 4000, "low"));
  return out;
}

/**
 * Possible issues in the near term, from age and mileage only. Phrased as risks to check, never as a
 * finding about this car. No cost is invented where there is no basis: risks carry a range only when
 * a repair of that kind exists in the base table.
 */
export function nearTermRisks(c: CostCar, now = new Date()): { label: string; why: string; check: string; confidence: Confidence }[] {
  const km = c.km ?? 0, age = now.getFullYear() - c.year, out: { label: string; why: string; check: string; confidence: Confidence }[] = [];
  if (km >= 150_000) out.push({ label: "בלאי מתלים ובולמים", why: `קילומטראז׳ גבוה (${km.toLocaleString("he-IL")})`, check: "נסיעת מבחן ובדיקת מתלים במכון", confidence: "low" });
  if (km >= 120_000 && c.fuel !== "electric") out.push({ label: "מצמד / גיר", why: "קילומטראז׳ שבו מתחילים לראות בלאי בחלק מהדגמים", check: "בדיקת העברת הילוכים בנסיעה ובדיקת מכון", confidence: "low" });
  if ((c.fuel === "hybrid" || c.fuel === "plugin_hybrid") && age >= 8) out.push({ label: "סוללת היברידית", why: `גיל ${age} שנים`, check: "בדיקת מצב סוללה במוסך מורשה", confidence: "low" });
  if (c.fuel === "electric" && age >= 5) out.push({ label: "ירידה בקיבולת הסוללה", why: `גיל ${age} שנים`, check: "דוח בריאות סוללה (SoH)", confidence: "low" });
  if (age >= 10) out.push({ label: "צנרת וגומיות", why: `גיל ${age} שנים`, check: "בדיקה ויזואלית בתא המנוע ומתחת לרכב", confidence: "low" });
  return out;
}

// ---- Inspection data stored on the car file (automoto_dealer_cars.analysis) ----

export const PHOTO_SLOTS = [
  { key: "front", label: "חזית" }, { key: "back", label: "אחור" }, { key: "right", label: "צד ימין" }, { key: "left", label: "צד שמאל" },
  { key: "interior_front", label: "פנים קדמי" }, { key: "interior_back", label: "מושב אחורי" }, { key: "dashboard", label: "לוח מחוונים (מונע)" },
  { key: "engine", label: "תא מנוע" }, { key: "tires", label: "צמיגים" }, { key: "defects", label: "פגמים מקרוב" },
] as const;
export type PhotoSlot = (typeof PHOTO_SLOTS)[number]["key"] | "gallery";

export interface InspectionFinding { key: string; label: string; area: string; photo?: number; confidence: Confidence; note?: string }
export interface Inspection {
  photos: { slot: PhotoSlot; url: string }[];
  notes?: string;
  ai?: { findings: InspectionFinding[]; missing: string[]; summary: string; at: string } | null;
  at?: string;
}
export interface CarAnalysis { inspection?: Inspection; repairs?: RepairItem[]; maintenance?: ForecastItem[] }

/** Calculator rows a repair already covers (so the same work is never counted twice). */
export const REPAIR_COVERS: Record<string, string> = { scratch: "paint", dent: "paint", bumper: "paint", rust: "paint", tires: "tires", brakes: "brakes", battery: "battery", service_due: "service", test_due: "test", interior_dirty: "polish" };

/** Prep-plan group for a defect area. */
export function areaGroup(area?: string): "mech" | "body" | "clean" {
  if (area === "מרכב" || area === "זגגות") return "body";
  if (area === "פנים") return "clean";
  return "mech";
}

/** Repairs and included maintenance as prep tasks on the car file (key "repair:<id>"), replacing earlier ones. */
export function repairTasks(items: RepairItem[], maint: ForecastItem[] = []) {
  return [
    ...items.filter((i) => i.include).map((i) => ({ key: `repair:${i.id}`, label: i.repair === i.defect ? i.defect : `${i.repair} (${i.defect})`, cost: Math.max(0, i.cost), group: areaGroup(i.area), low: i.low, high: i.high })),
    ...maint.filter((m) => m.include).map((m) => ({ key: `repair:m-${m.key}`, label: `${m.label} (תחזוקה צפויה)`, cost: Math.round((m.low + m.high) / 2), group: "mech", low: m.low, high: m.high })),
  ];
}
