/**
 * Lead management: channel attribution, conversation history, an estimated interest score, reply
 * suggestions built from the car file, alternative cars from stock, reminders and conversion by source.
 * Pure functions; nothing here sends a message.
 */
import { makeHe } from "./i18n";
import type { DealerCar, Lead, LeadStatus } from "./dealerTypes";

export type LeadChannel = "automoto" | "yad2" | "facebook" | "instagram" | "whatsapp" | "phone" | "walkin" | "referral" | "other";
export const LEAD_CHANNEL_HE: Record<LeadChannel, string> = {
  automoto: "אתר AutoMoto", yad2: "יד2", facebook: "פייסבוק", instagram: "אינסטגרם", whatsapp: "וואטסאפ",
  phone: "שיחה נכנסת", walkin: "הגיע למגרש", referral: "המלצה", other: "אחר",
};
/** The legacy source column only knows these four; channels map onto them when a lead is saved. */
export const SOURCE_FOR: Record<LeadChannel, Lead["source"]> = {
  automoto: "site", whatsapp: "whatsapp", phone: "phone", yad2: "manual", facebook: "manual", instagram: "manual", walkin: "manual", referral: "manual", other: "manual",
};

export type LeadEventKind = "in" | "out" | "call" | "note" | "meeting" | "status";
export interface LeadEvent { at: string; kind: LeadEventKind; text: string; by?: "dealer" | "agent" | "system"; simulated?: boolean }
export const EVENT_HE: Record<LeadEventKind, string> = { in: "פנייה מהלקוח", out: "הודעה ללקוח", call: "שיחה", note: "הערה", meeting: "פגישה", status: "סטטוס" };

/** A lead row with the CRM columns. */
export type CrmLead = Lead & { channel?: LeadChannel | null; history?: LeadEvent[] | null; meeting_at?: string | null };

export const leadChannel = (l: Pick<CrmLead, "channel" | "source">): LeadChannel =>
  l.channel ?? (l.source === "site" ? "automoto" : l.source === "whatsapp" ? "whatsapp" : l.source === "phone" ? "phone" : "other");

/** The conversation, oldest first, with the original message as the first incoming event. */
export function timeline(l: CrmLead): LeadEvent[] {
  const ev = [...(l.history ?? [])];
  if (l.message && !ev.some((e) => e.kind === "in" && e.text === l.message)) ev.push({ at: l.created_at, kind: "in", text: l.message, by: "system" });
  return ev.sort((a, b) => a.at.localeCompare(b.at));
}

/** Still waiting for the dealer: open, and nothing went back to the customer since they last wrote. */
export function awaitingReply(l: CrmLead): boolean {
  if (l.status === "won" || l.status === "lost") return false;
  const ev = timeline(l);
  const lastIn = [...ev].reverse().find((e) => e.kind === "in");
  const lastOut = [...ev].reverse().find((e) => e.kind === "out" || e.kind === "call" || e.kind === "meeting");
  if (!lastOut) return l.status === "new" || !!lastIn;
  return !!lastIn && lastIn.at > lastOut.at;
}

const INTENTS = {
  visit: /לראות|לבוא|להגיע|מתי אפשר|פגישה|נסיעת מבחן|זמין|עדיין/,
  price: /מחיר|סופי|הנחה|כמה עולה|גמיש|אחרון/,
  finance: /מימון|הלוואה|תשלומים|פריסה|ליסינג/,
  details: /טסט|ק"מ|ק״מ|קילומטר|טיפול|יד |היסטורי|תאונ|מכונאי|בדיקה/,
  trade: /טרייד|להחליף|הרכב שלי|לקנות את שלי/,
  hesitant: /לחשוב|לדבר עם|אולי|בעלי|אשתי|בהמשך|לא בטוח/,
} as const;
export type Intent = keyof typeof INTENTS;
export const INTENT_HE: Record<Intent, string> = { visit: "רוצה לראות", price: "שואל על מחיר", finance: "מימון", details: "שואל על מצב הרכב", trade: "טרייד-אין", hesitant: "מתלבט" };

export function intents(l: CrmLead): Intent[] {
  const text = timeline(l).filter((e) => e.kind === "in").map((e) => e.text).join(" ");
  return (Object.keys(INTENTS) as Intent[]).filter((k) => INTENTS[k].test(text));
}

export interface Interest { score: number; level: "hot" | "warm" | "cold"; why: string[] }
export const LEVEL_HE = { hot: "חם", warm: "פושר", cold: "קר" } as const;

/** An estimate of how likely the lead is to buy, from what the conversation shows. Not a prediction. */
export function interestScore(l: CrmLead, now = new Date()): Interest {
  if (l.status === "won") return { score: 100, level: "hot", why: ["נסגרה עסקה"] };
  if (l.status === "lost") return { score: 0, level: "cold", why: ["סומן כלא רלוונטי"] };
  let s = 30; const why: string[] = [];
  const it = intents(l);
  if (it.includes("visit")) { s += 20; why.push("ביקש לראות את הרכב"); }
  if (it.includes("finance")) { s += 10; why.push("שאל על מימון"); }
  if (it.includes("price")) { s += 8; why.push("שאל על מחיר"); }
  if (it.includes("details")) { s += 8; why.push("שאל על מצב הרכב"); }
  if (it.includes("trade")) { s += 5; why.push("מציע רכב בטרייד"); }
  if (it.includes("hesitant")) { s -= 12; why.push("מתלבט או תלוי באחר"); }
  if (l.status === "meeting") { s += 20; why.push("נקבעה פגישה"); }
  if (l.meeting_at && new Date(l.meeting_at) > now) s += 5;
  const ins = timeline(l).filter((e) => e.kind === "in").length;
  if (ins > 1) { s += Math.min(15, (ins - 1) * 5); why.push(`פנה ${ins} פעמים`); }
  const hours = (now.getTime() - new Date(l.created_at).getTime()) / 3600e3;
  if (hours < 24) { s += 12; why.push("פנייה טרייה"); } else if (hours > 24 * 14) { s -= 15; why.push("פנייה ישנה"); }
  const score = Math.max(1, Math.min(99, Math.round(s)));
  return { score, level: score >= 70 ? "hot" : score >= 45 ? "warm" : "cold", why };
}

/** Cars in stock a buyer of `car` might take instead: ready or published, similar price, closest first. */
export function alternativesFor(car: Pick<DealerCar, "id" | "make" | "target_price"> | undefined, stock: DealerCar[], budget?: number | null, max = 3): DealerCar[] {
  const price = car?.target_price ?? budget ?? null;
  if (!price) return [];
  return stock
    .filter((c) => c.id !== car?.id && (c.status === "ready" || c.status === "published") && c.target_price && Math.abs(c.target_price - price) <= price * 0.2)
    .sort((a, b) => Math.abs(a.target_price! - price) - Math.abs(b.target_price! - price) - (a.make === car?.make ? 1 : 0) + (b.make === car?.make ? 1 : 0))
    .slice(0, max);
}

const first = (name: string) => name.trim().split(/\s+/)[0];
const DONE_SAY: Record<string, string> = { test: "עבר טסט לאחרונה", service: "בוצע טיפול", tires: "צמיגים הוחלפו", brakes: "בלמים טופלו", battery: "מצבר חדש" };

/** Next two sensible viewing slots (tomorrow onward, not Saturday). */
export function viewingSlots(now = new Date()): string[] {
  const out: string[] = [];
  for (let i = 1; out.length < 2 && i < 6; i++) {
    const d = new Date(now); d.setDate(d.getDate() + i);
    if (d.getDay() === 6) continue;
    const day = i === 1 ? "מחר" : d.toLocaleDateString("he-IL", { weekday: "long" });
    out.push(d.getDay() === 5 ? `${day} ב־10:00` : `${day} ב־17:30`);
  }
  return out;
}

export interface ReplySuggestion { key: string; label: string; text: string }

/**
 * Ready replies for the lead's questions. Built only from the car file (no promises on price, financing
 * approval or condition beyond what was recorded); the dealer edits before sending.
 */
export function suggestReplies(l: CrmLead, car: DealerCar | undefined, dealer: { contact_name: string; business_name: string }, alts: DealerCar[] = [], now = new Date()): ReplySuggestion[] {
  const hi = `היי ${first(l.name)}, כאן ${first(dealer.contact_name)} מ${dealer.business_name}.`;
  const name = car ? `${makeHe(car.make)} ${car.model} ${car.year}` : "הרכב";
  const slots = viewingSlots(now);
  const out: ReplySuggestion[] = [];
  const it = intents(l);
  if (car?.status === "sold") {
    const alt = alts.map((a) => `${makeHe(a.make)} ${a.model} ${a.year}${a.target_price ? ` (₪${a.target_price.toLocaleString("he-IL")})` : ""}`);
    out.push({ key: "sold", label: "הרכב נמכר + חלופות", text: `${hi} ה${name} כבר נמכר, מצטער.${alt.length ? ` יש לי רכבים דומים שיכולים להתאים: ${alt.join(", ")}. לשלוח פרטים?` : " אשמח לעדכן כשייכנס רכב דומה."}` });
    return out;
  }
  out.push({ key: "visit", label: "הזמנה לראות", text: `${hi} ה${name} זמין ומחכה לך. אפשר לבוא לראות ${slots.join(" או ")}. מה מתאים לך?` });
  if (it.includes("price") && car?.target_price) out.push({ key: "price", label: "מחיר", text: `${hi} המחיר המבוקש ל${name} הוא ₪${car.target_price.toLocaleString("he-IL")}. כדאי לבוא לראות את הרכב, ונדבר על הכול במקום.` });
  if (it.includes("details") && car) {
    const facts = [car.km ? `${car.km.toLocaleString("he-IL")} ק״מ` : "", car.hand ? `יד ${car.hand}` : "", ...car.tasks.filter((t) => t.done && DONE_SAY[t.key]).map((t) => DONE_SAY[t.key])].filter(Boolean);
    out.push({ key: "details", label: "פרטי הרכב", text: `${hi} לגבי ה${name}: ${facts.join(", ") || "אשמח לשלוח את כל הפרטים"}. אפשר לבדוק את הרכב בכל מכון שתבחר.` });
  }
  if (it.includes("finance")) out.push({ key: "finance", label: "מימון", text: `${hi} אפשר לבדוק אפשרויות מימון. האישור והתנאים נקבעים מול הגוף המממן. נעבור על זה כשתבוא לראות את הרכב?` });
  if (it.includes("trade")) out.push({ key: "trade", label: "טרייד-אין", text: `${hi} אפשר לבדוק טרייד-אין. תשלח שנתון, ק״מ ותמונות של הרכב שלך, ואחזור עם הצעה אחרי שנראה אותו.` });
  if (alts.length) out.push({ key: "alts", label: "רכבים חלופיים", text: `${hi} אם תרצה להשוות, יש אצלי גם ${alts.map((a) => `${makeHe(a.make)} ${a.model} ${a.year}${a.target_price ? ` (₪${a.target_price.toLocaleString("he-IL")})` : ""}`).join(", ")}.` });
  out.push({ key: "follow", label: "מעקב", text: `${hi} רציתי לבדוק אם ה${name} עדיין רלוונטי בשבילך. אשמח לעזור בכל שאלה.` });
  return out;
}

export interface ChannelStat { channel: LeadChannel; leads: number; meetings: number; won: number; rate: number }
const reachedMeeting = (l: CrmLead) => l.status === "meeting" || l.status === "won" || !!l.meeting_at || (l.history ?? []).some((e) => e.kind === "meeting");

/** Conversion by channel and overall, and the median time to first answer. */
export function leadStats(leads: CrmLead[]) {
  const by = new Map<LeadChannel, ChannelStat>();
  for (const l of leads) {
    const k = leadChannel(l);
    const s = by.get(k) ?? { channel: k, leads: 0, meetings: 0, won: 0, rate: 0 };
    s.leads++; if (reachedMeeting(l)) s.meetings++; if (l.status === "won") s.won++;
    by.set(k, s);
  }
  const channels = [...by.values()].map((s) => ({ ...s, rate: s.leads ? Math.round((s.won / s.leads) * 100) : 0 })).sort((a, b) => b.leads - a.leads);
  const closed = leads.filter((l) => l.status === "won" || l.status === "lost").length;
  const won = leads.filter((l) => l.status === "won").length;
  const firsts = leads.map((l) => { const e = (l.history ?? []).filter((x) => x.kind === "out" || x.kind === "call").sort((a, b) => a.at.localeCompare(b.at))[0]; return e ? (new Date(e.at).getTime() - new Date(l.created_at).getTime()) / 3600e3 : null; })
    .filter((h): h is number => h !== null && h >= 0).sort((a, b) => a - b);
  return {
    channels, total: leads.length, won, closed,
    conversion: leads.length ? Math.round((won / leads.length) * 100) : 0,
    meetings: leads.filter(reachedMeeting).length,
    medianFirstReplyHours: firsts.length ? Math.round(firsts[Math.floor(firsts.length / 2)] * 10) / 10 : null,
  };
}

export interface Reminder { leadId: string; kind: "reply" | "follow" | "meeting"; text: string; at?: string }
const OPEN: LeadStatus[] = ["new", "contacted", "meeting"];

/** What the dealer should do today: unanswered leads, follow-ups that are due, and upcoming meetings. */
export function leadReminders(leads: CrmLead[], now = new Date()): Reminder[] {
  const end = new Date(now); end.setHours(23, 59, 59, 999);
  const tomorrow = new Date(end); tomorrow.setDate(tomorrow.getDate() + 1);
  const out: Reminder[] = [];
  for (const l of leads) {
    if (!OPEN.includes(l.status)) continue;
    if (awaitingReply(l)) { const h = Math.round((now.getTime() - new Date(l.created_at).getTime()) / 3600e3); out.push({ leadId: l.id, kind: "reply", text: `${l.name} מחכה לתשובה${h >= 1 ? ` (${h < 48 ? `${h} שעות` : `${Math.round(h / 24)} ימים`})` : ""}` }); }
    else if (l.follow_up_at && new Date(l.follow_up_at) <= end) out.push({ leadId: l.id, kind: "follow", text: `לחזור ל${l.name}`, at: l.follow_up_at });
    if (l.meeting_at && new Date(l.meeting_at) >= now && new Date(l.meeting_at) <= tomorrow) out.push({ leadId: l.id, kind: "meeting", text: `פגישה עם ${l.name}`, at: l.meeting_at });
  }
  return out;
}

/** The lead after an event, with the event logged (newest last, capped). */
export function withEvent(l: CrmLead, e: Omit<LeadEvent, "at"> & { at?: string }): LeadEvent[] {
  return [...(l.history ?? []), { at: e.at ?? new Date().toISOString(), ...e }].slice(-80);
}

/** Lead reply settings (the dealer's profile): suggest replies, or send automatically where a connected channel allows it. */
export interface LeadSettings { reply_mode: "suggest" | "auto"; auto_hours?: string }
export const DEFAULT_LEAD_SETTINGS: LeadSettings = { reply_mode: "suggest" };
