import { test } from "node:test";
import assert from "node:assert/strict";
import { buildMarket, firstSyncByHost, headline, inProfile, isNew, listedAt, recentChange, sortModels } from "./marketOverview";
import type { Listing } from "./types";

const now = new Date("2026-12-07T12:00:00Z");
let i = 0;
const L = (p: Partial<Listing>): Listing => ({ id: `l${i++}`, source: "yad2", sourceHost: "yad2.co.il", title: "", make: "Mazda", model: "3", year: 2018, km: 90000, price: 60000, postedAt: "2026-12-07T00:00:00Z", firstSeen: "2026-11-20T00:00:00Z", ...p } as Listing);

test("new means first seen after the source's first collection", () => {
  const pool = [L({}), L({ firstSeen: "2026-12-05T00:00:00Z" }), L({ firstSeen: "2026-11-21T00:00:00Z" })];
  const first = firstSyncByHost(pool);
  assert.equal(listedAt(pool[0], first), undefined);
  assert.equal(listedAt(pool[2], first), undefined); // inside the two-day grace of the first load
  assert.ok(isNew(listedAt(pool[1], first), now));
});

test("recent price change from history", () => {
  assert.equal(recentChange({ price: 57000, priceHistory: [{ at: "2026-11-01", price: 60000 }, { at: "2026-12-03", price: 57000 }] }, now), -5);
  assert.equal(recentChange({ price: 60000, priceHistory: [{ at: "2026-11-01", price: 60000 }] }, now), null);
  assert.equal(recentChange({ price: 57000, priceHistory: [{ at: "2026-10-01", price: 60000 }, { at: "2026-10-20", price: 57000 }] }, now), null);
});

test("models, year bands and the buy profile", () => {
  const pool = [
    ...Array.from({ length: 6 }, (_, k) => L({ year: 2017 + (k % 2), price: 55000 + k * 1000, previousPrice: k === 0 ? 60000 : undefined })),
    ...Array.from({ length: 3 }, () => L({ make: "Kia", model: "Picanto", year: 2020, price: 50000 })),
  ];
  const d = buildMarket(pool, [], new Map(), 10, now);
  assert.equal(d.total, 9);
  const mazda = d.models.find((m) => m.key === "mazda|3")!;
  assert.equal(mazda.n, 6);
  assert.equal(mazda.years!.length, 2);
  assert.equal(mazda.dropShare, 17);
  assert.equal(sortModels(d.models, "n")[0].key, "mazda|3");
  assert.equal(headline(d, null, false, now).listings, 9);
  assert.equal(headline(d, { makes: ["Kia"] }, false, now).listings, 3);
  assert.equal(headline(d, { maxYear: 2017 }, false, now).listings, 3);
  assert.equal(inProfile({ models: ["mazda|cx-5"] }, mazda), false);
  assert.equal(inProfile({ models: ["kia|picanto"] }, mazda), true); // a model filter only narrows its own make
});
