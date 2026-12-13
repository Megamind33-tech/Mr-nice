import { test } from "node:test";
import assert from "node:assert/strict";
import { splitShares } from "../src/lib/bonuses.ts";
import { approachProblem, canAnswerApproach, canWithdrawApproach } from "../src/lib/approaches.ts";

test("split shares always add up to what reached GSN", () => {
  for (const [gross, net] of [[[100, 100, 100], 290], [[250, 500], 731], [[1, 1, 1, 1, 1, 1, 1], 5], [[99999], 98000], [[3, 7], 10]] as [number[], number][]) {
    const s = splitShares(gross, net);
    assert.equal(s.reduce((a, b) => a + b, 0), net);
    assert.ok(s.every((x) => Number.isInteger(x) && x >= 0));
  }
});

test("split shares follow what each was owed", () => {
  assert.deepEqual(splitShares([100, 300], 400), [100, 300]);
  assert.deepEqual(splitShares([100, 300], 200), [50, 150]);
  assert.deepEqual(splitShares([100, 100, 100], 100), [34, 33, 33]);
});

test("nothing to share gives nothing", () => {
  assert.deepEqual(splitShares([100, 100], 0), [0, 0]);
  assert.deepEqual(splitShares([], 100), []);
  assert.throws(() => splitShares([1.5], 10));
});

test("approach rules", () => {
  const msg = "We would like you to join our pre-season trial in March.";
  assert.equal(approachProblem({ kind: "trial", message: msg, wageMinor: null, wageGiven: false }), null);
  assert.equal(approachProblem({ kind: "contract", message: msg, wageMinor: 150000, wageGiven: true }), null);
  assert.match(approachProblem({ kind: "trial", message: msg, wageMinor: 150000, wageGiven: true })!, /contract offer only/);
  assert.match(approachProblem({ kind: "contract", message: msg, wageMinor: null, wageGiven: true })!, /wage/);
  assert.match(approachProblem({ kind: "loan", message: msg, wageMinor: null, wageGiven: false })!, /Choose/);
  assert.match(approachProblem({ kind: "trial", message: "hi", wageMinor: null, wageGiven: false })!, /couple of sentences/);
  assert.ok(canAnswerApproach("open") && !canAnswerApproach("accepted") && canWithdrawApproach("open") && !canWithdrawApproach("declined"));
});
