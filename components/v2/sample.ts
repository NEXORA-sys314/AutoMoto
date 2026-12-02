/**
 * Sample data for the V2 design preview only. Every screen that shows it is marked
 * "הדמיית עיצוב • נתוני דוגמה". In the wiring phase each list is replaced by the
 * existing live source (findDeals, automoto_dealer_cars, automoto_leads, valueCar …).
 */
const u = (id: string, w = 800) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`;
export const IMG = {
  hero: "/hero/car-on.webp",
  i20: u("photo-1541899481282-d53bffe3c35d"),
  corolla: u("photo-1555215695-3004980ad54e"),
  picanto: u("photo-1590362891991-f776e747a588"),
  mazda: u("photo-1552519507-da3b142c6e3d"),
  yaris: u("photo-1580273916550-e323be2ae537"),
  tucson: u("photo-1519641471654-76ce0107ad1b"),
  octavia: u("photo-1542362567-b07e54358753"),
  niro: u("photo-1593941707882-a5bba14938c7"),
};

export interface SDeal { id: string; make: string; model: string; year: number; km: number; hand: number; city: string; ask: number; market: number; source: string; ago: string; img: string; speed: "fast" | "medium" | "slow" }
export const DEALS: SDeal[] = [
  { id: "d1", make: "Hyundai", model: "i20", year: 2018, km: 98000, hand: 2, city: "חיפה", ask: 24000, market: 32000, source: "יד2", ago: "לפני 18 דק׳", img: IMG.i20, speed: "fast" },
  { id: "d2", make: "Toyota", model: "Corolla", year: 2019, km: 120000, hand: 2, city: "פתח תקווה", ask: 49000, market: 61000, source: "Marketplace", ago: "לפני שעה", img: IMG.corolla, speed: "fast" },
  { id: "d3", make: "Kia", model: "Picanto", year: 2020, km: 65000, hand: 1, city: "ראשון לציון", ask: 29000, market: 35000, source: "יד2", ago: "לפני 3 שע׳", img: IMG.picanto, speed: "fast" },
  { id: "d4", make: "Mazda", model: "3", year: 2017, km: 142000, hand: 3, city: "באר שבע", ask: 38000, market: 46000, source: "יד2", ago: "לפני 5 שע׳", img: IMG.mazda, speed: "medium" },
  { id: "d5", make: "Toyota", model: "Yaris", year: 2018, km: 88000, hand: 2, city: "נתניה", ask: 41000, market: 47500, source: "Carwiz", ago: "אתמול", img: IMG.yaris, speed: "medium" },
  { id: "d6", make: "Hyundai", model: "Tucson", year: 2017, km: 156000, hand: 2, city: "עפולה", ask: 52000, market: 63000, source: "Marketplace", ago: "אתמול", img: IMG.tucson, speed: "slow" },
  { id: "d7", make: "Skoda", model: "Octavia", year: 2016, km: 175000, hand: 3, city: "חולון", ask: 27000, market: 33500, source: "יד2", ago: "לפני יומיים", img: IMG.octavia, speed: "medium" },
  { id: "d8", make: "Kia", model: "Niro", year: 2019, km: 101000, hand: 1, city: "רחובות", ask: 62000, market: 71000, source: "freesbe", ago: "לפני יומיים", img: IMG.niro, speed: "fast" },
];
export const gross = (d: SDeal) => Math.round(d.market * 0.97 - d.ask);
export const gapPct = (d: SDeal) => Math.round((1 - d.ask / d.market) * 100);

export type SStatus = "prep" | "ready" | "published" | "sold";
export const STATUS_HE: Record<SStatus, string> = { prep: "בהכנה", ready: "מוכן לפרסום", published: "מפורסם", sold: "נמכר" };
export const STATUS_TONE: Record<SStatus, string> = { prep: "var(--warn)", ready: "var(--acc)", published: "var(--info)", sold: "var(--pos)" };
export interface STask { id: string; label: string; cost: number; done: boolean }
export interface SCar { id: string; make: string; model: string; year: number; km: number; hand: number; plate: string; img: string; status: SStatus; bought: number; target: number; sold?: number; boughtAt: string; soldAt?: string; tasks: STask[]; leads: number }
export const CARS: SCar[] = [
  { id: "c1", make: "Kia", model: "Picanto", year: 2019, km: 68000, hand: 1, plate: "456-78-901", img: IMG.picanto, status: "prep", bought: 31000, target: 38900, boughtAt: "24.11", leads: 0,
    tasks: [{ id: "t1", label: "טיפול תקופתי", cost: 900, done: false }, { id: "t2", label: "שטיפה ופוליש", cost: 450, done: true }, { id: "t3", label: "העברת בעלות", cost: 300, done: true }] },
  { id: "c2", make: "Mazda", model: "3", year: 2016, km: 142000, hand: 2, plate: "12-345-67", img: IMG.mazda, status: "prep", bought: 38000, target: 47900, boughtAt: "26.11", leads: 0,
    tasks: [{ id: "t4", label: "צבע / פחחות (2 חלקים)", cost: 1800, done: false }, { id: "t5", label: "טסט והכנה לטסט", cost: 600, done: false }, { id: "t6", label: "מגני רפש", cost: 120, done: false }, { id: "t7", label: "שטיפה", cost: 60, done: true }] },
  { id: "c3", make: "Hyundai", model: "i20", year: 2018, km: 98000, hand: 2, plate: "345-67-812", img: IMG.i20, status: "ready", bought: 24000, target: 32000, boughtAt: "20.11", leads: 1,
    tasks: [{ id: "t8", label: "טסט", cost: 600, done: true }, { id: "t9", label: "צמיגים (2)", cost: 800, done: true }, { id: "t10", label: "פרסום", cost: 200, done: true }, { id: "t11", label: "העברת בעלות", cost: 300, done: true }] },
  { id: "c4", make: "Toyota", model: "Yaris", year: 2018, km: 88000, hand: 2, plate: "78-912-34", img: IMG.yaris, status: "published", bought: 35500, target: 47900, boughtAt: "12.11", leads: 3,
    tasks: [{ id: "t12", label: "טסט", cost: 600, done: true }, { id: "t13", label: "בלמים", cost: 700, done: true }, { id: "t14", label: "פוליש וניקוי יסודי", cost: 450, done: true }] },
  { id: "c5", make: "Toyota", model: "Corolla", year: 2017, km: 121000, hand: 2, plate: "61-224-90", img: IMG.corolla, status: "published", bought: 52000, target: 62900, boughtAt: "08.11", leads: 2,
    tasks: [{ id: "t15", label: "צמיגים (4)", cost: 1600, done: true }, { id: "t16", label: "טיפול תקופתי", cost: 900, done: true }] },
  { id: "c6", make: "Hyundai", model: "Tucson", year: 2016, km: 160000, hand: 2, plate: "90-118-35", img: IMG.tucson, status: "sold", bought: 47000, target: 58900, sold: 57500, boughtAt: "28.10", soldAt: "29.11", leads: 4,
    tasks: [{ id: "t17", label: "צבע (1 חלק)", cost: 900, done: true }, { id: "t18", label: "טסט", cost: 600, done: true }, { id: "t19", label: "מצבר", cost: 450, done: true }] },
  { id: "c7", make: "Skoda", model: "Octavia", year: 2016, km: 170000, hand: 3, plate: "24-801-66", img: IMG.octavia, status: "sold", bought: 26000, target: 33900, sold: 33000, boughtAt: "02.11", soldAt: "21.11", leads: 2,
    tasks: [{ id: "t20", label: "טיפול תקופתי", cost: 900, done: true }, { id: "t21", label: "שטיפה", cost: 60, done: true }] },
];
export const prep = (c: SCar) => c.tasks.reduce((s, t) => s + t.cost, 0);
export const invested = (c: SCar) => c.bought + prep(c);
export const expected = (c: SCar) => c.target - invested(c);
export const realized = (c: SCar) => (c.sold ?? 0) - invested(c);
export const doneTasks = (c: SCar) => c.tasks.filter((t) => t.done).length;

export type SLeadStatus = "new" | "contacted" | "meeting" | "won" | "lost";
export const LEAD_HE: Record<SLeadStatus, string> = { new: "חדש", contacted: "בטיפול", meeting: "נקבעה פגישה", won: "נסגר", lost: "לא רלוונטי" };
export const LEAD_TONE: Record<SLeadStatus, string> = { new: "acc", contacted: "info", meeting: "warn", won: "pos", lost: "" };
export interface SLead { id: string; name: string; phone: string; car: string; status: SLeadStatus; source: string; received: string; follow: string; note?: string; overdue?: boolean }
export const LEADS: SLead[] = [
  { id: "l1", name: "אבי כהן", phone: "052-123-4567", car: "c4", status: "new", source: "מהאתר", received: "היום 09:12", follow: "היום", note: "שואל אם אפשר לראות מחר בערב" },
  { id: "l2", name: "מירב לוי", phone: "054-987-6543", car: "c5", status: "contacted", source: "וואטסאפ", received: "אתמול", follow: "היום", overdue: true, note: "ביקשה מחיר סופי ותאריך טסט" },
  { id: "l3", name: "יוסי מזרחי", phone: "050-555-1234", car: "c4", status: "meeting", source: "שיחה", received: "לפני 2 ימים", follow: "מחר", note: "מגיע עם מכונאי, להכין היסטוריית טיפולים" },
  { id: "l4", name: "דנה אברהם", phone: "053-333-4444", car: "c3", status: "new", source: "מהאתר", received: "היום 11:40", follow: "היום" },
  { id: "l5", name: "רון ביטון", phone: "058-210-7788", car: "c4", status: "contacted", source: "מהאתר", received: "לפני 3 ימים", follow: "יום ה׳" },
  { id: "l6", name: "שירן גולן", phone: "052-640-2211", car: "c5", status: "lost", source: "וואטסאפ", received: "לפני שבוע", follow: "—" },
];
export const carById = (id: string) => CARS.find((c) => c.id === id)!;

export const ils = (n: number) => `₪${Math.round(n).toLocaleString("he-IL")}`;
export const km = (n: number) => `${n.toLocaleString("he-IL")} ק״מ`;
