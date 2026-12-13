import { test } from "node:test";
import assert from "node:assert/strict";
import { canMovePo, cancelProblem, poPurpose, ratingProblem, ratingSummary, supplyAgreementProblem, supplyTerms } from "../src/lib/procurement.ts";

test("only the supplier ships and only the club confirms receipt", () => {
  assert.ok(canMovePo("issued", "dispatched", "supplier"));
  assert.ok(!canMovePo("issued", "dispatched", "club"));
  assert.ok(canMovePo("delivered", "received", "club"));
  assert.ok(!canMovePo("delivered", "received", "supplier"));
  assert.ok(canMovePo("delivered", "disputed", "club") && canMovePo("disputed", "delivered", "supplier"));
  assert.ok(!canMovePo("received", "disputed", "club"));
});

test("cancel only before money is taken; purpose follows the listing", () => {
  assert.equal(cancelProblem(0, 0), null);
  assert.match(cancelProblem(100, 0)!, /refund/);
  assert.match(cancelProblem(0, 5)!, /waiting/);
  assert.equal(poPurpose("gear"), "equipment");
  assert.equal(poPurpose("service"), "marketplace");
  assert.equal(poPurpose(null), "marketplace");
});

test("ratings", () => {
  assert.match(ratingProblem(5, "delivered")!, /confirmed/);
  assert.match(ratingProblem(6, "received")!, /1 to 5/);
  assert.equal(ratingProblem(4, "received"), null);
  assert.deepEqual(ratingSummary([5, 4, 4]), { avg: 4.3, count: 3 });
  assert.equal(ratingSummary([]), null);
});

test("exclusivity is opt-in, scoped and at most three years", () => {
  const t = "2027-01-01";
  assert.equal(supplyAgreementProblem({ startsOn: "2027-01-01", endsOn: "2027-12-31", exclusive: false, scope: "" }, t), null);
  assert.match(supplyAgreementProblem({ startsOn: "2027-01-01", endsOn: "2027-12-31", exclusive: true, scope: "" }, t)!, /covers/);
  assert.match(supplyAgreementProblem({ startsOn: "2027-01-01", endsOn: "2030-06-01", exclusive: true, scope: "balls" }, t)!, /three years/);
  assert.equal(supplyAgreementProblem({ startsOn: "2027-01-01", endsOn: "2030-01-01", exclusive: true, scope: "balls" }, t), null);
  assert.match(supplyAgreementProblem({ startsOn: "2027-02-01", endsOn: "2027-01-01", exclusive: false, scope: "" }, t)!, /after/);
  const terms = supplyTerms({ club: "A", supplier: "B", title: "Balls", value: "$10.00", startsOn: "2027-01-01", endsOn: "2027-12-31", exclusive: false, scope: "", extra: "" });
  assert.match(terms, /Exclusivity: none/);
});

import { buyableProblem, canMoveMarketOrder } from "../src/lib/procurement.ts";
test("marketplace gear orders", () => {
  const l = { kind: "gear", priceUnit: "fixed", priceMinor: 2000, status: "active", hidden: false, sellerId: "s" };
  assert.equal(buyableProblem(l, "b"), null);
  assert.match(buyableProblem(l, "s")!, /own/);
  assert.match(buyableProblem({ ...l, kind: "service" }, "b")!, /Message/);
  assert.match(buyableProblem({ ...l, status: "sold" }, "b")!, /no longer/);
  assert.ok(canMoveMarketOrder("paid", "shipped", "seller") && !canMoveMarketOrder("paid", "shipped", "buyer"));
  assert.ok(canMoveMarketOrder("shipped", "received", "buyer") && !canMoveMarketOrder("shipped", "received", "seller"));
});
