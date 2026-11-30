import type { Preferences } from "./types";
import { LUXURY_MAKES } from "./data/catalog";

export type CategoryId = "family" | "luxury" | "electric" | "suv" | "economy" | "under50";

export const CATEGORIES: { id: CategoryId; title: string; blurb: string }[] = [
  { id: "family", title: "רכבים משפחתיים", blurb: "מרווחים, בטוחים ונוחים" },
  { id: "luxury", title: "רכבי יוקרה", blurb: "פרימיום במחיר חכם" },
  { id: "electric", title: "רכבים חשמליים", blurb: "שקט, חסכוני וירוק" },
  { id: "suv", title: "רכבי SUV", blurb: "גבוהים ורב־תכליתיים" },
  { id: "economy", title: "רכבים חסכוניים", blurb: "זולים בקנייה ובאחזקה" },
  { id: "under50", title: "רכבים עד ₪50,000", blurb: "העסקאות הנגישות ביותר" },
];

export function categoryPrefs(id: string | undefined | null): Preferences {
  switch (id) {
    case "family": return { bodyTypes: ["suv", "crossover", "wagon", "minivan"], priorities: ["family"] };
    case "luxury": return { makes: [...LUXURY_MAKES] };
    case "electric": return { fuel: ["electric"] };
    case "suv": return { bodyTypes: ["suv", "crossover"] };
    case "economy": return { fuel: ["hybrid", "petrol"], bodyTypes: ["hatchback", "sedan"], priorities: ["cheap to run"] };
    case "under50": return { maxPrice: 50000 };
    default: return {};
  }
}
