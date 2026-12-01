import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeCarwizPost } from "./carwiz";

// A real Carwiz dealer post as embedded in its public search page (Dec 1, 2026).
const POST = {"carId": "21ff2087-7ce6-4ed0-b81d-f9d5e54dc473", "title": "טויוטה קורולה", "manufacture": "טויוטה", "model": "קורולה", "finishLevel": "SUN", "year": 2021, "price": 90000, "priceDifference": 0, "kilometrage": 98000, "hand": 1, "city": "אום אל-פחם", "category": "משפחתיות", "link": "/used-cars/21ff2087-7ce6-4ed0-b81d-f9d5e54dc473/2021-%D7%98%D7%95%D7%99%D7%95%D7%98%D7%94-%D7%A7%D7%95%D7%A8%D7%95%D7%9C%D7%94", "agencyBranchId": 83, "hasDiscount": false, "parallelImport": false, "images": [{"isImage": true, "isVideo": false, "originalUrl": null, "fileName": "9498ab20-a592-4832-bd97-4d134b56d1a5.jpg"}, {"isImage": true, "isVideo": false, "originalUrl": null, "fileName": "d000fe01-9a81-4546-bd97-99e27f1f130b.jpg"}, {"isImage": true, "isVideo": false, "originalUrl": null, "fileName": "9b51a8a5-6bf7-4d17-8aa8-95def70dd62e.jpg"}]};

test("Carwiz post normalizes: Hebrew make/model, photos from file names, link", () => {
  const l = normalizeCarwizPost(POST)!;
  assert.ok(l);
  assert.ok(l.id.startsWith("cw-21ff2087"));
  assert.equal(l.make, "Toyota");
  assert.equal(l.model, "Corolla");
  assert.equal(l.year, 2021);
  assert.equal(l.price, 90000);
  assert.equal(l.km, 98000);
  assert.equal(l.hand, 1);
  assert.equal(l.city, "אום אל-פחם");
  assert.equal(l.sellerType, "dealer");
  assert.ok(l.sourceUrl!.startsWith("https://carwiz.co.il/used-cars/21ff2087"));
  assert.equal(l.images?.length, 3);
  assert.equal(l.imageUrl, "https://images.carwiz.co.il/date/tr:w-1000/media/9498ab20-a592-4832-bd97-4d134b56d1a5.jpg");
});

test("Carwiz: trucks, bad ids and monthly prices are skipped; discount gives the earlier price", () => {
  assert.equal(normalizeCarwizPost({ ...POST, isTruck: true }), null);
  assert.equal(normalizeCarwizPost({ ...POST, carId: "../x" }), null);
  assert.equal(normalizeCarwizPost({ ...POST, price: 1060 }), null);
  assert.equal(normalizeCarwizPost({ ...POST, hasDiscount: true, priceDifference: 4000 })!.previousPrice, 94000);
});
