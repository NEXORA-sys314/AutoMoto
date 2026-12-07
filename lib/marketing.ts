/**
 * Publishing center: channels, per-car publishing state, ad copy built only from the car file's
 * recorded facts, templates, and the recommendations the dealer and the agent see. Pure functions.
 */
import { FUEL_HE, GEARBOX_HE, makeHe } from "./i18n";
import type { DealerCar, Lead } from "./dealerTypes";
import type { Fuel } from "./types";

export type ChannelKey = "automoto" | "yad2" | "facebook" | "instagram" | "whatsapp";
/** How a channel is reached: published by AutoMoto itself, through an official connection, or by hand (copy / share). */
export type ChannelMode = "direct" | "connect" | "manual";

export interface ChannelDef { key: ChannelKey; label: string; mode: ChannelMode; maxLen: number; note: string; photo: "4:3" | "1:1" | "9:16" }
export const CHANNELS: ChannelDef[] = [
  { key: "automoto", label: "אתר AutoMoto", mode: "direct", maxLen: 1500, photo: "4:3", note: "פרסום ישיר עם תג סוחר מאומת, אחרי בדיקת מספר הרישוי מול משרד התחבורה." },
  { key: "yad2", label: "יד2", mode: "connect", maxLen: 1200, photo: "4:3", note: "חיבור רשמי דורש ממשק סוחרים מיד2. עד שיש חיבור: טקסט מוכן להעתקה." },
  { key: "facebook", label: "פייסבוק", mode: "connect", maxLen: 2000, photo: "4:3", note: "פרסום לעמוד העסקי דרך הרשאה רשמית של Meta. Marketplace לא מאפשר פרסום אוטומטי." },
  { key: "instagram", label: "אינסטגרם", mode: "connect", maxLen: 2000, photo: "1:1", note: "פרסום לחשבון עסקי דרך הרשאה רשמית של Meta." },
  { key: "whatsapp", label: "וואטסאפ", mode: "manual", maxLen: 700, photo: "4:3", note: "הודעה מוכנה לשליחה ללקוח, לקבוצה או לסטטוס. נשלח ממכשיר הסוחר." },
];
export const channelDef = (k: ChannelKey) => CHANNELS.find((c) => c.key === k)!;

export type PubStatus = "draft" | "scheduled" | "active" | "removed" | "failed";
export const PUB_STATUS_HE: Record<PubStatus, string> = { draft: "טיוטה", scheduled: "מתוזמן", active: "פעילה", removed: "הוסרה", failed: "נכשל" };

export interface ChannelPub {
  status: PubStatus; title?: string; text?: string;
  /** Price the ad shows (to spot channels left behind after a price change). */
  price?: number | null;
  scheduledAt?: string | null; publishedAt?: string | null; removedAt?: string | null; error?: string | null;
  /** Done in a demo account: nothing reached the outside service. */
  simulated?: boolean;
  /** Published by hand (copied / shared): the dealer marked it, the system did not post it. */
  manual?: boolean;
}
export interface PubEvent { at: string; channel: ChannelKey; action: "publish" | "update" | "remove" | "schedule" | "copy"; ok: boolean; msg: string; simulated?: boolean }
export interface Marketing { channels?: Partial<Record<ChannelKey, ChannelPub>>; history?: PubEvent[]; options?: AdOptions }

/** Connected accounts for the "connect" channels (no passwords: an official authorization, here simulated in demo). */
export interface ChannelAccount { connected: boolean; name?: string; at?: string; auto?: boolean; simulated?: boolean }
export type ChannelAccounts = Partial<Record<ChannelKey, ChannelAccount>>;

export type AdStyle = "short" | "detailed" | "factual";
export const STYLE_HE: Record<AdStyle, string> = { short: "קצר ולעניין", detailed: "מפורט", factual: "ענייני, בלי קישוטים" };
export const EMPHASIS = { price: "מחיר", condition: "מצב ותחזוקה", economy: "חיסכון בדלק", family: "רכב משפחתי", first: "רכב ראשון", finance: "אפשרות מימון" } as const;
export type Emphasis = keyof typeof EMPHASIS;
export interface AdOptions { style: AdStyle; emphasis: Emphasis[]; channels: ChannelKey[] }
export const DEFAULT_OPTIONS: AdOptions = { style: "detailed", emphasis: ["condition"], channels: ["automoto", "yad2", "facebook", "whatsapp"] };

export interface AdTemplate { id: string; name: string; body: string }
export const TEMPLATE_FIELDS: [string, string][] = [
  ["{רכב}", "יצרן, דגם ושנה"], ["{קמ}", "קילומטראז׳"], ["{יד}", "יד"], ["{גיר}", "תיבת הילוכים"], ["{דלק}", "סוג דלק"], ["{צבע}", "צבע"],
  ["{עיר}", "עיר"], ["{מחיר}", "מחיר"], ["{בוצע}", "מה בוצע ברכב"], ["{עסק}", "שם העסק"], ["{טלפון}", "טלפון"],
];
export const DEFAULT_TEMPLATE: AdTemplate = {
  id: "default", name: "התבנית הבסיסית",
  body: "{רכב} למכירה\n{קמ} · יד {יד} · {גיר}\n{בוצע}\nמחיר: {מחיר}\n{עסק} · {טלפון}",
};

/** What the car file says that an ad may claim. Nothing else goes into generated copy. */
export interface AdFacts {
  car: string; make: string; model: string; year: number; km?: number; hand?: number; gearbox?: string; fuel?: string; color?: string; city?: string;
  price?: number; done: string[]; description?: string; business: string; phone: string;
}
/** Done prep tasks that become claims, worded as what was done (not as a guarantee). */
const DONE_CLAIM: Record<string, string> = {
  test: "עבר טסט לאחרונה", service: "בוצע טיפול תקופתי", tires: "הוחלפו צמיגים", brakes: "טופלו הבלמים",
  battery: "הותקן מצבר חדש", polish: "עבר ניקוי יסודי ופוליש", paint: "בוצעו עבודות צבע / פחחות",
};

export function adFacts(c: DealerCar, dealer: { business_name: string; phone: string }): AdFacts {
  const done = c.tasks.filter((t) => t.done && DONE_CLAIM[t.key]).map((t) => DONE_CLAIM[t.key]);
  return {
    car: `${makeHe(c.make)} ${c.model} ${c.year}`, make: makeHe(c.make), model: c.model, year: c.year,
    km: c.km ?? undefined, hand: c.hand ?? undefined,
    gearbox: c.gearbox ? GEARBOX_HE[c.gearbox as keyof typeof GEARBOX_HE] : undefined,
    fuel: c.fuel ? FUEL_HE[c.fuel as Fuel] : undefined, color: c.color ?? undefined, city: c.city ?? undefined,
    price: c.target_price ?? undefined, done: [...new Set(done)], description: c.description ?? undefined,
    business: dealer.business_name, phone: dealer.phone,
  };
}

const num = (n?: number) => (n ? n.toLocaleString("he-IL") : "");
const price = (n?: number) => (n ? `₪${n.toLocaleString("he-IL")}` : "");

/** Fill a template; lines whose fields are all empty disappear. */
export function fillTemplate(body: string, f: AdFacts): string {
  const map: Record<string, string> = {
    "{רכב}": f.car, "{קמ}": f.km ? `${num(f.km)} ק״מ` : "", "{יד}": f.hand ? String(f.hand) : "", "{גיר}": f.gearbox ?? "", "{דלק}": f.fuel ?? "",
    "{צבע}": f.color ?? "", "{עיר}": f.city ?? "", "{מחיר}": price(f.price), "{בוצע}": f.done.join(", "), "{עסק}": f.business, "{טלפון}": f.phone,
  };
  return body.split("\n").map((line) => {
    const fields = line.match(/\{[^}]+\}/g) ?? [];
    if (fields.length && fields.every((k) => !map[k])) return null;
    return line.replace(/\{[^}]+\}/g, (k) => map[k] ?? k).replace(/(\s·\s)+$/, "").replace(/^(\s·\s)+/, "").replace(/·\s+·/g, "·").replace(/יד\s+·/, "").trim();
  }).filter((l): l is string => l !== null && l !== "").join("\n");
}

const specLine = (f: AdFacts) => [f.km ? `${num(f.km)} ק״מ` : "", f.hand ? `יד ${f.hand}` : "", f.gearbox ?? "", f.fuel ?? "", f.color ?? ""].filter(Boolean).join(" · ");
const EMPH_LINE: Record<Emphasis, (f: AdFacts) => string | null> = {
  price: (f) => (f.price ? `מחיר הוגן: ${price(f.price)}` : null),
  condition: (f) => (f.done.length ? `מה בוצע ברכב לפני המכירה: ${f.done.join(", ")}.` : null),
  economy: (f) => (f.fuel === "היברידי" || f.fuel === "חשמלי" || f.fuel === "פלאג-אין" ? `${f.fuel}, חסכוני בהוצאות השוטפות.` : null),
  family: () => "מתאים למשפחה.",
  first: () => "מתאים כרכב ראשון.",
  finance: () => "אפשרות למימון (בכפוף לאישור הגוף המממן).",
};

/** Copy for one channel, built only from the facts. */
export function buildAd(f: AdFacts, channel: ChannelKey, o: Pick<AdOptions, "style" | "emphasis">): { title: string; text: string } {
  const title = `${f.car}${f.km ? ` · ${num(f.km)} ק״מ` : ""}`;
  const spec = specLine(f);
  const emph = o.emphasis.map((e) => EMPH_LINE[e](f)).filter((x): x is string => !!x && !(o.style === "factual" && /מתאים/.test(x)));
  const contact = `${f.business} · ${f.phone}`;
  const where = f.city ? `נמצא ב${f.city}.` : "";
  const desc = o.style === "detailed" && f.description ? f.description : "";
  let lines: string[];
  switch (channel) {
    case "whatsapp":
      lines = [`*${f.car}*`, spec, f.done.length && o.style !== "short" ? `✓ ${f.done.join(" ✓ ")}` : "", f.price ? `מחיר: *${price(f.price)}*` : "", `לפרטים: ${f.phone}`];
      break;
    case "instagram":
      lines = [`${f.car} 🚗`, spec, ...emph.slice(0, o.style === "short" ? 1 : 3), f.price ? `💰 ${price(f.price)}` : "", where, `📞 ${f.phone}`, "",
        ["#רכב_יד2", `#${f.make.replace(/\s/g, "_")}`, `#${(f.make + "_" + f.model).replace(/\s/g, "_")}`, "#רכבים_למכירה", f.city ? `#${f.city.replace(/\s/g, "_")}` : ""].filter(Boolean).join(" ")];
      break;
    case "facebook":
      lines = [o.style === "factual" ? `${f.car} למכירה` : `${f.car} למכירה 🚗`, spec, "", ...(desc ? [desc, ""] : []), ...emph, f.price ? `מחיר: ${price(f.price)}` : "", where, "", `לתיאום ראייה: ${contact}`];
      break;
    case "yad2":
      lines = [`${f.car}`, spec, ...(desc ? [desc] : []), ...emph, where, `${f.business}, סוחר מאומת. ${f.phone}`];
      break;
    default:
      lines = [desc || `${f.car}, ${spec}.`, ...emph, where];
  }
  const text = lines.filter((l, i, a) => l !== "" || (i > 0 && a[i - 1] !== "")).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return { title, text: text.slice(0, channelDef(channel).maxLen) };
}

/**
 * Numbers in ad copy that the car file does not support (a km figure, year, price or phone that was
 * not given). Used to warn before publishing AI-written or edited copy.
 */
export function unsupportedNumbers(text: string, f: AdFacts): string[] {
  const allowed = new Set<string>();
  const add = (n?: number | string) => { if (n === undefined || n === null || n === "") return; const s = String(n).replace(/\D/g, ""); if (s) { allowed.add(s); allowed.add(String(Math.round(Number(s) / 1000))); } };
  [f.km, f.hand, f.year, f.price, f.phone, f.model].forEach(add);
  for (const m of (f.description ?? "").match(/\d[\d,.]*/g) ?? []) add(m);
  const out: string[] = [];
  for (const m of text.match(/\d[\d,.]*/g) ?? []) {
    const s = m.replace(/\D/g, "");
    if (s.length < 2 || allowed.has(s)) continue;
    if ([...allowed].some((a) => a.length > 4 && a.includes(s))) continue;
    out.push(m);
  }
  return [...new Set(out)];
}

/** Recommended posting times. General practice until the dealer has enough own results to learn from. */
export const POST_TIMES = [
  { day: "ראשון עד חמישי", time: "19:00–21:00", why: "אחרי שעות העבודה, זמן גלילה ושיחות טלפון" },
  { day: "שישי", time: "09:00–12:00", why: "בוקר פנוי לתכנון ראייה בסוף השבוע" },
  { day: "מוצאי שבת", time: "20:00–22:00", why: "פתיחת שבוע, הרבה חיפושים" },
];

/** Next recommended slot after `from` (local time): weekday evening 19:30, Friday 10:00, Saturday 20:30. */
export function nextSlot(from = new Date()): Date {
  for (let i = 0; i < 8; i++) {
    const d = new Date(from); d.setDate(d.getDate() + i);
    const wd = d.getDay();
    const [h, m] = wd === 5 ? [10, 0] : wd === 6 ? [20, 30] : [19, 30];
    d.setHours(h, m, 0, 0);
    if (d.getTime() > from.getTime() + 15 * 60000) return d;
  }
  return new Date(from.getTime() + 3600e3);
}

export interface PubTip { key: string; text: string; action?: "price" | "photos" | "text" | "publish" | "update" }

/**
 * Recommendations from what the system actually knows: the car file, its channels, leads and the
 * market estimate. No invented views or reach.
 */
export function marketingTips(c: DealerCar, opts: { leads?: Lead[]; value?: { estimate: number; low: number; high: number } | null; now?: Date } = {}): PubTip[] {
  if (c.status === "sold" || c.status === "tracking") return [];
  const out: PubTip[] = [];
  const m = (c.marketing ?? {}) as Marketing;
  const ch = m.channels ?? {};
  const active = (Object.keys(ch) as ChannelKey[]).filter((k) => ch[k]?.status === "active");
  if (c.photos.length < 6) out.push({ key: "photos", text: `יש ${c.photos.length} תמונות. מודעות עם 8 תמונות ומעלה (חוץ, פנים, לוח מחוונים, תא מטען) מקבלות יותר פניות.`, action: "photos" });
  if (!c.description || c.description.length < 60) out.push({ key: "text", text: "התיאור קצר. כדאי לכתוב מה בוצע ברכב ולמי הוא מתאים.", action: "text" });
  const stale = active.filter((k) => ch[k]?.price && c.target_price && ch[k]!.price !== c.target_price);
  if (stale.length) out.push({ key: "stale", text: `המחיר עודכן, אבל ב־${stale.map((k) => channelDef(k).label).join(", ")} עדיין מופיע המחיר הקודם.`, action: "update" });
  if (opts.value && c.target_price) {
    if (c.target_price > opts.value.high) out.push({ key: "price_high", text: `המחיר (₪${c.target_price.toLocaleString("he-IL")}) מעל טווח המחירים המבוקשים לרכבים דומים (₪${opts.value.low.toLocaleString("he-IL")}–₪${opts.value.high.toLocaleString("he-IL")}).`, action: "price" });
    else if (c.target_price < opts.value.low) out.push({ key: "price_low", text: "המחיר מתחת לטווח של רכבים דומים. אם אין סיבה לכך, אפשר לשקול להעלות.", action: "price" });
  }
  if ((c.status === "ready" || c.status === "published") && active.length < 2) out.push({ key: "reach", text: "הרכב מפורסם בפחות משני ערוצים. פרסום ביד2 ובפייסבוק מגדיל את מספר הקונים שרואים אותו.", action: "publish" });
  const leads = opts.leads ?? [];
  const firstPub = active.map((k) => ch[k]?.publishedAt).filter(Boolean).sort()[0];
  if (firstPub && !leads.length && ((opts.now ?? new Date()).getTime() - new Date(firstPub).getTime()) / 86400000 > 7) out.push({ key: "no_leads", text: "שבוע אחרי הפרסום ואין פניות. כדאי לבדוק מחיר ותמונות קודם.", action: "price" });
  return out;
}

/** Leads per channel: site leads came from the AutoMoto ad, WhatsApp leads from WhatsApp; calls and manual leads are unattributed. */
export function leadsByChannel(leads: (Pick<Lead, "source"> & { channel?: string | null })[]) {
  const out: Partial<Record<ChannelKey | "other", number>> = {};
  const ad = new Set<string>(CHANNELS.map((c) => c.key));
  for (const l of leads) {
    const ch = l.channel ?? (l.source === "site" ? "automoto" : l.source === "whatsapp" ? "whatsapp" : "other");
    const k = (ad.has(ch) ? ch : "other") as ChannelKey | "other";
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

/** The marketing record after an action on one channel, with the event logged (newest first, capped). */
export function withChannel(m: Marketing | null | undefined, k: ChannelKey, patch: Partial<ChannelPub>, ev?: Omit<PubEvent, "at" | "channel">): Marketing {
  const base = m ?? {};
  const prev = base.channels?.[k] ?? { status: "draft" as PubStatus };
  const history = ev ? [{ at: new Date().toISOString(), channel: k, ...ev }, ...(base.history ?? [])].slice(0, 60) : base.history ?? [];
  return { ...base, channels: { ...base.channels, [k]: { ...prev, ...patch } }, history };
}
