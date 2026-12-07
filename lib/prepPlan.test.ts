import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPlan, carAlerts, groupOf, nextTask, planBudget, priceSuggestion } from "./prepPlan";
import { carProfit, prepCost, type DealerCar, type PrepTask } from "./dealerTypes";

const task = (p: Partial<PrepTask>): PrepTask => ({ id: Math.random().toString(36).slice(2), key: "custom", label: "x", cost: 0, done: false, ...p });
const now = new Date("2026-12-07");
const car = (p: Partial<DealerCar>): DealerCar => ({
  id: "c", make: "Mazda", model: "3", year: 2016, photos: [], status: "prep", tasks: [], created_at: "", updated_at: "",
  bought_price: 40000, target_price: 50000, bought_at: "2026-12-04", ...p,
});

test("groups: stored, preset, label words", () => {
  assert.equal(groupOf({ key: "repair:abc", label: "x", group: "body" }), "body");
  assert.equal(groupOf({ key: "test", label: "טסט" }), "mech");
  assert.equal(groupOf({ key: "custom", label: "מגני רפש" }), "clean");
  assert.equal(groupOf({ key: "custom", label: "צבע דלת" }), "body");
  assert.equal(groupOf({ key: "ads", label: "פרסום" }), "publish");
});

test("plan order and budget: actual replaces estimate, overrun counted on paid tasks only", () => {
  const tasks = [task({ key: "polish", label: "פוליש", cost: 450, done: true, actual: 700 }), task({ key: "test", label: "טסט", cost: 600 }), task({ key: "paint", label: "צבע", cost: 1800, low: 1200, high: 2500 })];
  const plan = buildPlan(tasks);
  assert.deepEqual(plan.map((g) => g.key), ["mech", "body", "clean"]);
  const b = planBudget(tasks);
  assert.equal(b.estimate, 2850);
  assert.equal(b.low, 450 + 600 + 1200);
  assert.equal(b.spent, 700);
  assert.equal(b.overrun, 250);
  assert.equal(b.forecast, 700 + 600 + 1800);
  assert.equal(b.remaining, 2400);
  assert.equal(nextTask(tasks)?.key, "test");
  assert.equal(prepCost({ tasks }), 3100);
  assert.equal(carProfit(car({ tasks })).planned, 50000 - 40000 - 3100);
});

test("alerts: overrun, delay, long stock with a price suggestion that keeps a profit", () => {
  const over = car({ tasks: [task({ cost: 1000, done: true, actual: 1600 }), task({ cost: 500 })], bought_at: "2026-11-25" });
  const keys = carAlerts(over, { now }).map((a) => a.key);
  assert.ok(keys.includes("overrun") && keys.includes("prep_delay"));
  assert.deepEqual(carAlerts(car({ tasks: [task({ cost: 1000, done: true, actual: 1050 })] }), { now }), []);
  const old = car({ status: "published", bought_at: "2026-10-20", tasks: [] });
  const a = carAlerts(old, { now, targetDays: 30, leads: 0 });
  const ls = a.find((x) => x.key === "long_stock")!;
  assert.ok(ls.suggestion && ls.suggestion.price < 50000 && ls.suggestion.profitAfter > 0);
  assert.ok(a.some((x) => x.key === "no_leads"));
  assert.equal(priceSuggestion(car({ bought_price: 49500 }), 5), null);
  assert.deepEqual(carAlerts(car({ status: "sold" }), { now }), []);
});

test("no second price suggestion within a week of a cut", () => {
  const c = car({ status: "published", bought_at: "2026-10-20", tasks: [], overrides: { price_cut_at: "2026-12-04" } });
  const ls = carAlerts(c, { now, targetDays: 30 }).find((x) => x.key === "long_stock")!;
  assert.equal(ls.suggestion, undefined);
});
