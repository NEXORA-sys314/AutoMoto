import { test } from "node:test";
import assert from "node:assert/strict";
import { canonKey, canonMake, canonModel } from "./carNames";
import { estimateMarket } from "./market";
import { findDeals } from "./deals";
import type { Listing } from "./types";

test("one name per make and model, whatever the site wrote", () => {
  assert.equal(canonMake("מזדה"), "Mazda");
  assert.equal(canonKey({ make: "Nissan", model: "קשקאי" }), canonKey({ make: "Nissan", model: "Qashqai" }));
  assert.equal(canonModel("Chery", "TIGGO8 PRO PHEV"), canonModel("Chery", "Tiggo 8 Pro"));
  assert.equal(canonModel("Hyundai", "I10"), canonModel("Hyundai", "i10"));
  assert.equal(canonModel("זיקאר", "ZEEKR X"), canonModel("ZEEKR", "X"));
  assert.equal(canonModel("BMW", "סדרה 3"), canonModel("BMW", "3 Series"));
});

const NOW = new Date("2026-12-01T00:00:00Z");
let n = 0;
const car = (make: string, model: string, year: number, km: number, price: number, extra: Partial<Listing> = {}): Listing => ({
  id: `t${n++}`, source: "web", title: `${make} ${model}`, make, model, year, km, price, postedAt: "2026-11-25T00:00:00Z", ...extra,
} as Listing);

test("new cars and cross-site duplicates don't move a used car's value", () => {
  const used = [0, 1, 2, 3, 4, 5].map((i) => car("Kia", "Picanto", 2020, 60000 + i * 5000, 50000 + i * 500));
  const target = car("Kia", "Picanto", 2020, 70000, 45000);
  const base = estimateMarket(target, [...used, target], NOW).estimate;
  const noisy = [...used, target, ...[0, 1, 2, 3].map(() => car("קיה", "פיקנטו", 2026, 0, 90000)), car("Kia", "PICANTO", 2020, 60000, 50000)];
  assert.ok(Math.abs(estimateMarket(target, noisy, NOW).estimate - base) / base < 0.02);
});

test("deals rank by return on spend, not raw profit", () => {
  const pool: Listing[] = [];
  for (let i = 0; i < 8; i++) pool.push(car("Kia", "Picanto", 2020, 60000 + i * 2000, 60000 + (i % 3) * 400));
  for (let i = 0; i < 8; i++) pool.push(car("Toyota", "Land Cruiser", 2020, 60000 + i * 2000, 400000 + (i % 3) * 2000));
  const cheap = car("Kia", "Picanto", 2020, 66000, 45000);        // ~10k net on ~48k spent
  const dear = car("Toyota", "Land Cruiser", 2020, 66000, 360000); // ~25k net on ~363k spent
  pool.push(cheap, dear);
  const rows = findDeals(pool, {}, NOW);
  assert.equal(rows[0].l.id, cheap.id);
  assert.ok(rows.find((r) => r.l.id === dear.id)!.net > rows[0].net);
  assert.equal(findDeals(pool, { sort: "profit" }, NOW)[0].l.id, dear.id);
});

test("extra candidates are scored against the pool but never value other cars", () => {
  const pool: Listing[] = [];
  for (let i = 0; i < 8; i++) pool.push(car("Kia", "Picanto", 2020, 60000 + i * 2000, 60000 + (i % 3) * 400));
  const real = car("Kia", "Picanto", 2020, 66000, 46000);
  pool.push(real);
  const sample = car("Kia", "Picanto", 2020, 64000, 45000, { id: "show-001" });
  const plain = findDeals(pool, {}, NOW);
  const withSample = findDeals(pool, {}, NOW, [sample]);
  assert.ok(withSample.some((r) => r.l.id === "show-001"));
  assert.ok(!plain.some((r) => r.l.id === "show-001"));
  assert.equal(withSample.find((r) => r.l.id === real.id)!.m.estimate, plain.find((r) => r.l.id === real.id)!.m.estimate);
});

import { parseBuyBox } from "./parseBuyBox";
test("free-text buy box: prices, years, km, regions, models", () => {
  const idx = { Kia: ["Picanto", "Sportage"], Hyundai: ["i10", "Tucson"], Mazda: ["3", "CX-5"] };
  const a = parseBuyBox('פיקנטו או i10 עד 40 אלף, 2019 ומעלה, עד 120 אלף ק"מ, במרכז, רק פרטיים', idx);
  assert.equal(a.maxPrice, 40000); assert.equal(a.minYear, 2019); assert.equal(a.maxKm, 120000);
  assert.deepEqual(a.regions, ["center"]); assert.equal(a.privateOnly, true);
  assert.deepEqual([...(a.models ?? [])].sort(), ["hyundai|i10", "kia|picanto"]);
  const b = parseBuyBox("מאזדה 3 בין 50 ל-70 אלף", idx);
  assert.equal(b.minPrice, 50000); assert.equal(b.maxPrice, 70000); assert.deepEqual(b.models, ["mazda|3"]);
  assert.equal(parseBuyBox("2018-2021", idx).maxYear, 2021);
});
