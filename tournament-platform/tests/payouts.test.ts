import { test } from "node:test";
import assert from "node:assert/strict";
import { accountProblem, autoDue, balances, maskNumber, needsApproval, owedFrom, payableAt, payoutReference } from "../src/lib/payouts.ts";

test("hold period, test override only in test mode", () => {
  const t = new Date("2026-01-01T00:00:00Z");
  assert.equal(payableAt(t).toISOString(), "2026-01-15T00:00:00.000Z");
  assert.equal(payableAt(t, { PAYOUT_HOLD_SECONDS: "5" }).toISOString(), "2026-01-15T00:00:00.000Z");
  assert.equal(payableAt(t, { PAYMENTS_TEST_MODE: "1", PAYOUT_HOLD_SECONDS: "5" }).toISOString(), "2026-01-01T00:00:05.000Z");
});

test("owed shrinks with refunds and never goes negative", () => {
  assert.equal(owedFrom({ amountMinor: 10000, beneficiaryMinor: 9200, refundedMinor: 0 }), 9200);
  assert.equal(owedFrom({ amountMinor: 10000, beneficiaryMinor: 9200, refundedMinor: 2500 }), 6900);
  assert.equal(owedFrom({ amountMinor: 10000, beneficiaryMinor: 9200, refundedMinor: 10000 }), 0);
  assert.equal(owedFrom({ amountMinor: 10000, beneficiaryMinor: null, refundedMinor: 0 }), 0);
});

test("balances split by provider, mode and currency; held money is not available", () => {
  const now = new Date("2026-02-01T00:00:00Z"), past = new Date("2026-01-01"), future = new Date("2026-03-01");
  const b = balances([
    { id: "a", provider: "flutterwave", providerMode: "live", currency: "ZMW", owed: 1000, payableAt: past },
    { id: "b", provider: "flutterwave", providerMode: "live", currency: "ZMW", owed: 500, payableAt: future },
    { id: "c", provider: "flutterwave", providerMode: "live", currency: "USD", owed: 300, payableAt: past },
    { id: "d", provider: "test", providerMode: "test", currency: "ZMW", owed: 0, payableAt: past },
  ], now);
  const zmw = b.find((x) => x.currency === "ZMW")!;
  assert.deepEqual([zmw.available, zmw.held, zmw.ids], [1000, 500, ["a"]]);
  assert.equal(b.length, 2);
});

test("accounts, approval and references", () => {
  assert.equal(accountProblem({ method: "mobile_money", network: "mtn", accountNumber: "260971234567", accountName: "Lusaka Stars FC" }), null);
  assert.ok(accountProblem({ method: "mobile_money", network: "mtn", accountNumber: "12", accountName: "Lusaka Stars FC" }));
  assert.ok(accountProblem({ method: "bank", accountNumber: "1234567", accountName: "Lusaka Stars FC" }));
  assert.equal(maskNumber("260971234567"), "••••••4567");
  assert.ok(needsApproval({ amount: 100, accountPaidBefore: false, largestEarlier: 0, providerConfirmed: true }));
  assert.ok(needsApproval({ amount: 1000, accountPaidBefore: true, largestEarlier: 300, providerConfirmed: true }));
  assert.equal(needsApproval({ amount: 800, accountPaidBefore: true, largestEarlier: 300, providerConfirmed: true }), null);
  assert.ok(needsApproval({ amount: 1, accountPaidBefore: true, largestEarlier: 300, providerConfirmed: false }));
  assert.ok(autoDue(500, 500)); assert.ok(!autoDue(499, 500)); assert.ok(!autoDue(0, 0));
  assert.equal(payoutReference("0a1b2c3d-4e5f-6789-abcd-ef0123456789"), "GSN-PO-0A1B2C3D4E5F6789");
});
