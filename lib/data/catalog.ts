import type { BodyType, Fuel } from "../types";

/**
 * Reference catalog used for (a) demo data and (b) the depreciation-based
 * market estimate when there aren't enough comparable listings.
 * `newPrice` is an approximate new-car price in ILS for a mid trim.
 */
export interface CatalogModel {
  make: string;
  model: string;
  bodyType: BodyType;
  fuel: Fuel;
  newPrice: number;
  engineCc?: number;
  /** Relative reliability / resale strength, 0-1. Used for "reliable" priority. */
  reliability: number;
  luxury?: boolean;
  aliases?: string[];
}

export const CATALOG: CatalogModel[] = [
  { make: "Toyota", model: "Corolla", bodyType: "sedan", fuel: "hybrid", newPrice: 155000, engineCc: 1800, reliability: 0.95, aliases: ["קורולה"] },
  { make: "Toyota", model: "Yaris", bodyType: "hatchback", fuel: "hybrid", newPrice: 125000, engineCc: 1500, reliability: 0.93, aliases: ["יאריס"] },
  { make: "Toyota", model: "RAV4", bodyType: "suv", fuel: "hybrid", newPrice: 230000, engineCc: 2500, reliability: 0.95, aliases: ["ראב 4", "ראב4"] },
  { make: "Toyota", model: "C-HR", bodyType: "crossover", fuel: "hybrid", newPrice: 175000, engineCc: 1800, reliability: 0.92 },
  { make: "Hyundai", model: "i20", bodyType: "hatchback", fuel: "petrol", newPrice: 105000, engineCc: 1000, reliability: 0.82, aliases: ["איי 20"] },
  { make: "Hyundai", model: "Tucson", bodyType: "suv", fuel: "hybrid", newPrice: 205000, engineCc: 1600, reliability: 0.85, aliases: ["טוסון"] },
  { make: "Hyundai", model: "Ioniq", bodyType: "hatchback", fuel: "hybrid", newPrice: 140000, engineCc: 1600, reliability: 0.88, aliases: ["איוניק"] },
  { make: "Kia", model: "Picanto", bodyType: "hatchback", fuel: "petrol", newPrice: 85000, engineCc: 1200, reliability: 0.8, aliases: ["פיקנטו"] },
  { make: "Kia", model: "Sportage", bodyType: "suv", fuel: "hybrid", newPrice: 200000, engineCc: 1600, reliability: 0.85, aliases: ["ספורטז'", "ספורטאז"] },
  { make: "Kia", model: "Niro", bodyType: "crossover", fuel: "hybrid", newPrice: 165000, engineCc: 1600, reliability: 0.87, aliases: ["נירו"] },
  { make: "Mazda", model: "3", bodyType: "hatchback", fuel: "petrol", newPrice: 150000, engineCc: 2000, reliability: 0.9, aliases: ["מאזדה 3"] },
  { make: "Mazda", model: "CX-5", bodyType: "suv", fuel: "petrol", newPrice: 210000, engineCc: 2000, reliability: 0.9 },
  { make: "Skoda", model: "Octavia", bodyType: "wagon", fuel: "petrol", newPrice: 160000, engineCc: 1500, reliability: 0.83, aliases: ["אוקטביה"] },
  { make: "Skoda", model: "Kodiaq", bodyType: "suv", fuel: "petrol", newPrice: 235000, engineCc: 1500, reliability: 0.8, aliases: ["קודיאק"] },
  { make: "Mitsubishi", model: "Outlander", bodyType: "suv", fuel: "plugin_hybrid", newPrice: 215000, engineCc: 2400, reliability: 0.78, aliases: ["אאוטלנדר"] },
  { make: "Suzuki", model: "Swift", bodyType: "hatchback", fuel: "petrol", newPrice: 95000, engineCc: 1200, reliability: 0.86, aliases: ["סוויפט"] },
  { make: "Tesla", model: "Model 3", bodyType: "sedan", fuel: "electric", newPrice: 190000, reliability: 0.8, aliases: ["טסלה"] },
  { make: "Tesla", model: "Model Y", bodyType: "suv", fuel: "electric", newPrice: 210000, reliability: 0.8 },
  { make: "BYD", model: "Atto 3", bodyType: "crossover", fuel: "electric", newPrice: 160000, reliability: 0.75, aliases: ["אטו 3"] },
  { make: "Chery", model: "Tiggo 7", bodyType: "suv", fuel: "petrol", newPrice: 150000, engineCc: 1600, reliability: 0.68, aliases: ["טיגו"] },
  { make: "Seat", model: "Ibiza", bodyType: "hatchback", fuel: "petrol", newPrice: 110000, engineCc: 1000, reliability: 0.78, aliases: ["איביזה"] },
  { make: "Honda", model: "Civic", bodyType: "sedan", fuel: "petrol", newPrice: 160000, engineCc: 1500, reliability: 0.9, aliases: ["סיוויק"] },
  { make: "Volkswagen", model: "Golf", bodyType: "hatchback", fuel: "petrol", newPrice: 165000, engineCc: 1400, reliability: 0.8, aliases: ["גולף"] },
  { make: "Peugeot", model: "3008", bodyType: "suv", fuel: "petrol", newPrice: 195000, engineCc: 1200, reliability: 0.72 },
  { make: "BMW", model: "3 Series", bodyType: "sedan", fuel: "petrol", newPrice: 330000, engineCc: 2000, reliability: 0.8, luxury: true, aliases: ["סדרה 3"] },
  { make: "Mercedes", model: "C-Class", bodyType: "sedan", fuel: "petrol", newPrice: 360000, engineCc: 1500, reliability: 0.8, luxury: true, aliases: ["C200", "סי קלאס"] },
  { make: "Audi", model: "Q5", bodyType: "suv", fuel: "petrol", newPrice: 390000, engineCc: 2000, reliability: 0.8, luxury: true },
  { make: "Volvo", model: "XC60", bodyType: "suv", fuel: "plugin_hybrid", newPrice: 380000, engineCc: 2000, reliability: 0.84, luxury: true },
  { make: "Lexus", model: "NX", bodyType: "suv", fuel: "hybrid", newPrice: 370000, engineCc: 2500, reliability: 0.95, luxury: true },
  { make: "Kia", model: "Carnival", bodyType: "minivan", fuel: "petrol", newPrice: 280000, engineCc: 3500, reliability: 0.82, aliases: ["קרניבל"] },
];

export const MAKE_ALIASES: Record<string, string> = {
  "טויוטה": "Toyota", "יונדאי": "Hyundai", "קיה": "Kia", "מאזדה": "Mazda", "סקודה": "Skoda",
  "מיצובישי": "Mitsubishi", "סוזוקי": "Suzuki", "טסלה": "Tesla", "ביוואידי": "BYD", "צ'רי": "Chery",
  "סיאט": "Seat", "הונדה": "Honda", "פולקסווגן": "Volkswagen", "פיג'ו": "Peugeot", "vw": "Volkswagen",
  "ב.מ.וו": "BMW", "במוו": "BMW", "ב מ וו": "BMW", "מרצדס-בנץ": "Mercedes", "מרצדס בנץ": "Mercedes", "ג'אקו": "Jaecoo", "ג'י.אם.סי": "GMC", "פורשה": "Porsche", "יגואר": "Jaguar", "מיני": "Mini", "קאדילק": "Cadillac", "דודג'": "Dodge", "ראם": "RAM", "בי.ווי.די": "BYD", "איון": "Aion", "איסוזו": "Isuzu", "לקסוס ": "Lexus", "אינפיניטי": "Infiniti", "אלפא רומיאו": "Alfa Romeo", "פיאט": "Fiat", "סמארט": "Smart", "דונגפנג": "Dongfeng", "ליפמוטור": "Leapmotor", "אקס פנג": "Xpeng", "לינק אנד קו": "Lynk & Co", "אם ג'י": "MG", "גילי": "Geely", "ג'ילי": "Geely", "סובארו": "Subaru", "ניסאן": "Nissan", "רנו": "Renault", "שברולט": "Chevrolet", "פורד": "Ford", "אופל": "Opel", "סיטרואן": "Citroen", "דאצ'יה": "Dacia", "לנד רובר": "Land Rover", "ג'יפ": "Jeep", "קופרה": "Cupra", "פולסטאר": "Polestar", "איווייז": "Aiways", "זיקר": "Zeekr", "אקספנג": "Xpeng", "ג'יאיוואן": "Jaecoo", "אומודה": "Omoda", "מרצדס": "Mercedes", "אאודי": "Audi", "וולוו": "Volvo", "לקסוס": "Lexus",
};

export function findCatalogModel(make: string, model: string): CatalogModel | undefined {
  const mk = make.trim().toLowerCase();
  const md = model.trim().toLowerCase();
  return CATALOG.find((c) => c.make.toLowerCase() === mk && c.model.toLowerCase() === md);
}

export const LUXURY_MAKES = ["BMW", "Mercedes", "Audi", "Volvo", "Lexus"];
