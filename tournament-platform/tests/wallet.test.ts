import { test } from "node:test";
import assert from "node:assert/strict";
import { formatGrands, grandsToMinor, limitProblem, pickLots, refundToWallet, walletDiscount, WALLET_EXCLUDED } from "../src/lib/wallet.ts";

test("a Grand is a fixed price: USD 1 = G10", () => {
  assert.equal(grandsToMinor(10, 10), 100);
  assert.equal(formatGrands(100, 10), "G10");
  assert.equal(formatGrands(195, 10), "G19.5");
  assert.equal(formatGrands(1999, 10), "G199.9");
  assert.equal(formatGrands(1000000, 10), "G100,000");
});

test("5% off, paid from GSN's commission, never from the creator's share", () => {
  assert.equal(walletDiscount({ grossMinor: 200, commissionBp: 1000, toGsn: false }), 10);
  assert.equal(walletDiscount({ grossMinor: 200, commissionBp: 200, toGsn: false }), 4); // capped at GSN's 2%
  assert.equal(walletDiscount({ grossMinor: 200, commissionBp: null, toGsn: false }), 0);
  assert.equal(walletDiscount({ grossMinor: 200, commissionBp: null, toGsn: true }), 10);
  assert.equal(walletDiscount({ grossMinor: 0, commissionBp: 1000, toGsn: false }), 0);
});

const t0 = new Date("2026-01-01"), t1 = new Date("2026-02-01"), t2 = new Date("2026-03-01");
const lot = (id: string, provider: string, remainingMinor: number, createdAt: Date, currency = "USD") => ({ id, provider, providerMode: "test", currency, remainingMinor, createdAt });

test("spending takes the oldest lots of one provider balance", () => {
  const p = pickLots([lot("b", "test", 100, t1), lot("a", "test", 50, t0), lot("c", "test", 500, t2)], "USD", 120)!;
  assert.equal(p.provider, "test");
  assert.deepEqual(p.take.map((x) => [x.lot.id, x.amount]), [["a", 50], ["b", 70]]);
});

test("a spend never mixes provider balances or currencies, and needs enough", () => {
  assert.equal(pickLots([lot("a", "lenco", 60, t0), lot("b", "test", 60, t1)], "USD", 100), null);
  const p = pickLots([lot("a", "lenco", 60, t0), lot("b", "test", 160, t1)], "USD", 100)!;
  assert.equal(p.provider, "test");
  assert.equal(pickLots([lot("a", "test", 500, t0, "ZMW")], "USD", 100), null);
  assert.equal(pickLots([lot("a", "test", 50, t0)], "USD", 0), null);
});

test("refunds go back in proportion to what the fan paid", () => {
  assert.equal(refundToWallet({ grossMinor: 200, paidMinor: 190, refundMinor: 200 }), 190);
  assert.equal(refundToWallet({ grossMinor: 200, paidMinor: 190, refundMinor: 100 }), 95);
});

test("monthly limit", () => {
  const show = (m: number) => `G${m / 10}`;
  assert.equal(limitProblem({ limitMinor: null, spentThisMonthMinor: 9e9, amountMinor: 1, show }), null);
  assert.equal(limitProblem({ limitMinor: 1000, spentThisMonthMinor: 900, amountMinor: 100, show }), null);
  assert.match(limitProblem({ limitMinor: 1000, spentThisMonthMinor: 950, amountMinor: 100, show })!, /G100.*G5 left/);
});

test("gifts and Grands themselves are never paid with Grands", () => {
  for (const p of ["donation", "access_fund", "wallet_topup"]) assert.ok(WALLET_EXCLUDED.has(p));
  assert.ok(!WALLET_EXCLUDED.has("media"));
});

import { bonusGrands } from "../src/lib/wallet.ts";
test("bonus Grands only on large bundles", () => {
  assert.equal(bonusGrands(100), 0);
  assert.equal(bonusGrands(250), 0);
  assert.equal(bonusGrands(500), 25);
  assert.equal(bonusGrands(999), 49);
  assert.equal(bonusGrands(1000), 100);
  assert.equal(bonusGrands(5000), 500);
});
