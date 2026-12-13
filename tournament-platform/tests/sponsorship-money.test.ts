import { test } from "node:test";
import assert from "node:assert/strict";
import { allocate, canMoveDelivery, commitmentProblem, instalmentProblem, offerMoney, renewalDates, splitEqually } from "../src/lib/sponsorship-money.ts";

test("money position: only confirmed payments count; pending reserves; refunds come off", () => {
  const now = new Date("2026-12-13T12:00:00Z");
  const m = offerMoney(2_000_000, [
    { status: "succeeded", amountMinor: 500_000 }, { status: "partially_refunded", amountMinor: 500_000, refundedMinor: 100_000 },
    { status: "pending", amountMinor: 300_000, createdAt: new Date("2026-12-13T11:50:00Z") }, { status: "pending", amountMinor: 999, createdAt: new Date("2026-12-13T10:00:00Z") },
    { status: "failed", amountMinor: 700_000 },
  ], now);
  assert.deepEqual(m, { committed: 2_000_000, paid: 900_000, pending: 300_000, outstanding: 800_000, fullyPaid: false });
  assert.match(instalmentProblem(800_001, m.outstanding)!, /more than/);
  assert.equal(instalmentProblem(800_000, m.outstanding), null);
  assert.match(instalmentProblem(1, 0)!, /Nothing/);
});

test("the prompt's example: K20,000 to five beneficiaries with a 25% programme allocation", () => {
  const a = allocate(splitEqually(2_000_000, 5).map((g, i) => ({ key: `b${i}`, grossMinor: g })), 2500);
  assert.equal(a.totalMinor, 2_000_000); assert.equal(a.gsnMinor, 500_000); assert.equal(a.netMinor, 1_500_000);
  assert.ok(a.lines.every((l) => l.netMinor === 300_000));
  const none = allocate([{ key: "x", grossMinor: 1000 }], null);
  assert.equal(none.gsnMinor, 0);
});

test("equal split adds up exactly", () => {
  assert.deepEqual(splitEqually(1000, 3), [334, 333, 333]);
  assert.equal(splitEqually(1001, 7).reduce((a, b) => a + b), 1001);
});

test("deliveries: sponsor delivers, beneficiary confirms or says not received", () => {
  assert.equal(canMoveDelivery("pending", "delivered", "brand"), true);
  assert.equal(canMoveDelivery("pending", "delivered", "recipient"), false);
  assert.equal(canMoveDelivery("delivered", "confirmed", "recipient"), true);
  assert.equal(canMoveDelivery("delivered", "confirmed", "brand"), false);
  assert.equal(canMoveDelivery("delivered", "pending", "recipient"), true);
});

test("commitment checks and renewal dates", () => {
  assert.match(commitmentProblem({ title: "Season", kind: "cash", lines: [] })!, /at least one/);
  assert.match(commitmentProblem({ title: "Season", kind: "cash", lines: [{ grossMinor: 0 }] })!, /above zero/);
  assert.equal(commitmentProblem({ title: "Season", kind: "product", lines: [{ grossMinor: 5 }] }), null);
  assert.deepEqual(renewalDates("2026-01-01", "2026-12-31"), { startsOn: "2027-01-01", endsOn: "2027-12-31" });
});
