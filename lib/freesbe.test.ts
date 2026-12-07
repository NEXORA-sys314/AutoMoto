import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeFreesbeCar } from "./freesbe";

// A real Freesbe car as embedded in its public listing page (Nov 30, 2026).
const CAR = {"id": 5791652, "documentId": "hj33399tkj9yjhk8ylm29bvx", "name": "FX צ&apos;רי", "carZoneManufacturerName": "צ'רי", "carZoneModelName": "FX", "carZoneFinishedLevelName": "COMFORT SR", "carPrice": 117700, "websitePrice": 114000, "kms": 17813, "carHand": 1, "previousCarOwnershipHand": "ליסינג", "engineType": 9001, "engineVolume": 1598, "gir": 1, "year": 2024, "status": "available", "imagesKit": [{"url": "https://ik.imagekit.io/freesbe/prod/usedCars/11479404/צ_רי-FX-COMFORT_SR_-_0_-_front-left_ijMJZXXu5"}, {"url": "https://ik.imagekit.io/freesbe/prod/usedCars/11479404/צ_רי-FX-COMFORT_SR_-_1_-_back-left_0gg9iV_9eY"}, {"url": "https://ik.imagekit.io/freesbe/prod/usedCars/11479404/צ_רי-FX-COMFORT_SR_-_2_-_back-right_tZslCQB_z"}], "usedCarSpec": {"makeNameEn": "Chery", "seriesNameEn": "FX", "modelNameEn": "FX"}, "engine": "בנזין", "categories": "SUV"};

test("Freesbe car normalizes with website price, list price as previous, photos and link", () => {
  const l = normalizeFreesbeCar(CAR)!;
  assert.ok(l);
  assert.equal(l.id, "fz-hj33399tkj9yjhk8ylm29bvx"); // the stable document id, not the daily numeric id
  assert.equal(l.make, "Chery");
  assert.equal(l.model, "FX");
  assert.equal(l.year, 2024);
  assert.equal(l.price, 114000);
  assert.equal(l.previousPrice, 117700);
  assert.equal(l.km, 17813);
  assert.equal(l.hand, 1);
  assert.equal(l.fuel, "petrol");
  assert.equal(l.gearbox, "automatic");
  assert.equal(l.bodyType, "suv");
  assert.equal(l.sellerType, "dealer");
  assert.equal(l.sourceUrl, "https://freesbe.com/used-car-for-sale/chery/fx/2024-fx--hj33399tkj9yjhk8ylm29bvx");
  assert.equal(l.images?.length, 3);
  assert.ok(l.imageUrl!.startsWith("https://ik.imagekit.io/freesbe/"));
  assert.ok(!l.imageUrl!.includes("צ")); // Hebrew in the path is URL-encoded
});

test("sold or incomplete Freesbe cars are skipped; page link wins over the built one", () => {
  assert.equal(normalizeFreesbeCar({ ...CAR, status: "sold" }), null);
  assert.equal(normalizeFreesbeCar({ ...CAR, usedCarSpec: undefined }), null);
  const links = new Map([["hj33399tkj9yjhk8ylm29bvx", "https://freesbe.com/used-car-for-sale/chery/fx/x--hj33399tkj9yjhk8ylm29bvx"]]);
  assert.equal(normalizeFreesbeCar(CAR, links)!.sourceUrl, links.get("hj33399tkj9yjhk8ylm29bvx"));
});
