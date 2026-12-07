import { test } from "node:test";
import assert from "node:assert/strict";
import { sellScore, similarIndex } from "./sellability";
import { illustrativeTrend, priceDrop, statsFor } from "./marketHistory";
import type { Listing } from "./types";

const hist = (o: Partial<{ active: number; removed: number; lifeMed: number | null; lifeN: number }> = {}) => ({ active: 10, new7: 3, removed: 5, dropped: 1, lifeMed: 20, lifeN: 10, since: "2026-11-01", ...o });

test("a cheap car with little competition that sells fast scores high; the opposite scores low", () => {
  const good = sellScore({ price: 85000, estimate: 100000, supply: 3, medianDaysListed: 7, history: hist({ removed: 8, active: 10 }) });
  const bad = sellScore({ price: 118000, estimate: 100000, supply: 90, medianDaysListed: 80, history: hist({ removed: 1, active: 60 }) });
  assert.ok(good.score >= 80, `good ${good.score}`);
  assert.ok(bad.score <= 20, `bad ${bad.score}`);
  assert.equal(good.level, "high");
  assert.equal(bad.level, "low");
  assert.equal(good.factors.length, 4);
});

test("missing factors are left out and the rest re-weighted; confidence drops", () => {
  const s = sellScore({ price: 100000, supply: 2, medianDaysListed: null });
  assert.deepEqual(s.factors.map((f) => f.key), ["supply"]);
  assert.equal(s.score, 100);
  assert.equal(s.confidence, "low");
});

test("time to sell only with enough history behind it", () => {
  const base = { price: 100000, estimate: 100000, supply: 10, medianDaysListed: 14, history: hist({ lifeN: 12, lifeMed: 20 }) };
  assert.equal(sellScore({ ...base, historyDays: 7 }).timeToSell, null);
  assert.deepEqual(sellScore({ ...base, historyDays: 45 }).timeToSell, { low: 14, high: 28 });
  assert.equal(sellScore({ ...base, historyDays: 45, history: hist({ lifeN: 3 }) }).timeToSell, null);
});

test("similar cars: same model, year ±2, not the car itself", () => {
  const now = new Date("2026-12-07");
  const mk = (id: string, year: number, daysAgo: number) => ({ id, make: "Kia", model: "Picanto", year, firstSeen: new Date(now.getTime() - daysAgo * 86400000).toISOString(), postedAt: now.toISOString() }) as Listing;
  const idx = similarIndex([mk("a", 2018, 10), mk("b", 2019, 20), mk("c", 2017, 30), mk("d", 2012, 5), mk("me", 2018, 1)], now);
  assert.deepEqual(idx({ id: "me", make: "Kia", model: "Picanto", year: 2018 }), { supply: 3, medianDaysListed: 20 });
});

test("history sums a model over neighbouring years; price drop from the first price seen", () => {
  const m = new Map([["kia|picanto|2018", hist({ active: 4, removed: 2, lifeMed: 10, lifeN: 2 })], ["kia|picanto|2019", hist({ active: 6, removed: 3, lifeMed: 20, lifeN: 2 })]]);
  const s = statsFor(m, { make: "Kia", model: "Picanto", year: 2018 });
  assert.equal(s.active, 10); assert.equal(s.removed, 5); assert.equal(s.lifeMed, 15);
  assert.deepEqual(priceDrop({ price: 90000, priceHistory: [{ at: "", price: 100000 }, { at: "", price: 90000 }] }), { from: 100000, pct: 10 });
  assert.equal(priceDrop({ price: 90000 }), null);
});

test("illustrative trend ends at today's real median and is stable per model", () => {
  const a = illustrativeTrend("kia|picanto", 50000, 12, new Date("2026-12-07"));
  assert.equal(a.length, 26);
  assert.equal(a[25].median, 50000);
  assert.equal(a[25].listings, 12);
  assert.deepEqual(a, illustrativeTrend("kia|picanto", 50000, 12, new Date("2026-12-07")));
  assert.ok(a[0].median > a[25].median); // older asking prices were higher
});
