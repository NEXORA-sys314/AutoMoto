import { test } from "node:test";
import assert from "node:assert/strict";
import { costFactor, customRepair, expectedMaintenance, nearTermRisks, repairFor, repairsRange, repairsTotal } from "./repairs";

const now = new Date("2026-12-01");

test("cost factor scales with segment, age and mileage", () => {
  assert.equal(costFactor({ make: "Mazda", year: 2024, km: 20000 }, now).factor, 1);
  assert.ok(costFactor({ make: "BMW", year: 2024, km: 20000 }, now).factor > 1.5);
  assert.ok(costFactor({ make: "Toyota", year: 2024, km: 20000 }, now).factor < 1);
  assert.ok(costFactor({ make: "Mazda", year: 2012, km: 220000 }, now).factor > 1.3);
});

test("repairs: cosmetic excluded by default, totals count included items once", () => {
  const car = { make: "Mazda", year: 2024, km: 20000 };
  const a = repairFor("scratch", car)!; const b = repairFor("tires", car)!; const c = customRepair("החלפת מראה", 450);
  assert.equal(a.include, false);
  assert.equal(b.include, true);
  assert.equal(repairsTotal([a, b, c]), b.cost + 450);
  const r = repairsRange([a, b, c]);
  assert.equal(r.low, b.low + 450);
  assert.ok(b.cost >= b.low && b.cost <= b.high);
  assert.equal(repairFor("nope", car), null);
  assert.equal(repairFor("leak", car)!.needsPro, true);
});

test("maintenance skips items already covered by a repair; risks are generic", () => {
  const car = { make: "Mazda", year: 2015, km: 130000, fuel: "petrol" };
  const m = expectedMaintenance(car, ["tires"], now);
  assert.ok(!m.some((x) => x.key === "tires"));
  assert.ok(m.some((x) => x.key === "brakes"));
  assert.ok(m.every((x) => x.include === false && x.low <= x.high));
  assert.ok(nearTermRisks(car, now).length > 0);
  assert.equal(nearTermRisks({ make: "Mazda", year: 2025, km: 5000 }, now).length, 0);
});
