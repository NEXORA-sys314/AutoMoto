import { test } from "node:test";
import assert from "node:assert/strict";
import { alternativesFor, awaitingReply, interestScore, leadChannel, leadReminders, leadStats, suggestReplies, timeline, type CrmLead } from "./leads";
import type { DealerCar } from "./dealerTypes";

const now = new Date("2026-12-07T12:00:00");
const lead = (p: Partial<CrmLead>): CrmLead => ({ id: Math.random().toString(36), name: "אבי כהן", source: "site", status: "new", created_at: "2026-12-07T10:00:00", ...p });
const car = (p: Partial<DealerCar>): DealerCar => ({ id: "c1", make: "Mazda", model: "3", year: 2016, photos: [], status: "published", tasks: [], target_price: 48000, created_at: "", updated_at: "", ...p });
const dealer = { contact_name: "רועי לוי", business_name: "מגרש הדגמה" };

test("channel, timeline and awaiting reply", () => {
  assert.equal(leadChannel({ source: "site" }), "automoto");
  assert.equal(leadChannel({ source: "manual", channel: "yad2" }), "yad2");
  const l = lead({ message: "עדיין זמין?" });
  assert.equal(timeline(l).length, 1);
  assert.equal(awaitingReply(l), true);
  const answered = lead({ message: "עדיין זמין?", status: "contacted", history: [{ at: "2026-12-07T11:00:00", kind: "out", text: "כן" }] });
  assert.equal(awaitingReply(answered), false);
  const again = lead({ ...answered, history: [...answered.history!, { at: "2026-12-07T11:30:00", kind: "in", text: "ומחיר?" }] });
  assert.equal(awaitingReply(again), true);
});

test("interest: visit request is warmer than hesitation; closed leads fixed", () => {
  const hot = interestScore(lead({ message: "אפשר לבוא לראות מחר? יש אפשרות מימון?" }), now);
  const cold = interestScore(lead({ message: "אולי, צריכה לדבר עם בעלי", created_at: "2026-11-01T10:00:00" }), now);
  assert.ok(hot.score > cold.score && hot.level !== "cold" && cold.level === "cold");
  assert.equal(interestScore(lead({ status: "won" }), now).score, 100);
});

test("replies use car facts only; sold car offers alternatives", () => {
  const c = car({ km: 142000, tasks: [{ id: "t", key: "test", label: "טסט", cost: 0, done: true }] });
  const r = suggestReplies(lead({ message: "כמה ק״מ ויש טסט? מה המחיר הסופי?" }), c, dealer, [], now);
  assert.ok(r.find((x) => x.key === "price")!.text.includes("48,000"));
  assert.ok(r.find((x) => x.key === "details")!.text.includes("עבר טסט לאחרונה"));
  const alt = car({ id: "c2", make: "Kia", model: "Ceed", target_price: 46000, status: "ready" });
  assert.deepEqual(alternativesFor(c, [c, alt, car({ id: "c3", target_price: 90000 })]).map((x) => x.id), ["c2"]);
  const sold = suggestReplies(lead({}), car({ status: "sold" }), dealer, [alt], now);
  assert.equal(sold[0].key, "sold");
  assert.ok(sold[0].text.includes("Ceed"));
});

test("stats and reminders", () => {
  const ls = [
    lead({ channel: "yad2", source: "manual", status: "won", history: [{ at: "2026-12-07T10:30:00", kind: "out", text: "x" }] }),
    lead({ channel: "yad2", source: "manual", status: "lost" }),
    lead({ status: "meeting", meeting_at: "2026-12-08T17:30:00", history: [{ at: "2026-12-07T11:00:00", kind: "call", text: "" }] }),
    lead({ status: "contacted", follow_up_at: "2026-12-07T09:00:00", history: [{ at: "2026-12-07T11:00:00", kind: "out", text: "" }] }),
  ];
  const s = leadStats(ls);
  assert.equal(s.channels.find((c) => c.channel === "yad2")!.rate, 50);
  assert.equal(s.medianFirstReplyHours, 1);
  const r = leadReminders(ls, now).map((x) => x.kind).sort();
  assert.deepEqual(r, ["follow", "meeting"]);
});
