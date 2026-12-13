import { test } from "node:test";
import assert from "node:assert/strict";
import { INDUSTRY_TO_CATEGORY, isBusinessCategory, renderTerms, termsHash, tierMet, tierProblem, unfilled, verificationProblem } from "../src/lib/commerce.ts";
import { INDUSTRIES } from "../src/lib/sponsor.ts";

test("every old brand industry maps to a business category", () => {
  for (const i of INDUSTRIES) assert.ok(isBusinessCategory(INDUSTRY_TO_CATEGORY[i]), i);
});

test("verification needs a category and a registration number", () => {
  assert.match(verificationProblem({ category: null, registrationNo: "123", status: "unverified" })!, /category/);
  assert.match(verificationProblem({ category: "medical", registrationNo: "", status: "unverified" })!, /licence/);
  assert.match(verificationProblem({ category: "hotel", registrationNo: "123", status: "unverified" })!, /category/);
  assert.equal(verificationProblem({ category: "sportswear", registrationNo: "PACRA-1", status: "rejected" }), null);
  assert.match(verificationProblem({ category: "sportswear", registrationNo: "PACRA-1", status: "pending" })!, /already/);
});

test("tiers: any, all, and no-contribution statuses", () => {
  const t = { minCashMinor: 500_000, minProductMinor: 1_000_000, minDiscountPct: 15, rule: "any" as const };
  assert.equal(tierMet(t, { cashMinor: 0, productMinor: 0, discountPct: 15 }), true);
  assert.equal(tierMet(t, { cashMinor: 499_999, productMinor: 0, discountPct: 10 }), false);
  assert.equal(tierMet({ ...t, rule: "all" }, { cashMinor: 500_000, productMinor: 1_000_000, discountPct: 14 }), false);
  assert.equal(tierMet({ ...t, rule: "all" }, { cashMinor: 500_000, productMinor: 1_000_000, discountPct: 15 }), true);
  assert.equal(tierMet({ minCashMinor: null, minProductMinor: null, minDiscountPct: null, rule: "all" }, { cashMinor: 0, productMinor: 0, discountPct: 0 }), true);
  assert.match(tierProblem({ name: "Gold", category: "sportswear", minCashMinor: null, minProductMinor: null, minDiscountPct: 95 })!, /discount/);
  assert.equal(tierProblem({ name: "Gold", category: "sportswear", minCashMinor: 0, minProductMinor: null, minDiscountPct: 10 }), null);
});

test("terms: placeholders and a stable hash", () => {
  const t = renderTerms("{{business}} supplies {{club}} until {{ends_on}}.", { business: "Acme", club: "Lusaka FC" });
  assert.equal(t, "Acme supplies Lusaka FC until {{ends_on}}.");
  assert.deepEqual(unfilled(t), ["ends_on"]);
  assert.equal(termsHash("a\r\nb"), termsHash("a\nb"));
  assert.equal(termsHash("x").length, 64);
});
