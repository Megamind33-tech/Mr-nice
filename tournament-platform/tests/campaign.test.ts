import { test } from "node:test";
import assert from "node:assert/strict";
import { milestoneProblem, milestoneStates, spendProblem } from "../src/lib/campaign.ts";

const m = (id: string, t: number, d: Date | null = null) => ({ id, title: id, targetCents: t, deliveredAt: d });

test("milestones: funded, next and later follow the money; delivered is the club's word", () => {
  const s = milestoneStates([m("c", 30000), m("a", 10000, new Date()), m("b", 20000)], 15000);
  assert.deepEqual(s.map((x) => [x.id, x.state]), [["a", "delivered"], ["b", "next"], ["c", "later"]]);
  assert.equal(s[1].pct, 75);
  assert.deepEqual(milestoneStates([m("a", 10000)], 12000).map((x) => x.state), ["funded"]);
});

test("spending cannot run ahead of donations received", () => {
  assert.equal(spendProblem(10000, 6000, 4000), null);
  assert.match(spendProblem(10000, 6000, 4001)!, /more than the donations/);
  assert.match(spendProblem(10000, 0, 0)!, /how much/);
});

test("milestone targets are steps toward the goal", () => {
  assert.equal(milestoneProblem(50000, 20000, [10000]), null);
  assert.match(milestoneProblem(50000, 60000, [])!, /goal/);
  assert.match(milestoneProblem(null, 10000, [10000])!, /already/);
  assert.equal(milestoneProblem(null, 999999, []), null, "no goal, no ceiling");
});

import { canAskAgain, canVerify } from "../src/lib/campaign.ts";
test("association verification moves", () => {
  assert.equal(canVerify("requested", "verified"), true);
  assert.equal(canVerify("requested", "revoked"), false);
  assert.equal(canVerify("verified", "revoked"), true);
  assert.equal(canVerify("declined", "verified"), false);
  assert.deepEqual(([null, "requested", "verified", "declined", "revoked"] as const).map((s) => canAskAgain(s)), [true, false, false, true, true]);
});
