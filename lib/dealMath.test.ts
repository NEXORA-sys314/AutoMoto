import { test } from "node:test";
import assert from "node:assert/strict";
import { computeDeal, fourValues, scenarios } from "./dealMath";

const band = { estimate: 100000, low: 92000, high: 108000, floor: 80000 };

test("four values: normal, improved in the upper range, quick at the lower edge; current needs condition data", () => {
  const v = fourValues(band);
  assert.equal(v.normal, 100000);
  assert.equal(v.improved, 104000);
  assert.equal(v.quick, 92000);
  assert.equal(v.current, null);
  assert.equal(fourValues(band, 6000).current, 94000);
  assert.equal(fourValues({ ...band, low: 97000 }).quick, 93000); // never above 93% of the estimate
});

test("deal: time costs, direct profit, profit after overhead and the max purchase price", () => {
  const d = computeDeal({ sale: 100000, buy: 80000, prep: 3000, days: 30, financeRate: 0.073, dailyCost: 20, overhead: 2000, targetProfit: 5000 });
  assert.equal(d.finance, 480); // 80,000 × 7.3% × 30/365
  assert.equal(d.holding, 600);
  assert.equal(d.direct, 100000 - 80000 - 3000 - 1080);
  assert.equal(d.afterOverhead, d.direct - 2000);
  // At maxBuy the profit after overhead is at least the target.
  const at = computeDeal({ sale: 100000, buy: d.maxBuy, prep: 3000, days: 30, financeRate: 0.073, dailyCost: 20, overhead: 2000, targetProfit: 5000 });
  assert.ok(at.afterOverhead >= 5000);
  assert.ok(at.afterOverhead < 5000 + 600);
});

test("no financing, holding or overhead: the simple formula", () => {
  const d = computeDeal({ sale: 50000, buy: 40000, prep: 2000, days: 20, targetProfit: 4000 });
  assert.equal(d.direct, 8000);
  assert.equal(d.afterOverhead, 8000);
  assert.equal(d.maxBuy, 44000);
});

test("scenarios: pessimistic sells lower, later and costs more; optimistic the opposite", () => {
  const base = { sale: 98000, buy: 80000, prep: 3000, days: 30, financeRate: 0.08, targetProfit: 5000 };
  const [p, r, o] = scenarios(base, fourValues(band));
  assert.equal(p.sale, 92000); assert.equal(p.days, 45); assert.equal(p.prep, 3600);
  assert.equal(r.sale, 98000); assert.equal(r.days, 30);
  assert.equal(o.sale, 104000); assert.equal(o.days, 21); assert.equal(o.prep, 2700);
  assert.ok(p.direct < r.direct && r.direct < o.direct);
});
