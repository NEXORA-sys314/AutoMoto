import type { SupabaseClient } from "@supabase/supabase-js";
import { COST_PRESETS } from "./flip";
import { newTaskId, type DealerCar, type PrepTask } from "./dealerTypes";

/**
 * Starter data for a demo dealer account, so a customer demo shows inventory and leads at work:
 * cars at every stage (in prep, ready, published, sold this month) and leads linked to them.
 * Written once per account (flag `demo_seeded` on the user), into the account's own rows only.
 * Photos are Wikimedia Commons pictures of the same models (as in the demo deal feed).
 */
const W = "https://upload.wikimedia.org/wikipedia/commons/thumb/";
const PHOTOS: Record<string, string[]> = {
  mazda3: [`${W}b/b8/2014_Mazda3_(BM)_SKYACTIV_hatchback_(2014-03-15)_01.jpg/500px-2014_Mazda3_(BM)_SKYACTIV_hatchback_(2014-03-15)_01.jpg`,
    `${W}f/f1/2015_Mazda3_Sport_GX_in_Snowflake_White_Pearl%2C_Rear_Right.jpg/500px-2015_Mazda3_Sport_GX_in_Snowflake_White_Pearl%2C_Rear_Right.jpg`],
  picanto: [`${W}8/8d/2018_Kia_Picanto_3_Automatic_1.2_Front.jpg/500px-2018_Kia_Picanto_3_Automatic_1.2_Front.jpg`,
    `${W}a/a7/2018_Kia_Picanto_3_Automatic_1.2_Rear.jpg/500px-2018_Kia_Picanto_3_Automatic_1.2_Rear.jpg`],
  i20: [`${W}2/2e/2018_Hyundai_i20_SE_T-GDi_1.0.jpg/500px-2018_Hyundai_i20_SE_T-GDi_1.0.jpg`,
    `${W}7/7d/2018_Hyundai_i20_SE_MPi_1.2_Rear.jpg/500px-2018_Hyundai_i20_SE_MPi_1.2_Rear.jpg`],
  octavia: [`${W}9/94/2015_%C5%A0koda_Octavia_in_Brilliant_Silver_Metallic%2C_front_right%2C_06-05-2025.jpg/500px-2015_%C5%A0koda_Octavia_in_Brilliant_Silver_Metallic%2C_front_right%2C_06-05-2025.jpg`,
    `${W}e/e2/2015_%C5%A0koda_Octavia_in_Brilliant_Silver_Metallic%2C_rear_right%2C_06-05-2025.jpg/500px-2015_%C5%A0koda_Octavia_in_Brilliant_Silver_Metallic%2C_rear_right%2C_06-05-2025.jpg`],
  sportage: [`${W}b/b2/Kia_Sportage_2.0_CRDi_AWD_Platinum_Edition_(III%2C_Facelift)_%E2%80%93_Frontansicht%2C_4._Mai_2014%2C_D%C3%BCsseldorf.jpg/500px-Kia_Sportage_2.0_CRDi_AWD_Platinum_Edition_(III%2C_Facelift)_%E2%80%93_Frontansicht%2C_4._Mai_2014%2C_D%C3%BCsseldorf.jpg`],
  p208: [`${W}9/9c/2017_Peugeot_208_Active_1.2_facelift_Front.jpg/500px-2017_Peugeot_208_Active_1.2_facelift_Front.jpg`,
    `${W}b/b7/2017_Peugeot_208_Active_1.2_facelift_Rear.jpg/500px-2017_Peugeot_208_Active_1.2_facelift_Rear.jpg`],
  qashqai: [`${W}f/f1/Nissan_Qashqai_2017.jpg/500px-Nissan_Qashqai_2017.jpg`, `${W}e/e0/Nissan_Qashqai_2017_(rear).jpg/500px-Nissan_Qashqai_2017_(rear).jpg`],
  clio: [`${W}0/03/2018_Renault_Clio_GT_Line_TCE_900cc_Front.jpg/500px-2018_Renault_Clio_GT_Line_TCE_900cc_Front.jpg`,
    `${W}a/a0/2018_Renault_Clio_GT_Line_TCE_900cc_Rear.jpg/500px-2018_Renault_Clio_GT_Line_TCE_900cc_Rear.jpg`],
};

const t = (key: string, done = false, cost?: number, actual?: number): PrepTask => {
  const p = COST_PRESETS.find((c) => c.key === key)!;
  return { id: newTaskId(), key, label: p.label, cost: cost ?? p.amount, done, ...(actual !== undefined ? { actual } : {}) };
};
const custom = (label: string, cost: number, done = false): PrepTask => ({ id: newTaskId(), key: "custom", label, cost, done });
const day = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
const hoursAgo = (h: number) => new Date(Date.now() - h * 3600e3).toISOString();
const inDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(10, 0, 0, 0); return d.toISOString(); };

/** Demo publishing record: the given channels active since `daysAgo`, all simulated (nothing was posted anywhere). */
function demoMarketing(price: number, daysAgo: number, channels: string[]) {
  const at = new Date(Date.now() - daysAgo * 86400000).toISOString();
  const label: Record<string, string> = { automoto: "אתר AutoMoto", yad2: "יד2", facebook: "פייסבוק" };
  return {
    channels: Object.fromEntries(channels.map((k) => [k, { status: "active", price, publishedAt: at, simulated: true }])),
    history: channels.map((k) => ({ at, channel: k, action: "publish", ok: true, msg: `הדמיה: פורסם ב${label[k]}`, simulated: true })),
  };
}

export function demoCars(): Partial<DealerCar>[] {
  // Planned profit as it was at purchase: target price less purchase and the prep estimate.
  return demoRows().map((c) => ({ ...c, planned_profit: (c.target_price ?? 0) - (c.bought_price ?? 0) - (c.tasks ?? []).reduce((s, t) => s + t.cost, 0) }));
}

function demoRows(): Partial<DealerCar>[] {
  return [
    { make: "Mazda", model: "3", year: 2016, km: 142000, hand: 2, plate: "12-345-67", color: "לבן", gearbox: "automatic", city: "חיפה", photos: PHOTOS.mazda3,
      bought_price: 38000, target_price: 47900, planned_profit: 5000, bought_at: day(3), status: "prep",
      tasks: [t("paint", false, 1800), t("test"), t("wash"), t("polish", true, undefined, 480), custom("מגני רפש", 120)] },
    { make: "Kia", model: "Picanto", year: 2015, km: 98000, hand: 2, plate: "456-78-901", color: "אדום", gearbox: "automatic", city: "קריות", photos: PHOTOS.picanto,
      bought_price: 24000, target_price: 31900, planned_profit: 4000, bought_at: day(5), status: "prep",
      tasks: [t("service"), t("brakes"), t("wash"), t("transfer", true)] },
    { make: "Hyundai", model: "i20", year: 2017, km: 87000, hand: 1, plate: "34-567-81", color: "כסוף", gearbox: "automatic", city: "עכו", photos: PHOTOS.i20,
      bought_price: 33000, target_price: 41900, planned_profit: 5000, bought_at: day(10), status: "prep",
      tasks: [t("test", true, undefined, 1450), t("tires", false, 1600), t("battery"), t("polish")] },
    { make: "Skoda", model: "Octavia", year: 2016, km: 156000, hand: 2, plate: "78-912-34", color: "כסוף", gearbox: "automatic", city: "חיפה", photos: PHOTOS.octavia,
      bought_price: 41000, target_price: 52900, planned_profit: 6000, bought_at: day(12), status: "ready",
      tasks: [t("test", true), t("wash", true), t("service", true), t("transfer", true)] },
    { make: "Kia", model: "Sportage", year: 2016, km: 134000, hand: 3, plate: "61-224-35", color: "שחור", gearbox: "automatic", city: "נהריה", photos: PHOTOS.sportage,
      bought_price: 52000, target_price: 64900, planned_profit: 7000, bought_at: day(38), status: "published",
      description: "קיה ספורטז׳ 2016, אוטומט, שמורה, טסט לשנה, טיפולים במוסך מורשה.",
      marketing: demoMarketing(64900, 36, ["automoto", "yad2"]),
      tasks: [t("test", true, undefined, 600), t("polish", true, undefined, 450), t("brakes", true, undefined, 950), t("ads", true, undefined, 200)] },
    { make: "Peugeot", model: "208", year: 2020, km: 52000, hand: 1, plate: "209-45-701", color: "לבן", gearbox: "automatic", city: "קריות", photos: PHOTOS.p208,
      bought_price: 49000, target_price: 58900, planned_profit: 6000, bought_at: day(18), status: "published",
      description: "פיג׳ו 208 2020, יד ראשונה, 52 אלף ק״מ, מצב מצוין.",
      marketing: demoMarketing(58900, 15, ["automoto", "facebook"]),
      tasks: [t("wash", true), t("polish", true), t("ads", true)] },
    { make: "Nissan", model: "Qashqai", year: 2018, km: 112000, hand: 2, plate: "88-731-52", color: "אפור", gearbox: "automatic", city: "חיפה", photos: PHOTOS.qashqai,
      bought_price: 58000, target_price: 69900, planned_profit: 7000, bought_at: day(30), status: "sold", sold_price: 68500, sold_at: day(4),
      tasks: [t("paint", true, 1400, 1900), t("test", true, undefined, 600), t("service", true, undefined, 900), t("transfer", true, undefined, 300)] },
    { make: "Renault", model: "Clio", year: 2020, km: 61000, hand: 1, plate: "301-77-416", color: "כחול", gearbox: "manual", city: "עכו", photos: PHOTOS.clio,
      bought_price: 36000, target_price: 44900, planned_profit: 5000, bought_at: day(26), status: "sold", sold_price: 44000, sold_at: day(1),
      tasks: [t("wash", true), t("test", true), t("ads", true)] },
    // Earlier sales, so the business performance has a few months to show.
    { make: "Mazda", model: "3", year: 2017, km: 118000, hand: 2, plate: "52-418-63", color: "אדום", gearbox: "automatic", city: "חיפה", photos: [],
      bought_price: 46000, target_price: 55900, bought_at: day(70), status: "sold", sold_price: 55500, sold_at: day(55),
      tasks: [t("test", true, undefined, 600), t("service", true, undefined, 1100), t("polish", true, undefined, 450)] },
    { make: "Kia", model: "Picanto", year: 2016, km: 91000, hand: 2, plate: "64-120-58", color: "לבן", gearbox: "automatic", city: "קריות", photos: [],
      bought_price: 26000, target_price: 33900, bought_at: day(60), status: "sold", sold_price: 33000, sold_at: day(47),
      tasks: [t("wash", true), t("test", true), t("transfer", true)] },
    { make: "Toyota", model: "Corolla", year: 2015, km: 171000, hand: 3, plate: "27-635-90", color: "כסוף", gearbox: "automatic", city: "עכו", photos: [],
      bought_price: 42000, target_price: 53900, bought_at: day(95), status: "sold", sold_price: 49500, sold_at: day(52),
      tasks: [t("brakes", true, undefined, 1300), t("tires", true, 1600, 2400), t("test", true, undefined, 600), custom("החלפת מצמד", 3200, true)] },
    { make: "Hyundai", model: "i10", year: 2017, km: 76000, hand: 1, plate: "71-903-24", color: "כחול", gearbox: "automatic", city: "נהריה", photos: [],
      bought_price: 30000, target_price: 37900, bought_at: day(110), status: "sold", sold_price: 37500, sold_at: day(88),
      tasks: [t("wash", true), t("polish", true), t("test", true)] },
  ];
}

/** Leads for the seeded cars (`ids` in the order of demoCars()). */
function demoLeads(ids: string[]) {
  const [mazda, picanto, i20, octavia, sportage, p208, qashqai, , mazdaOld, picantoOld, corolla, i10] = ids;
  const ev = (h: number, kind: string, text: string) => ({ at: hoursAgo(h), kind, text, by: kind === "in" ? "system" : "dealer" });
  return [
    { name: "אבי כהן", phone: "0521234567", message: "הספורטז׳ עדיין זמינה? אפשר לבוא לראות מחר בערב?", source: "site", channel: "automoto", status: "new", car_id: sportage, created_at: hoursAgo(1) },
    { name: "שירן גבאי", phone: "0547654321", message: "מה המחיר הסופי על ה־208? יש אפשרות למימון?", source: "manual", channel: "facebook", status: "new", car_id: p208, created_at: hoursAgo(3) },
    { name: "מירב לוי", phone: "0549876543", message: "יש טסט לאוקטביה? כמה ק״מ בדיוק?", source: "manual", channel: "yad2", status: "contacted", car_id: octavia, follow_up_at: new Date().toISOString(), created_at: hoursAgo(26),
      history: [ev(26, "in", "יש טסט לאוקטביה? כמה ק״מ בדיוק?"), ev(25, "out", "היי מירב, 156 אלף ק״מ, עברה טסט לאחרונה. מתי נוח לך לבוא?"), ev(4, "in", "ואפשר לבדוק אותה במכון?")] },
    { name: "יוסי מזרחי", phone: "0505551234", source: "phone", channel: "phone", status: "meeting", car_id: sportage, follow_up_at: inDays(1), meeting_at: inDays(1), notes: "מגיע עם המכונאי שלו. להכין היסטוריית טיפולים.", created_at: hoursAgo(50),
      history: [ev(50, "call", "התקשר מהמודעה ביד2. שאל על טיפולים ובלמים."), ev(49, "meeting", "נקבעה פגישה למחר")] },
    { name: "דנה אברהם", phone: "0533334444", message: "מעוניינת ב־208, אבל צריכה לדבר עם בעלי", source: "site", channel: "automoto", status: "contacted", car_id: p208, follow_up_at: inDays(-1), created_at: hoursAgo(80),
      history: [ev(80, "in", "מעוניינת ב־208, אבל צריכה לדבר עם בעלי"), ev(79, "out", "בשמחה, אני כאן לכל שאלה. אפשר גם לבוא יחד לראות.")] },
    { name: "רון שטרן", phone: "0526667788", message: "מחפש רכב קטן לבת שלי. מתי הפיקנטו תהיה מוכנה?", source: "whatsapp", channel: "whatsapp", status: "contacted", car_id: picanto, follow_up_at: inDays(3), created_at: hoursAgo(30),
      history: [ev(30, "in", "מחפש רכב קטן לבת שלי. מתי הפיקנטו תהיה מוכנה?"), ev(29, "out", "היי רון, היא בהכנה. אעדכן אותך ברגע שתהיה מוכנה.")] },
    { name: "לימור חדד", phone: "0508889900", source: "manual", channel: "walkin", status: "new", car_id: i20, message: "ראתה את ה־i20 במגרש, ביקשה שנחזור אליה", created_at: hoursAgo(6) },
    { name: "משה פרץ", phone: "0541112233", source: "manual", channel: "yad2", status: "won", car_id: qashqai, notes: "נמכר. ביקש שנודיע לו על SUV נוסף לאח שלו.", created_at: hoursAgo(170),
      history: [ev(170, "in", "הקשקאי זמין? אפשר לראות היום?"), ev(169, "out", "כן, מחכה לך עד 19:00."), ev(150, "meeting", "הגיע לראות, נסיעת מבחן"), ev(100, "status", "נסגר")] },
    { name: "טל ביטון", phone: "0532221100", message: "יש מאזדה 3 עד 45 אלף?", source: "whatsapp", channel: "whatsapp", status: "lost", car_id: mazda, notes: "קנה במקום אחר.", created_at: hoursAgo(120),
      history: [ev(120, "in", "יש מאזדה 3 עד 45 אלף?"), ev(96, "out", "יש מאזדה 3 2016 בהכנה, ב־47,900."), ev(90, "status", "לא רלוונטי")] },
    { name: "עידו נחום", phone: "0524443322", source: "manual", channel: "facebook", status: "won", car_id: mazdaOld, created_at: hoursAgo(24 * 62) },
    { name: "רותם אלון", phone: "0546665544", source: "site", channel: "automoto", status: "won", car_id: picantoOld, created_at: hoursAgo(24 * 52) },
    { name: "גיל שמש", phone: "0507778899", source: "manual", channel: "yad2", status: "won", car_id: corolla, created_at: hoursAgo(24 * 58) },
    { name: "נועה קדם", phone: "0529990011", source: "manual", channel: "yad2", status: "won", car_id: i10, created_at: hoursAgo(24 * 92) },
    { name: "אלי רביבו", phone: "0533332211", source: "manual", channel: "facebook", status: "lost", car_id: corolla, created_at: hoursAgo(24 * 80) },
  ];
}

/**
 * Fills an empty demo account once. Returns true when it wrote data. Never touches an account that
 * already has cars or leads, or one that was seeded before (so deleted samples stay deleted).
 */
export async function seedDemo(sb: SupabaseClient): Promise<boolean> {
  const { data: u } = await sb.auth.getUser();
  if (!u.user || u.user.user_metadata?.demo_seeded) return false;
  const [c, l] = await Promise.all([
    // Deals in tracking aren't stock: a demo that tracked a car first still gets its sample inventory.
    sb.from("automoto_dealer_cars").select("id", { count: "exact", head: true }).neq("status", "tracking"),
    sb.from("automoto_leads").select("id", { count: "exact", head: true }),
  ]);
  if ((c.count ?? 0) > 0 || (l.count ?? 0) > 0) { await sb.auth.updateUser({ data: { demo_seeded: true } }); return false; }
  const cars = demoCars();
  const { data: rows, error } = await sb.from("automoto_dealer_cars").insert(cars).select("id,plate");
  if (error || !rows) return false;
  const ids = cars.map((car) => rows.find((r) => r.plate === car.plate)?.id ?? null) as string[];
  await sb.from("automoto_leads").insert(demoLeads(ids));
  // Sample business settings (fixed costs and a sales pace), so overhead and the result after fixed costs show something.
  const { data: biz } = await sb.from("automoto_business").select("user_id").maybeSingle();
  if (!biz) await sb.from("automoto_business").insert({ user_id: u.user.id, monthly_sales: 3, target_profit: 5000, target_days: 30,
    fixed_costs: [{ key: "rent", label: "שכירות מגרש", monthly: 6000 }, { key: "insurance", label: "ביטוח", monthly: 1500 }, { key: "marketing", label: "פרסום", monthly: 1200 }] });
  await sb.auth.updateUser({ data: { demo_seeded: true } });
  return true;
}
