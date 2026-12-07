import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_TEMPLATE, adFacts, buildAd, fillTemplate, leadsByChannel, marketingTips, nextSlot, unsupportedNumbers, withChannel } from "./marketing";
import type { DealerCar, PrepTask } from "./dealerTypes";

const task = (key: string, done: boolean): PrepTask => ({ id: key, key, label: key, cost: 100, done });
const car = (p: Partial<DealerCar> = {}): DealerCar => ({
  id: "c", make: "Mazda", model: "3", year: 2016, km: 142000, hand: 2, gearbox: "automatic", city: "חיפה", photos: ["a", "b"], status: "ready",
  tasks: [task("test", true), task("paint", false)], target_price: 47900, created_at: "", updated_at: "", ...p,
});
const dealer = { business_name: "מגרש הדגמה", phone: "050-0000000" };

test("facts: only done tasks become claims", () => {
  const f = adFacts(car(), dealer);
  assert.deepEqual(f.done, ["עבר טסט לאחרונה"]);
  assert.equal(f.gearbox, "אוטומטי");
});

test("template fills fields and drops empty lines", () => {
  const f = adFacts(car({ hand: null, tasks: [] }), dealer);
  const out = fillTemplate(DEFAULT_TEMPLATE.body, f);
  assert.ok(out.includes("47,900") && out.includes("מגרש הדגמה"));
  assert.ok(!out.includes("{"));
  assert.ok(!out.split("\n").some((l) => l.trim() === ""));
});

test("channel copy: built from facts, within limits, numbers all supported", () => {
  const f = adFacts(car(), dealer);
  for (const ch of ["automoto", "yad2", "facebook", "instagram", "whatsapp"] as const) {
    const a = buildAd(f, ch, { style: "detailed", emphasis: ["condition", "price"] });
    assert.ok(a.text.length > 10);
    assert.deepEqual(unsupportedNumbers(a.text, f), [], ch);
  }
  assert.ok(buildAd(f, "instagram", { style: "short", emphasis: [] }).text.includes("#"));
  assert.deepEqual(unsupportedNumbers("רק 90,000 ק״מ, שנת 2016", f), ["90,000"]);
});

test("tips, lead attribution, schedule, channel log", () => {
  const c = car({ marketing: { channels: { yad2: { status: "active", price: 49900, publishedAt: "2026-11-01" } } } });
  const keys = marketingTips(c, { value: { estimate: 44000, low: 41000, high: 46000 }, now: new Date("2026-12-07") }).map((t) => t.key);
  assert.ok(keys.includes("photos") && keys.includes("stale") && keys.includes("price_high") && keys.includes("no_leads"));
  assert.deepEqual(leadsByChannel([{ source: "site" }, { source: "whatsapp" }, { source: "phone" }]), { automoto: 1, whatsapp: 1, other: 1 });
  const fri = nextSlot(new Date("2026-12-11T08:00:00"));
  assert.equal(fri.getHours(), 10);
  const m = withChannel(null, "facebook", { status: "active" }, { action: "publish", ok: true, msg: "x" });
  assert.equal(m.channels?.facebook?.status, "active");
  assert.equal(m.history?.length, 1);
});
