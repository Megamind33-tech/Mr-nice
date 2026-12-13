import { test } from "node:test";
import assert from "node:assert/strict";
import { dayOf, nextSteps, pipeline, progress, showChecklist, type Facts } from "../src/lib/activation.ts";

const zero: Facts = { players: 0, competitions: 0, payoutAccount: false, packages: 0, needs: 0, sellable: 0, followers: 0, media: 0, fundraising: 0, offersReceived: 0, quotesReceived: 0, campaignInvites: 0, paidByFans: 0, dealsAccepted: 0 };

test("days, progress and next steps", () => {
  assert.equal(dayOf(new Date("2026-01-01T10:00:00Z"), new Date("2026-01-01T23:00:00Z")), 1);
  assert.equal(dayOf(new Date("2026-01-01T10:00:00Z"), new Date("2026-01-15T11:00:00Z")), 15);
  assert.deepEqual(progress(zero), { done: 0, total: 8, percent: 0 });
  assert.deepEqual(nextSteps(zero).map((s) => s.key), ["squad", "compete", "payout"]);
  const f = { ...zero, players: 3, competitions: 1, payoutAccount: true };
  assert.deepEqual(nextSteps(f).map((s) => s.key), ["package", "needs", "sell"]);
  assert.equal(progress(f).done, 3);
});

test("pipeline keeps access apart from results; activation needs a way to be paid", () => {
  assert.equal(pipeline({ ...zero, quotesReceived: 2 }).activated, false);
  assert.equal(pipeline({ ...zero, quotesReceived: 2, payoutAccount: true }).activated, true);
  assert.deepEqual([pipeline({ ...zero, offersReceived: 1, paidByFans: 3 }).access, pipeline({ ...zero, offersReceived: 1, paidByFans: 3 }).results], [1, 3]);
  const all = { ...zero, players: 1, competitions: 1, payoutAccount: true, packages: 1, needs: 1, sellable: 1, followers: 5, media: 1 };
  assert.equal(showChecklist(3, all), false); assert.equal(showChecklist(3, zero), true); assert.equal(showChecklist(31, zero), false);
});
