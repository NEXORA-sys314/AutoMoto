import type { BodyType, DealRating, Fuel, Region, SourceId } from "./types";

export const MAKE_HE: Record<string, string> = {
  Toyota: "טויוטה", Hyundai: "יונדאי", Kia: "קיה", Mazda: "מאזדה", Skoda: "סקודה", Mitsubishi: "מיצובישי",
  Suzuki: "סוזוקי", Tesla: "טסלה", BYD: "BYD", Chery: "צ'רי", Seat: "סיאט", Honda: "הונדה",
  Volkswagen: "פולקסווגן", Peugeot: "פיג'ו", BMW: "ב.מ.וו", Mercedes: "מרצדס", Audi: "אאודי", Volvo: "וולוו", Lexus: "לקסוס",
  "Lynk & Co": "לינק אנד קו", GMC: "ג'י.אם.סי", Porsche: "פורשה", Jaguar: "יגואר", Mini: "מיני", Cadillac: "קאדילק", Dodge: "דודג'", RAM: "ראם", Infiniti: "אינפיניטי", "Alfa Romeo": "אלפא רומיאו", Fiat: "פיאט", Smart: "סמארט", Leapmotor: "ליפמוטור", Aion: "איון", Isuzu: "איסוזו", MG: "אם ג'י", Geely: "ג'ילי", Subaru: "סובארו", Nissan: "ניסאן", Renault: "רנו", Chevrolet: "שברולט", Ford: "פורד", Opel: "אופל", Citroen: "סיטרואן", Dacia: "דאצ'יה", "Land Rover": "לנד רובר", Jeep: "ג'יפ", Cupra: "קופרה", Polestar: "פולסטאר", Zeekr: "זיקר", Xpeng: "אקספנג", Jaecoo: "ג'יאקו", Omoda: "אומודה",
};
export const makeHe = (m: string) => MAKE_HE[m] ?? m;

export const FUEL_HE: Record<Fuel, string> = { petrol: "בנזין", diesel: "דיזל", hybrid: "היברידי", plugin_hybrid: "פלאג-אין", electric: "חשמלי" };
export const BODY_HE: Record<BodyType, string> = {
  hatchback: "האצ'בק", sedan: "סדאן", suv: "SUV", crossover: "קרוסאובר", wagon: "סטיישן", minivan: "מיניוואן", pickup: "טנדר", coupe: "קופה",
};
export const GEARBOX_HE = { automatic: "אוטומטי", manual: "ידני" } as const;
export const REGION_HE: Record<Region, string> = {
  center: "מרכז", sharon: "שרון", jerusalem: "ירושלים", north: "צפון", haifa: "חיפה והקריות", south: "דרום", shfela: "שפלה",
};
export const SOURCE_HE: Record<SourceId, string> = { yad2: "יד2", facebook: "Marketplace", whatsapp: "וואטסאפ", telegram: "טלגרם", web: "אתר אחר", manual: "נוסף ע\"י משתמש", demo: "דמו" };
export const DEAL_HE: Record<DealRating, string> = { great: "עסקה מצוינת", good: "עסקה טובה", fair: "מחיר הוגן", high: "מעל השוק" };

export const ils = (n: number) => `₪${Math.round(n).toLocaleString("he-IL")}`;
export const kmFmt = (n: number) => (n > 0 ? `${n.toLocaleString("he-IL")} ק"מ` : `ק"מ לא צוין`);
export const pct = (n: number) => `${Math.round(n)}%`;
