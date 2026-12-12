import { test } from "node:test";
import assert from "node:assert/strict";
import { isReference, makeReference, nextCheckDue, paymentLines, PURPOSE_FEE, PURPOSES, splitPayment } from "../src/lib/payments/rules.ts";

const sum = (l: { amountMinor: number }[]) => l.reduce((a, x) => a + x.amountMinor, 0);

test("references are unique, readable and well-formed", () => {
  const seen = new Set(Array.from({ length: 2000 }, () => makeReference()));
  assert.equal(seen.size, 2000);
  for (const r of seen) assert.ok(isReference(r), r);
  assert.ok(!/[01OIL]/.test([...seen].join("").replace(/GSN-/g, "")));
});

test("GSN's own sale: provider fee comes off GSN revenue, no commission", () => {
  assert.deepEqual(splitPayment({ grossMinor: 25000, providerFeeMinor: 350, beneficiary: "gsn", commissionBp: 1000 }),
    { commissionMinor: 0, beneficiaryMinor: 0, gsnRevenueMinor: 24650, netSettlementMinor: 24650 });
});

test("payment for a club: commission on gross, provider fee off the club's share", () => {
  const s = splitPayment({ grossMinor: 10000, providerFeeMinor: 140, beneficiary: "club", commissionBp: 500 });
  assert.deepEqual(s, { commissionMinor: 500, beneficiaryMinor: 9360, gsnRevenueMinor: 500, netSettlementMinor: 9860 });
  assert.equal(s.commissionMinor + s.beneficiaryMinor + 140, 10000);
});

test("commission never exceeds what is left after the provider fee", () => {
  const s = splitPayment({ grossMinor: 100, providerFeeMinor: 95, beneficiary: "seller", commissionBp: 3000 });
  assert.equal(s.commissionMinor, 5); assert.equal(s.beneficiaryMinor, 0);
});

test("split refuses floats, negatives and fees above the payment", () => {
  assert.throws(() => splitPayment({ grossMinor: 10.5, providerFeeMinor: 0, beneficiary: "gsn", commissionBp: null }));
  assert.throws(() => splitPayment({ grossMinor: 100, providerFeeMinor: -1, beneficiary: "gsn", commissionBp: null }));
  assert.throws(() => splitPayment({ grossMinor: 100, providerFeeMinor: 101, beneficiary: "gsn", commissionBp: null }));
});

test("ledger lines always balance", () => {
  for (const beneficiary of ["gsn", "club", "player", "seller"] as const)
    for (const [g, f, c] of [[25000, 0, 0], [25000, 350, 0], [10000, 140, 500], [999, 999, 0], [1, 0, 0]])
      assert.equal(sum(paymentLines({ grossMinor: g, providerFeeMinor: f, beneficiary, commissionMinor: beneficiary === "gsn" ? 0 : c })), 0, `${beneficiary} ${g} ${f} ${c}`);
  const club = paymentLines({ grossMinor: 10000, providerFeeMinor: 140, beneficiary: "club", commissionMinor: 500 });
  assert.deepEqual(Object.fromEntries(club.map((l) => [l.account, l.amountMinor])),
    { provider_clearing: 9860, provider_fees: 140, provider_fees_recharged: -140, beneficiary_payable: -9360, gsn_commission: -500 });
});

test("every purpose is mapped; donations and GSN's own services carry no commission", () => {
  for (const p of Object.keys(PURPOSES)) assert.ok(p in PURPOSE_FEE, p);
  assert.equal(PURPOSE_FEE.donation, null); assert.equal(PURPOSE_FEE.subscription, null); assert.equal(PURPOSE_FEE.sponsorship, "sponsorship");
});

test("unconfirmed payments are re-checked with back-off", () => {
  const t0 = new Date("2026-01-01T10:00:00Z");
  assert.equal(nextCheckDue(t0, 0, null, new Date("2026-01-01T10:00:30Z")), false);
  assert.equal(nextCheckDue(t0, 0, null, new Date("2026-01-01T10:01:00Z")), true);
  const last = new Date("2026-01-01T11:00:00Z");
  assert.equal(nextCheckDue(t0, 9, last, new Date("2026-01-01T11:30:00Z")), false);
  assert.equal(nextCheckDue(t0, 9, last, new Date("2026-01-01T12:00:00Z")), true);
});
