import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeFbListing, parseVehicleTitle } from "./fbapi";

test("titles split into year, make and model (English and Hebrew)", () => {
  assert.deepEqual(parseVehicleTitle("2018 Toyota Corolla"), { year: 2018, make: "Toyota", model: "Corolla" });
  assert.deepEqual(parseVehicleTitle("2019 טויוטה קורולה היברידית"), { year: 2019, make: "Toyota", model: "Corolla" });
  assert.deepEqual(parseVehicleTitle("2021 Mercedes-Benz C-Class"), { year: 2021, make: "Mercedes", model: "C-Class" });
  assert.equal(parseVehicleTitle("Kia Sportage").year, undefined);
});

// Typical Marketplace GraphQL-style listing shape.
const ITEM = {
  id: "1234567890123456",
  marketplace_listing_title: "2020 Hyundai Tucson",
  listing_price: { amount: "98000.00", formatted_amount: "₪98,000" },
  location: { reverse_geocode: { city: "Holon", state: "Tel Aviv" } },
  primary_listing_photo: { image: { uri: "https://scontent.xx.fbcdn.net/v/t45/photo.jpg" } },
  vehicle_odometer_data: { unit: "KILOMETERS", value: 72000 },
  vehicle_transmission_type: "AUTOMATIC",
  marketplace_listing_seller: { name: "Some Person", id: "999" },
};

test("listing normalizes and drops the seller", () => {
  const l = normalizeFbListing(ITEM)!;
  assert.equal(l.id, "fb-1234567890123456");
  assert.equal(l.sourceUrl, "https://www.facebook.com/marketplace/item/1234567890123456/");
  assert.equal(l.make, "Hyundai");
  assert.equal(l.model, "Tucson");
  assert.equal(l.year, 2020);
  assert.equal(l.price, 98000);
  assert.equal(l.km, 72000);
  assert.equal(l.gearbox, "automatic");
  assert.equal(l.city, "Holon");
  assert.equal(l.bodyType, "suv");
  assert.ok(!JSON.stringify(l).includes("Some Person"));
});

test("miles convert to km; bad rows are skipped", () => {
  assert.equal(normalizeFbListing({ ...ITEM, vehicle_odometer_data: { unit: "MILES", value: 10000 } })!.km, 16090);
  assert.equal(normalizeFbListing({ ...ITEM, listing_price: { amount: "1" } }), null);
  assert.equal(normalizeFbListing({ ...ITEM, id: "abc" }), null);
  assert.equal(normalizeFbListing({ ...ITEM, marketplace_listing_title: "Car for sale" }), null);
});

// Shape captured live from SocialAPIs on Nov 30, 2026 (seller removed).
const LIVE = {
  listingUrl: "https://www.facebook.com/marketplace/item/937266966079756/",
  id: "937266966079756",
  primary_listing_photo: { id: "1136075215984161", photo_image_url: "https://scontent.fbcdn.net/v/abc.jpg" },
  listing_price: { formatted_amount: "₪48,000", amount: "48000.00" },
  location: { reverse_geocode: { city: "קרית עקרון", state: null } },
  marketplace_listing_title: "טויוטה אוונסיס מחיר מיוחד מציאה ‼️",
  custom_sub_titles_with_rendering_flags: [{ subtitle: "2014 · 185 אלף ק\"מ" }],
  marketplace_listing_seller: "[removed]",
};

test("live shape: Hebrew free-text title, year and km from the subtitle, photo and link fields", () => {
  const l = normalizeFbListing(LIVE)!;
  assert.ok(l);
  assert.equal(l.make, "Toyota");
  assert.equal(l.model, "אוונסיס");
  assert.equal(l.year, 2014);
  assert.equal(l.km, 185000);
  assert.equal(l.price, 48000);
  assert.equal(l.city, "קרית עקרון");
  assert.equal(l.imageUrl, "https://scontent.fbcdn.net/v/abc.jpg");
  assert.equal(l.sourceUrl, "https://www.facebook.com/marketplace/item/937266966079756/");
});

test("live shape without any year is skipped", () => {
  assert.equal(normalizeFbListing({ ...LIVE, custom_sub_titles_with_rendering_flags: [{ subtitle: "" }] }), null);
});

test("motorcycles and scooters are not cars", () => {
  assert.equal(normalizeFbListing({ ...LIVE, marketplace_listing_title: "1997 Suzuki XF650 אופנוע שטח" }), null);
  assert.equal(normalizeFbListing({ ...LIVE, marketplace_listing_title: "קטנוע ימאהה 2019" }), null);
  assert.ok(normalizeFbListing({ ...LIVE, marketplace_listing_title: "2018 Toyota Corolla" }));
});
