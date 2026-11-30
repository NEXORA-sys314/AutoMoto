import type { Listing } from "./types";
import { LUXURY_MAKES } from "./data/catalog";
import type { CategoryId } from "./categories";

/**
 * Stock photography by vehicle type, used for demo listings that have no
 * seller photo. Real listings show the seller's own image (listing.imageUrl).
 */
const u = (id: string, w = 1200) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=75`;

const BY_TYPE: Record<string, string[]> = {
  suv: ["photo-1519641471654-76ce0107ad1b", "photo-1549317661-bd32c8ce0db2", "photo-1533473359331-0135ef1b58bf"],
  sedan: ["photo-1555215695-3004980ad54e", "photo-1580273916550-e323be2ae537", "photo-1542362567-b07e54358753"],
  hatchback: ["photo-1541899481282-d53bffe3c35d", "photo-1590362891991-f776e747a588", "photo-1552519507-da3b142c6e3d"],
  electric: ["photo-1560958089-b8a1929cea89", "photo-1593941707882-a5bba14938c7"],
  luxury: ["photo-1503376780353-7e6692767b70", "photo-1555215695-3004980ad54e", "photo-1580273916550-e323be2ae537"],
  minivan: ["photo-1533473359331-0135ef1b58bf", "photo-1519641471654-76ce0107ad1b"],
};

function hash(s: string) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

export function listingImage(l: Listing, w = 800): string {
  if (l.imageUrl) return l.imageUrl;
  const key = LUXURY_MAKES.includes(l.make) ? "luxury"
    : l.fuel === "electric" ? "electric"
    : l.bodyType === "suv" || l.bodyType === "crossover" ? "suv"
    : l.bodyType === "minivan" || l.bodyType === "wagon" ? "minivan"
    : l.bodyType === "sedan" ? "sedan" : "hatchback";
  const list = BY_TYPE[key];
  return u(list[hash(l.id) % list.length], w);
}

export const HERO_IMAGE = u("photo-1494976388531-d1058494cdd8", 2000);

export const CATEGORY_IMAGE: Record<CategoryId, string> = {
  family: u("photo-1533473359331-0135ef1b58bf", 900),
  luxury: u("photo-1503376780353-7e6692767b70", 900),
  electric: u("photo-1560958089-b8a1929cea89", 900),
  suv: u("photo-1519641471654-76ce0107ad1b", 900),
  economy: u("photo-1541899481282-d53bffe3c35d", 900),
  under50: u("photo-1552519507-da3b142c6e3d", 900),
};
