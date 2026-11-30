import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeYad2Ad } from "./yad2api";

// The documented /vehicles-search example row (Postman docs / samples/vehicles-search.json).
const DOC_ROW = {
  token: "62mg90l6", price: 74605, adType: "commercial",
  manufacturer: { id: 46, text: "פיג'ו", textEng: "Peugeot" },
  model: { id: 10655, text: "2008" },
  subModel: { id: 100989, text: "Premium אוט׳ בנזין 1.2 (130 כ״ס)" },
  km: 85130, hand: { id: 2, text: "יד שניה" },
  engineType: { id: 1101, text: "בנזין", textEng: "Petrol" },
  address: { area: { text: "כל הארץ" } },
  metaData: { coverImage: "https://img.yad2.co.il/Pic/abc.jpeg" },
  // Seller fields as seen in live rows: must never end up in a Listing.
  customer: { name: "דני", phone: "050-0000000" }, searchText: "דני מוכר פיג'ו",
};

test("documented row normalizes into a full Listing", () => {
  const l = normalizeYad2Ad(DOC_ROW, 2020)!;
  assert.ok(l);
  assert.equal(l.id, "y2-62mg90l6");
  assert.equal(l.sourceUrl, "https://www.yad2.co.il/vehicles/item/62mg90l6");
  assert.equal(l.make, "Peugeot");
  assert.equal(l.model, "2008");
  assert.equal(l.year, 2020); // from the year we searched
  assert.equal(l.price, 74605);
  assert.equal(l.km, 85130);
  assert.equal(l.hand, 2);
  assert.equal(l.fuel, "petrol");
  assert.equal(l.gearbox, "automatic"); // parsed from "אוט׳" in the trim
  assert.equal(l.sellerType, "dealer");
  assert.equal(l.city, undefined); // "כל הארץ" is not a location
  assert.equal(l.imageUrl, "https://img.yad2.co.il/Pic/abc.jpeg");
});

test("seller personal data is never copied", () => {
  const json = JSON.stringify(normalizeYad2Ad(DOC_ROW, 2020));
  assert.ok(!json.includes("050-0000000"));
  assert.ok(!json.includes("דני"));
});

test("Hebrew-only make maps to English; own year field wins; price drop kept", () => {
  const l = normalizeYad2Ad({ ...DOC_ROW, manufacturer: { id: 19, text: "טויוטה" }, model: { text: "Corolla" }, year: 2019, priceBeforeTag: 80000, engineType: { text: "היברידי" } }, 2022)!;
  assert.equal(l.make, "Toyota");
  assert.equal(l.year, 2019);
  assert.equal(l.previousPrice, 80000);
  assert.equal(l.fuel, "hybrid");
  assert.equal(l.bodyType, "sedan");
});

test("rows missing essentials are skipped", () => {
  assert.equal(normalizeYad2Ad({ ...DOC_ROW, price: 0 }, 2020), null);
  assert.equal(normalizeYad2Ad({ ...DOC_ROW, token: "../etc" }, 2020), null);
  assert.equal(normalizeYad2Ad({ ...DOC_ROW }, undefined), null); // no year anywhere
  assert.equal(normalizeYad2Ad({ ...DOC_ROW, metaData: { coverImage: "http://insecure/x.jpg" } }, 2020)!.imageUrl, undefined);
});

test("diagnostic row description drops seller fields", async () => {
  const { describeRow } = await import("./yad2api");
  const d = JSON.stringify(describeRow({ ...DOC_ROW, contactName: "יוסי", phone: "052-1111111" }));
  assert.ok(!d.includes("050-0000000") && !d.includes("052-1111111") && !d.includes("יוסי") && !d.includes("דני"));
  assert.ok(d.includes("62mg90l6") && d.includes("74605"));
});

// A live row captured by the diagnostic on Nov 30, 2026 (structure + non-personal values).
const LIVE_ROW = {
  categoryId: 1, subcategoryId: 21, price: 116000, token: "v8pbl180", adType: "commercial", clientType: "enterprise",
  address: { area: { id: 18, text: "אזור רמת השרון והרצליה" } }, hand: { id: 1, text: "יד ראשונה" },
  manufacturer: { id: 21, text: "יונדאי" }, model: { id: 10291, text: "טוסון" },
  subModel: { id: 100649, text: "Luxury אוט׳ 1.6 (180 כ״ס)" }, vehicleDates: { yearOfProduction: 2023 },
  engineType: { id: 1101, text: "בנזין" }, engineVolume: 1598,
  metaData: { coverImage: "https://img.yad2.co.il/Pic/x.jpeg", images: ["https://img.yad2.co.il/Pic/y.jpeg"] },
  customer: "[removed]",
};

test("live row: Hebrew make and model map to the catalog, area cleaned, km unknown", () => {
  const l = normalizeYad2Ad(LIVE_ROW, 2026)!;
  assert.equal(l.make, "Hyundai");
  assert.equal(l.model, "Tucson");
  assert.equal(l.year, 2023); // vehicleDates wins over the search year
  assert.equal(l.bodyType, "suv");
  assert.equal(l.city, "רמת השרון והרצליה");
  assert.equal(l.km, 0); // not in search rows
  assert.equal(l.engineCc, 1598);
});

test("placeholder and monthly prices are dropped; more Hebrew makes map", () => {
  assert.equal(normalizeYad2Ad({ ...LIVE_ROW, price: 1690 }, 2026), null);
  assert.equal(normalizeYad2Ad({ ...LIVE_ROW, manufacturer: { text: "ב מ וו" }, model: { text: "X6" } }, 2026)!.make, "BMW");
  assert.equal(normalizeYad2Ad({ ...LIVE_ROW, manufacturer: { text: "לינק אנד קו" }, model: { text: "02" } }, 2026)!.make, "Lynk & Co");
});

test("all photos are kept, cover first, no duplicates", () => {
  const l = normalizeYad2Ad({ ...LIVE_ROW, metaData: { coverImage: "https://img.yad2.co.il/a.jpg", images: ["https://img.yad2.co.il/a.jpg", "https://img.yad2.co.il/b.jpg", "http://bad/c.jpg"] } }, 2026)!;
  assert.deepEqual(l.images, ["https://img.yad2.co.il/a.jpg", "https://img.yad2.co.il/b.jpg"]);
});
