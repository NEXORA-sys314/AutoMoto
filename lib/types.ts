export type SourceId = "yad2" | "facebook" | "whatsapp" | "telegram" | "web" | "manual" | "demo";

export type Fuel = "petrol" | "diesel" | "hybrid" | "plugin_hybrid" | "electric";
export type Gearbox = "automatic" | "manual";
export type BodyType = "hatchback" | "sedan" | "suv" | "crossover" | "wagon" | "minivan" | "pickup" | "coupe";

/** A car listing normalized from any source. */
export interface Listing {
  id: string;
  source: SourceId;
  sourceUrl?: string;
  /** Website the listing was imported from, e.g. "www.yad2.co.il". */
  sourceHost?: string;
  title: string;
  make: string;
  model: string;
  year: number;
  price: number; // ILS
  km: number;
  hand?: number; // number of previous owners ("yad")
  fuel?: Fuel;
  gearbox?: Gearbox;
  bodyType?: BodyType;
  engineCc?: number;
  city?: string;
  region?: Region;
  description?: string;
  imageUrl?: string;
  /** All photos, cover first. */
  images?: string[];
  sellerType?: "private" | "dealer";
  postedAt: string; // ISO date
  rawText?: string;
  /** Earlier asking price, when the source reports a price drop. */
  previousPrice?: number;
  /** Price changes we observed over time (oldest first). */
  priceHistory?: { at: string; price: number }[];
  /** When we first saw this listing. */
  firstSeen?: string;
  color?: string;
  /** Sold on AutoMoto by its owner: ownership checked against the vehicle license. */
  verified?: boolean;
  /** Seller contact, only for verified owner listings and only what the seller agreed to show. */
  contact?: { name: string; phone?: string };
  testValidUntil?: string;
}

export type Region = "center" | "sharon" | "jerusalem" | "north" | "haifa" | "south" | "shfela";

/** What the buyer is looking for. Every field is optional. */
export interface Preferences {
  maxPrice?: number;
  minPrice?: number;
  makes?: string[];
  models?: string[];
  minYear?: number;
  maxKm?: number;
  maxHand?: number;
  fuel?: Fuel[];
  gearbox?: Gearbox;
  bodyTypes?: BodyType[];
  regions?: Region[];
  sources?: SourceId[];
  sellerType?: "private" | "dealer";
  /** Free-text priorities, e.g. "reliable", "family", "cheap to run". */
  priorities?: string[];
}

export interface MarketEstimate {
  estimate: number;
  low: number;
  high: number;
  comparables: number;
  /** comparables: similar cars for sale; depreciation: the model's price line; pricelist: official new price, aged. */
  method: "comparables" | "depreciation" | "pricelist";
  /** 0..1: how many close comparables there are and how well they agree. */
  confidence?: number;
  /** The cheapest price similar cars sensibly sell for: below it an ask is suspicious (damage, a payment, a typo). */
  floor?: number;
  /** method "pricelist": the model's new price (ILS) and the model year it is from. */
  newPrice?: number;
  newPriceYear?: number;
}

export type DealRating = "great" | "good" | "fair" | "high";

export interface ScoredListing {
  listing: Listing;
  matchScore: number; // 0-100, fit to preferences
  dealScore: number; // 0-100, price vs market
  dealRating: DealRating;
  market: MarketEstimate;
  total: number; // combined ranking score
  reasons: string[];
  warnings: string[];
}
