import { test } from "node:test";
import assert from "node:assert/strict";
import { creatorShare, DEFAULT_MEDIA_BP, keepPercent, supportProblem, totalsBy, YOUTUBE_AD_SHARE_BP } from "../src/lib/media-earnings.ts";
import { paymentLines, splitPayment } from "../src/lib/payments/rules.ts";

test("creators keep 90% by default, well above YouTube's 55% ad share", () => {
  assert.equal(keepPercent(DEFAULT_MEDIA_BP), 90);
  assert.ok(10000 - DEFAULT_MEDIA_BP > YOUTUBE_AD_SHARE_BP);
  assert.deepEqual(creatorShare(5000, DEFAULT_MEDIA_BP), { gsnMinor: 500, creatorMinor: 4500 });
});

test("the payment split takes the provider fee from the creator's side only once, and the ledger balances", () => {
  const s = splitPayment({ grossMinor: 5000, providerFeeMinor: 150, beneficiary: "club", commissionBp: DEFAULT_MEDIA_BP });
  assert.deepEqual([s.commissionMinor, s.beneficiaryMinor], [500, 4350]);
  const lines = paymentLines({ grossMinor: 5000, providerFeeMinor: 150, beneficiary: "club", commissionMinor: 500 });
  assert.equal(lines.reduce((a, l) => a + l.amountMinor, 0), 0);
});

test("support limits", () => {
  assert.equal(supportProblem(500), null);
  assert.match(supportProblem(499)!, /smallest/);
  assert.match(supportProblem(500_001)!, /largest/);
  assert.match(supportProblem(0)!, /Enter/);
});

test("totals per video", () => {
  const t = totalsBy([
    { key: "v1", grossMinor: 1000, providerFeeMinor: 30, commissionMinor: 100, beneficiaryMinor: 870 },
    { key: "v1", grossMinor: 2000, providerFeeMinor: 60, commissionMinor: 200, beneficiaryMinor: 1740 },
    { key: "v2", grossMinor: 500, providerFeeMinor: 0, commissionMinor: 50, beneficiaryMinor: 450 },
  ]);
  assert.deepEqual(t.get("v1"), { gifts: 2, grossMinor: 3000, providerFeeMinor: 90, commissionMinor: 300, beneficiaryMinor: 2610 });
  assert.equal(t.get("v2")!.gifts, 1);
});

import { canWatch, ppvPriceProblem } from "../src/lib/media-earnings.ts";
test("pay-per-view: who can watch, and price limits", () => {
  const none = { ownsClub: false, admin: false, purchased: false };
  assert.equal(canWatch({ priceMinor: null }, none), true);
  assert.equal(canWatch({ priceMinor: 1000 }, none), false);
  assert.equal(canWatch({ priceMinor: 1000 }, { ...none, purchased: true }), true);
  assert.equal(canWatch({ priceMinor: 1000 }, { ...none, ownsClub: true }), true);
  assert.equal(canWatch({ priceMinor: 1000 }, { ...none, admin: true }), true);
  assert.equal(ppvPriceProblem(null), null);
  assert.equal(ppvPriceProblem(200), null);
  assert.match(ppvPriceProblem(199)!, /lowest/);
  assert.match(ppvPriceProblem(50_001)!, /highest/);
});

import { passProblem, passWindow } from "../src/lib/media-earnings.ts";
test("season pass: watch, limits, renewal window", () => {
  assert.equal(canWatch({ priceMinor: 1000 }, { ownsClub: false, admin: false, purchased: false, pass: true }), true);
  assert.equal(passProblem(null, 0), null);
  assert.equal(passProblem(5000, 90), null);
  assert.match(passProblem(5000, 45)!, /how long/);
  assert.match(passProblem(100, 90)!, /lowest/);
  const now = new Date("2026-01-01T00:00:00Z");
  assert.equal(passWindow(now, 30, null).end.toISOString(), "2026-01-31T00:00:00.000Z");
  const later = new Date("2026-01-10T00:00:00Z");
  assert.equal(passWindow(now, 30, later).start.toISOString(), later.toISOString());
  assert.equal(passWindow(now, 30, new Date("2025-12-01")).start.toISOString(), now.toISOString());
});
