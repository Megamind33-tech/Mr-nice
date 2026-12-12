import { test } from "node:test";
import assert from "node:assert/strict";
import { addInterval, ageOnDate, discountFor, entitled, fanTier, planClash, formatMoney, ledgerLines, nextPeriod, parseMajor, pricesFor, savingVsMonthly, voucherProblem } from "../src/lib/billing/rules.ts";

const P = (id: string, interval: string, currency: string, country: string | null, amountMinor: number, active = true) => ({ id, interval, currency, country, amountMinor, active });
const prices = [P("zm-m", "month", "ZMW", "ZM", 4500), P("zm-y", "year", "ZMW", "ZM", 42000), P("us-m", "month", "USD", null, 300), P("us-q", "quarter", "USD", null, 800), P("old", "year", "USD", null, 1, false)];

test("buyers see their country's prices, else the defaults, inactive hidden, month first", () => {
  assert.deepEqual(pricesFor(prices, "ZM").map((p) => p.id), ["zm-m", "zm-y"]);
  assert.deepEqual(pricesFor(prices, "KE").map((p) => p.id), ["us-m", "us-q"]);
  assert.deepEqual(pricesFor(prices, null).map((p) => p.id), ["us-m", "us-q"]);
  assert.equal(savingVsMonthly(prices, prices[1]), 22);
  assert.equal(savingVsMonthly(prices, prices[0]), 0);
});

test("money is integer minor units, parsed strictly", () => {
  assert.equal(parseMajor("45", "ZMW"), 4500);
  assert.equal(parseMajor("45.5", "ZMW"), 4550);
  assert.equal(parseMajor("0.07", "USD"), 7);
  for (const bad of ["-1", "0", "1.234", "abc", "", "1e3"]) assert.equal(parseMajor(bad, "USD"), null, bad);
  assert.equal(parseMajor("1500", "UGX"), 1500);
  assert.equal(parseMajor("1.5", "UGX"), null);
  assert.equal(formatMoney(4500, "ZMW").replace(/\s/g, " "), "ZMW 45.00");
  assert.equal(formatMoney(300, "USD"), "$3.00");
});

test("vouchers: validity and discount never exceeds the price", () => {
  const v = { percentOff: 50, amountOffMinor: null, currency: null, planId: null, maxUses: 2, used: 0, expiresAt: null, active: true };
  assert.equal(voucherProblem(v, "plan", "USD"), null);
  assert.match(voucherProblem({ ...v, used: 2 }, "plan", "USD")!, /used up/);
  assert.match(voucherProblem({ ...v, expiresAt: new Date(Date.now() - 1000) }, "plan", "USD")!, /expired/);
  assert.match(voucherProblem({ ...v, planId: "other" }, "plan", "USD")!, /different plan/);
  assert.match(voucherProblem({ ...v, percentOff: null, amountOffMinor: 100, currency: "ZMW" }, "plan", "USD")!, /ZMW/);
  assert.match(voucherProblem(undefined, "plan", "USD")!, /not valid/);
  assert.equal(discountFor(v, 4500), 2250);
  assert.equal(discountFor({ percentOff: null, amountOffMinor: 9999 }, 300), 300);
  assert.equal(discountFor({ percentOff: 33, amountOffMinor: null }, 100), 33);
});

test("billing periods clamp to the end of the month", () => {
  assert.equal(addInterval(new Date("2026-01-31T10:00:00Z"), "month").toISOString(), "2026-02-28T10:00:00.000Z");
  assert.equal(addInterval(new Date("2028-01-31T10:00:00Z"), "month").toISOString(), "2028-02-29T10:00:00.000Z");
  assert.equal(addInterval(new Date("2026-11-30T00:00:00Z"), "quarter").toISOString(), "2027-02-28T00:00:00.000Z");
  assert.equal(addInterval(new Date("2026-03-15T00:00:00Z"), "year").toISOString(), "2027-03-15T00:00:00.000Z");
});

test("entitlement only inside a paid period; early renewal keeps paid days", () => {
  const now = new Date("2026-06-10T00:00:00Z");
  const end = new Date("2026-06-20T00:00:00Z");
  assert.equal(entitled({ status: "active", currentPeriodEnd: end }, now), true);
  assert.equal(entitled({ status: "canceled", currentPeriodEnd: end }, now), true);
  assert.equal(entitled({ status: "active", currentPeriodEnd: new Date("2026-06-09T00:00:00Z") }, now), false);
  for (const s of ["pending", "failed", "expired"]) assert.equal(entitled({ status: s, currentPeriodEnd: end }, now), false, s);
  assert.equal(entitled({ status: "active", currentPeriodEnd: null }, now), false);
  const renew = nextPeriod({ status: "active", currentPeriodStart: new Date("2026-05-20T00:00:00Z"), currentPeriodEnd: end }, "month", now);
  assert.equal(renew.end.toISOString(), "2026-07-20T00:00:00.000Z");
  const fresh = nextPeriod({ status: "expired", currentPeriodStart: null, currentPeriodEnd: null }, "month", now, 7);
  assert.equal(fresh.end.toISOString(), "2026-07-17T00:00:00.000Z");
});

test("ledger lines balance", () => {
  for (const k of ["payment", "refund"] as const) assert.equal(ledgerLines(k, 4500).reduce((s, l) => s + l.amountMinor, 0), 0);
});

test("age for the under-18 payment rule", () => {
  assert.equal(ageOnDate("2008-12-13", new Date("2026-12-12T00:00:00Z")), 17);
  assert.equal(ageOnDate("2008-12-12", new Date("2026-12-12T00:00:00Z")), 18);
});

test("fan tier: the highest badge wins, none without a badge", () => {
  assert.equal(fanTier(["fan.badge_plus", "fan.badge_vip"]), "VIP");
  assert.equal(fanTier(["fan.badge_premium"]), "Premium");
  assert.equal(fanTier(["player.analytics"]), null);
});

test("plan clash: one live plan per audience, renewing the same plan is fine", () => {
  const now = new Date("2026-06-01");
  const live = [{ planId: "std", audience: "player", end: new Date("2026-06-20") }, { planId: "plus", audience: "fan", end: new Date("2026-05-01") }];
  assert.equal(planClash(live, { id: "pro", audience: "player" }, now)?.planId, "std");
  assert.equal(planClash(live, { id: "std", audience: "player" }, now), null);
  assert.equal(planClash(live, { id: "vip", audience: "fan" }, now), null, "an ended plan does not block");
  assert.equal(planClash(live, { id: "club", audience: "club" }, now), null);
});
