import { test } from "node:test";
import assert from "node:assert/strict";
import { fundBalance, giftProblem, giftRefundLines, grantCost, grantLines, grantProblem, requestSchema } from "../src/lib/access-fund.ts";
import { paymentLines, splitPayment } from "../src/lib/payments/rules.ts";

test("a gift goes into the fund whole, less the provider fee, with no commission", () => {
  const s = splitPayment({ grossMinor: 10000, providerFeeMinor: 300, beneficiary: "fund", commissionBp: null });
  assert.deepEqual([s.commissionMinor, s.beneficiaryMinor], [0, 9700]);
  const lines = paymentLines({ grossMinor: 10000, providerFeeMinor: 300, beneficiary: "fund", commissionMinor: 0 });
  assert.equal(lines.reduce((a, l) => a + l.amountMinor, 0), 0);
  assert.equal(fundBalance(lines), 9700);
});

test("grants and gift refunds draw the balance down and stay balanced", () => {
  const gift = paymentLines({ grossMinor: 20000, providerFeeMinor: 0, beneficiary: "fund", commissionMinor: 0 });
  const all = [...gift, ...grantLines(6000), ...giftRefundLines(4000)];
  assert.equal(fundBalance(all), 10000);
  for (const l of [grantLines(6000), giftRefundLines(4000)]) assert.equal(l.reduce((a, x) => a + x.amountMinor, 0), 0);
});

test("grant cost and limits", () => {
  assert.equal(grantCost(6000, 3), 18000);
  assert.throws(() => grantCost(6000, 7));
  assert.throws(() => grantCost(60.5, 1));
  assert.equal(grantProblem(18000, 18000), null);
  assert.match(grantProblem(18001, 18000)!, /not hold enough/);
});

test("gift amounts", () => {
  assert.equal(giftProblem(1000), null);
  assert.match(giftProblem(999)!, /K10/);
  assert.match(giftProblem(10_000_001)!, /contact/);
});

test("a request needs a real reason and sensible months", () => {
  assert.equal(requestSchema.safeParse({ plan: "player_pro", months: "3", reason: "I train every day but cannot pay." }).success, true);
  assert.equal(requestSchema.safeParse({ plan: "player_pro", months: "9", reason: "I train every day but cannot pay." }).success, false);
  assert.equal(requestSchema.safeParse({ plan: "player_pro", months: "1", reason: "short" }).success, false);
});
