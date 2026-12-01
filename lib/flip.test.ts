import { test } from "node:test";
import assert from "node:assert/strict";
import { computeFlip, defaultProfit, liquidityFor } from "./flip";
import { validBusinessId } from "./ids";
import type { Listing } from "./types";

test("max purchase price = sale − costs − profit, rounded down to 500", () => {
  const r = computeFlip(50000, [{ key: "paint", label: "", amount: 900, qty: 2 }, { key: "test", label: "", amount: 600 }], 5000);
  assert.equal(r.costs, 2400);
  assert.equal(r.maxBuy, 42500); // 50,000 − 2,400 − 5,000 = 42,600 → 42,500
});

test("asking price above the max shows the gap and the reduced profit", () => {
  const r = computeFlip(40000, [{ key: "x", label: "", amount: 1000 }], 4000, 37000);
  assert.equal(r.maxBuy, 35000);
  assert.equal(r.gapToAsk, 2000);
  assert.equal(r.profitAtAsk, 2000);
});

test("default profit target is 8% with a 3,000 floor", () => {
  assert.equal(defaultProfit(20000), 3000);
  assert.equal(defaultProfit(100000), 8000);
});

test("liquidity reads how long similar listings stay up", () => {
  const now = new Date("2026-12-01T00:00:00Z");
  const mk = (id: string, daysAgo: number): Listing => ({ id, source: "yad2", title: "", make: "Kia", model: "Picanto", year: 2019, price: 40000, km: 80000, postedAt: new Date(now.getTime() - daysAgo * 86400000).toISOString() });
  const fast = liquidityFor({ make: "Kia", model: "Picanto", year: 2019 }, [mk("a", 3), mk("b", 5), mk("c", 9)], now);
  assert.equal(fast.speed, "fast");
  assert.equal(fast.medianDaysListed, 5);
  const slow = liquidityFor({ make: "Kia", model: "Picanto", year: 2019 }, [mk("a", 40), mk("b", 50), mk("c", 60)], now);
  assert.equal(slow.speed, "slow");
  assert.equal(liquidityFor({ make: "Kia", model: "Rio", year: 2019 }, [mk("a", 3)], now).speed, "unknown");
});

test("business number check digit", () => {
  assert.equal(validBusinessId("000000018"), true);
  assert.equal(validBusinessId("000000019"), false);
  assert.equal(validBusinessId("12345"), false);
});
