import { test } from "node:test";
import assert from "node:assert/strict";
import { generateSeedListings } from "./data/seed";
import { estimateMarket } from "./market";
import { dealRatingFor, passesHardFilters, rankListings } from "./scoring";
import { parsePreferences } from "./parse-prefs";
import { regexExtract } from "./extract";
import { isLikelySameCar } from "./store";
import type { Listing } from "./types";

const NOW = new Date("2026-11-30T10:00:00Z");
const pool = generateSeedListings(90, 42, NOW);

test("seed data is deterministic", () => {
  assert.deepEqual(generateSeedListings(5, 1, NOW), generateSeedListings(5, 1, NOW));
});

test("cheaper than market rates as a better deal", () => {
  const m = { estimate: 100000, low: 90000, high: 110000, comparables: 5, method: "comparables" as const };
  assert.equal(dealRatingFor(85000, m).rating, "great");
  assert.equal(dealRatingFor(100000, m).rating, "fair");
  assert.equal(dealRatingFor(115000, m).rating, "high");
  assert.ok(dealRatingFor(85000, m).score > dealRatingFor(100000, m).score);
});

test("market estimate is in a sane range", () => {
  for (const l of pool.slice(0, 20)) {
    const m = estimateMarket(l, pool, NOW);
    assert.ok(m.estimate > 0 && m.low <= m.estimate && m.estimate <= m.high, `${l.title}: ${JSON.stringify(m)}`);
    assert.ok(m.estimate / l.price > 0.5 && m.estimate / l.price < 2, `${l.title} price ${l.price} est ${m.estimate}`);
  }
});

test("hard filters are respected", () => {
  const prefs = { maxPrice: 90000, fuel: ["hybrid" as const], minYear: 2019 };
  const ranked = rankListings(pool, prefs, 50, NOW);
  assert.ok(ranked.length > 0);
  for (const r of ranked) {
    assert.ok(r.listing.price <= 90000 * 1.05);
    assert.equal(r.listing.fuel, "hybrid");
    assert.ok(r.listing.year >= 2019);
  }
  assert.ok(ranked.every((r, i) => i === 0 || ranked[i - 1].total >= r.total), "sorted by total");
});

test("parses English preferences", () => {
  const p = parsePreferences("Family SUV, automatic, hybrid, budget 150k, from 2020, reliable");
  assert.equal(p.maxPrice, 150000);
  assert.equal(p.minYear, 2020);
  assert.equal(p.gearbox, "automatic");
  assert.deepEqual(p.fuel, ["hybrid"]);
  assert.deepEqual(p.bodyTypes, ["suv"]);
  assert.ok(p.priorities?.includes("family") && p.priorities.includes("reliable"));
});

test("parses Hebrew preferences", () => {
  const p = parsePreferences("מחפש טויוטה קורולה היברידית עד 100 אלף");
  assert.equal(p.maxPrice, 100000);
  assert.deepEqual(p.makes, ["Toyota"]);
  assert.deepEqual(p.models, ["Corolla"]);
  assert.deepEqual(p.fuel, ["hybrid"]);
});

test("regex extractor reads a Hebrew WhatsApp post", () => {
  const l = regexExtract('למכירה קורולה 2020, יד 2, 85,000 ק"מ, ראשון לציון. מחיר 92,000 ש"ח', "whatsapp");
  assert.ok(l);
  assert.equal(l.make, "Toyota");
  assert.equal(l.model, "Corolla");
  assert.equal(l.year, 2020);
  assert.equal(l.km, 85000);
  assert.equal(l.hand, 2);
  assert.equal(l.price, 92000);
});

test("cross-posted listings are detected as duplicates", () => {
  const a = pool[0];
  const b: Listing = { ...a, id: "other", source: "facebook", km: a.km + 500, price: Math.round(a.price * 1.02) };
  assert.ok(isLikelySameCar(a, b));
  assert.ok(!isLikelySameCar(a, { ...b, year: a.year - 1 }));
});

test("listing with no preferences passes filters", () => {
  assert.ok(pool.every((l) => passesHardFilters(l, {})));
});

test("personal listings: valid ones pass, junk is dropped", async () => {
  const { parsePersonal } = await import("./personal");
  const { regexExtract } = await import("./extract");
  const l = regexExtract('מאזדה 3 2019, יד 1, 60,000 ק"מ. 78,000 ₪', "yad2", "https://www.yad2.co.il/item/abc")!;
  const mine = { ...l, id: `mine-${l.id}` };
  const out = parsePersonal([mine, { id: "demo-1", make: "x" }, "junk", { ...mine, id: "mine-<script>" }]);
  assert.equal(out.length, 1);
  assert.equal(out[0].make, "Mazda");
});

test("car valuation: comparables adjusted to year, mileage and hand", async () => {
  const { valueCar } = await import("./valuation");
  const base = (i: number, year: number, price: number, km: number, hand = 1): Listing => ({
    id: `y2-t${i}`, source: "yad2", title: "", make: "Toyota", model: "Corolla", year, price, km, hand, postedAt: NOW.toISOString() });
  const pool = [base(1, 2020, 90000, 60000), base(2, 2020, 94000, 55000), base(3, 2020, 86000, 70000), base(4, 2019, 80000, 80000), base(5, 2021, 99000, 40000)];
  const v = valueCar({ make: "Toyota", model: "Corolla", year: 2020, km: 60000, hand: 1 }, pool, NOW)!;
  assert.equal(v.basis, "comparables");
  assert.ok(v.estimate > 82000 && v.estimate < 98000, `estimate ${v.estimate}`);
  assert.ok(v.low <= v.estimate && v.estimate <= v.high);
  assert.equal(v.similar.length, 5);
  const older = valueCar({ make: "Toyota", model: "Corolla", year: 2020, km: 60000, hand: 3 }, pool, NOW)!;
  assert.ok(older.estimate < v.estimate, "a later hand is worth less");
  assert.equal(valueCar({ make: "Nope", model: "X", year: 2020 }, pool, NOW), null);
  // Recommended listing price: attractive round number, at or under the fair value.
  assert.ok(v.recommended <= v.estimate && v.recommended >= v.low, `recommended ${v.recommended}`);
  assert.equal(v.recommended % 1000, 900);
  assert.equal(v.points.length, 5);
  // Extra details move the price.
  const leasing = valueCar({ make: "Toyota", model: "Corolla", year: 2020, km: 60000, hand: 1, ownership: "leasing", accidents: "minor" }, pool, NOW)!;
  assert.ok(leasing.estimate < v.estimate * 0.92, "leasing + accident is worth clearly less");
  assert.deepEqual(leasing.adjustments.map((a) => a.pct), [-6, -5]);
  const white = valueCar({ make: "Toyota", model: "Corolla", year: 2020, km: 60000, hand: 1, color: "לבן" }, pool, NOW)!;
  assert.equal(white.estimate, v.estimate);
});

test("attractive asking price sits just under a round thousand", async () => {
  const { attractivePrice } = await import("./valuation");
  assert.equal(attractivePrice(88400), 87900);
  assert.equal(attractivePrice(120000), 119900);
  assert.equal(attractivePrice(7340), 7300);
});

test("second-hand cars rank above comparable first-hand cars, unless first hand is asked for", () => {
  const car = (id: string, hand: number): Listing => ({ id, source: "yad2", title: "", make: "Toyota", model: "Corolla", year: 2020, price: 85000, km: 80000, hand, postedAt: NOW.toISOString() });
  const pool = [car("y2-a", 1), car("y2-b", 2), car("y2-c", 2), car("y2-d", 1)];
  const ranked = rankListings(pool, {}, 4, NOW).map((s) => s.listing.hand);
  assert.deepEqual(ranked, [2, 2, 1, 1]);
  const firstHand = rankListings(pool, { maxHand: 1 }, 4, NOW).map((s) => s.listing.hand);
  assert.deepEqual(firstHand, [1, 1]);
});
