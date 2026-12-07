import { test } from "node:test";
import assert from "node:assert/strict";
import { businessStats, monthlyFixed, overheadPerCar } from "./business";
import type { DealerCar } from "./dealerTypes";

test("overhead per car spreads the monthly fixed costs and never divides by zero", () => {
  const s = { fixed_costs: [{ key: "rent", label: "", monthly: 12000 }, { key: "ins", label: "", monthly: 3000 }, { key: "x", label: "", monthly: -5 }], monthly_sales: 6 };
  assert.equal(monthlyFixed(s), 15000);
  assert.equal(overheadPerCar(s), 2500);
  assert.equal(overheadPerCar({ ...s, monthly_sales: 0 }), null);
  assert.equal(overheadPerCar({ ...s, monthly_sales: null }), null);
});

test("business stats count direct profit, days in stock and money still in stock", () => {
  const base = { id: "", make: "Kia", model: "Picanto", year: 2018, photos: [], created_at: "", updated_at: "" };
  const cars = [
    { ...base, status: "sold", bought_price: 30000, target_price: 36000, sold_price: 37000, bought_at: "2026-11-01", sold_at: "2026-11-21", tasks: [{ id: "a", key: "x", label: "", cost: 1000, done: true }] },
    { ...base, status: "prep", bought_price: 40000, tasks: [{ id: "b", key: "x", label: "", cost: 500, done: false }] },
    { ...base, status: "tracking", tasks: [] },
  ] as DealerCar[];
  const s = businessStats(cars, new Date("2026-11-30"));
  assert.equal(s.sold, 1);
  assert.equal(s.profit, 6000);
  assert.equal(s.avgDays, 20);
  assert.equal(s.capital, 40500);
  assert.equal(s.stock, 1);
  assert.equal(s.planned, 5000);
  assert.equal(s.actualVsPlanned, 6000);
});
