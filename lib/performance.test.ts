import { test } from "node:test";
import assert from "node:assert/strict";
import { performance, performanceInsights } from "./performance";
import { emptySettings } from "./business";
import type { DealerCar } from "./dealerTypes";
import type { CrmLead } from "./leads";

const now = new Date("2026-12-07T12:00:00Z");
const car = (p: Partial<DealerCar>): DealerCar => ({ id: Math.random().toString(36), make: "Mazda", model: "3", year: 2016, photos: [], status: "sold", tasks: [], created_at: "", updated_at: "", ...p });
const settings = { ...emptySettings(), fixed_costs: [{ key: "rent", label: "שכירות", monthly: 6000 }], monthly_sales: 3, target_profit: 5000, target_days: 30 };

test("profit, fixed costs once, allocation for comparison, period", () => {
  const a = car({ bought_price: 40000, sold_price: 48000, bought_at: "2026-11-20", sold_at: "2026-12-03", planned_profit: 6000, tasks: [{ id: "t", key: "test", label: "טסט", cost: 500, done: true, actual: 1000 }] });
  const b = car({ make: "Kia", model: "Picanto", bought_price: 25000, sold_price: 31000, bought_at: "2026-08-01", sold_at: "2026-09-25", planned_profit: 5000 });
  const leads = [{ id: "l", name: "x", source: "manual", channel: "yad2", status: "won", car_id: a.id, created_at: "2026-11-25" } as CrmLead];
  const m = performance([a, b], leads, settings, "month", now);
  assert.equal(m.sold, 1);
  assert.equal(m.profit, 7000);
  assert.equal(m.deals[0].channel, "yad2");
  assert.equal(m.deals[0].gap, 1000);
  assert.equal(m.allocated, 2000); // 6000 / 3 per car
  assert.equal(m.net, m.profit - m.fixedActual); // actual costs deducted once
  const y = performance([a, b], leads, settings, "year", now);
  assert.equal(y.sold, 2);
  assert.ok(y.deals.find((d) => d.title.includes("Picanto") || d.title.includes("פיקנטו"))!.flags.includes("עמד הרבה זמן"));
  assert.equal(y.fixedActual, 72000);
  assert.ok(performanceInsights(y, settings).some((t) => t.includes("לא שיניתי")));
});
