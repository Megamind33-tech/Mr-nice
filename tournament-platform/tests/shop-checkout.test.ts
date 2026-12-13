import { test } from "node:test";
import assert from "node:assert/strict";
import { commissionFor, commissionRateProblem, commissionState, holdUntil, normCode, promoDiscount, promoProblem, promoShapeProblem } from "../src/lib/shop-checkout.ts";

const P = { code: "XMAS", percentOff: 10, amountOffMinor: null, appliesTo: "all", maxUses: 2, used: 0, startsOn: "2026-12-01", endsOn: "2026-12-26", active: true };

test("promo validity", () => {
  assert.equal(promoProblem(P, "product", "2026-12-10"), null);
  assert.match(promoProblem(P, "donation", "2026-12-10")!, /donations/);
  assert.match(promoProblem(P, "product", "2026-11-30")!, /not active|isn't active/);
  assert.match(promoProblem(P, "product", "2026-12-27")!, /expired/);
  assert.match(promoProblem({ ...P, used: 2 }, "product", "2026-12-10")!, /used up/);
  assert.match(promoProblem({ ...P, appliesTo: "ticket" }, "product", "2026-12-10")!, /tickets only/);
  assert.match(promoProblem(null, "product", "2026-12-10")!, /valid/);
});

test("discount amounts", () => {
  assert.equal(promoDiscount({ percentOff: 10, amountOffMinor: null }, 2599), 259);
  assert.equal(promoDiscount({ percentOff: null, amountOffMinor: 5000 }, 3000), 3000);
  assert.equal(promoDiscount({ percentOff: 100, amountOffMinor: null }, 3000), 3000);
  assert.equal(normCode(" xmas-26 !"), "XMAS-26");
  assert.match(promoShapeProblem({ code: "AB", percentOff: 5, amountOffMinor: null, startsOn: "", endsOn: "" })!, /3 letters/);
  assert.match(promoShapeProblem({ code: "ABC", percentOff: 5, amountOffMinor: 100, startsOn: "", endsOn: "" })!, /not both/);
  assert.equal(promoShapeProblem({ code: "ABC", percentOff: 5, amountOffMinor: null, startsOn: "", endsOn: "" }), null);
});

test("commissions", () => {
  assert.equal(commissionFor(4500, 1000), 450);
  assert.equal(commissionFor(999, 150), 14);
  assert.match(commissionRateProblem(3001)!, /30%/);
  const paid = new Date("2026-12-01T00:00:00Z"), h = holdUntil(paid);
  assert.equal(commissionState({ status: "pending", holdUntil: h }, new Date("2026-12-10T00:00:00Z")), "pending");
  assert.equal(commissionState({ status: "pending", holdUntil: h }, new Date("2026-12-15T00:00:00Z")), "approved");
  assert.equal(commissionState({ status: "cancelled", holdUntil: h }, new Date("2026-12-20T00:00:00Z")), "cancelled");
});

test("the hold window can only be shortened in test mode", () => {
  const t = new Date("2026-12-01T00:00:00Z");
  assert.equal(holdUntil(t, { COMMISSION_HOLD_SECONDS: "5" }).getTime(), t.getTime() + 14 * 864e5);
  assert.equal(holdUntil(t, { PAYMENTS_TEST_MODE: "1", COMMISSION_HOLD_SECONDS: "5" }).getTime(), t.getTime() + 5000);
});
