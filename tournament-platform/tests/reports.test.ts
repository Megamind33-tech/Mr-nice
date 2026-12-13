import { test } from "node:test";
import assert from "node:assert/strict";
import { disputeNoteProblem, minorToPlain, parseRange, summarize, toCsv, totalsByCurrency } from "../src/lib/reports.ts";

test("summarize splits GSN's share from others' and keeps currencies apart", () => {
  const l = summarize([
    { purpose: "ticket", currency: "USD", amountMinor: 1000, providerFeeMinor: 30, commissionMinor: 50, beneficiaryType: "club", beneficiaryMinor: 920, refundedMinor: 0 },
    { purpose: "ticket", currency: "USD", amountMinor: 2000, providerFeeMinor: null, commissionMinor: 100, beneficiaryType: "club", beneficiaryMinor: null, refundedMinor: 500 },
    { purpose: "subscription", currency: "USD", amountMinor: 900, providerFeeMinor: 20, commissionMinor: 0, beneficiaryType: "gsn", beneficiaryMinor: null, refundedMinor: 0 },
    { purpose: "ticket", currency: "ZMW", amountMinor: 5000, providerFeeMinor: 0, commissionMinor: 250, beneficiaryType: "club", beneficiaryMinor: 4750, refundedMinor: 0 },
  ]);
  const t = l.find((x) => x.key === "USD|ticket")!;
  assert.deepEqual([t.count, t.gross, t.refunded, t.providerFee, t.gsn, t.toOthers], [2, 3000, 500, 30, 50 + 75, 920 + 1425]);
  assert.equal(l.find((x) => x.key === "USD|subscription")!.gsn, 880);
  assert.equal(summarize([{ purpose: "marketplace", currency: "USD", amountMinor: 40000, providerFeeMinor: 0, commissionMinor: 3000, beneficiaryType: "seller", beneficiaryMinor: 37000, refundedMinor: 40000 }])[0].gsn, 0);
  const tot = totalsByCurrency(l);
  assert.equal(tot.length, 2);
  assert.equal(tot.find((x) => x.currency === "USD")!.gross, 3900);
});

test("range, csv and notes", () => {
  const r = parseRange("2026-02-10", "2026-02-01");
  assert.equal(r.from, "2026-02-01"); assert.equal(r.endExclusive.toISOString(), "2026-02-11T00:00:00.000Z");
  assert.equal(parseRange("x", undefined, new Date("2026-03-31T10:00:00Z")).from, "2026-03-02");
  assert.equal(toCsv([["a,b", "=SUM(A1)", 3, null]]), "\"a,b\",'=SUM(A1),3,\r\n");
  assert.equal(minorToPlain(123456), "1234.56"); assert.equal(minorToPlain(-5), "-0.05"); assert.equal(minorToPlain(700, 0), "700");
  assert.ok(disputeNoteProblem("short")); assert.equal(disputeNoteProblem("Goods arrived damaged; refund."), null);
});
