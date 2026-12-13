import { test } from "node:test";
import assert from "node:assert/strict";
import { aggregate, bulkOfferProblem, feeBreakdown } from "../src/lib/demand.ts";

test("demand totals by kind and country, budgets per currency", () => {
  const g = aggregate([
    { kind: "transport", country: "Zambia", currency: "ZMW", budgetMinor: 500000, neededBy: "2027-02-01", clubId: "a" },
    { kind: "transport", country: "zambia ", currency: "ZMW", budgetMinor: 300000, neededBy: "2027-01-15", clubId: "b" },
    { kind: "transport", country: "Zambia", currency: "USD", budgetMinor: 10000, neededBy: null, clubId: "b" },
    { kind: "kit", country: null, currency: "USD", budgetMinor: null, neededBy: null, clubId: "c" },
  ]);
  assert.equal(g.length, 2);
  assert.deepEqual(g[0], { kind: "transport", country: "Zambia", needs: 3, clubs: 2, budgets: { ZMW: 800000, USD: 10000 }, earliest: "2027-01-15" });
  assert.equal(g[1].country, "Anywhere");
});

test("bulk offers and the fee calculator", () => {
  assert.equal(bulkOfferProblem({ priceMinor: 1000, validDays: 14, note: "Return trip, two coaches", matching: 3 }), null);
  assert.match(bulkOfferProblem({ priceMinor: 1000, validDays: 1, note: "Return trip, two coaches", matching: 3 })!, /3 to 90/);
  assert.match(bulkOfferProblem({ priceMinor: 1000, validDays: 14, note: "Return trip, two coaches", matching: 0 })!, /No open needs/);
  assert.deepEqual(feeBreakdown(100000, 500), { amount: 100000, fee: 5000, net: 95000 });
  assert.deepEqual(feeBreakdown(100000, null), { amount: 100000, fee: 0, net: 100000 });
});
