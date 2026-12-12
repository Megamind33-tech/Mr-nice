import { test } from "node:test";
import assert from "node:assert/strict";
import { categoriesFor, discountedMinor, moveQuote, needSchema, NEED_KINDS, parseDiscount, quoteSchema } from "../src/lib/supply.ts";
import { listingSchema, SERVICE_CATEGORIES, GEAR_CATEGORIES } from "../src/lib/talent.ts";

test("every need kind maps only to marketplace categories that exist", () => {
  for (const [k, v] of Object.entries(NEED_KINDS)) {
    for (const c of v.service) assert.ok(c in SERVICE_CATEGORIES, `${k} → service ${c}`);
    for (const c of v.gear) assert.ok(c in GEAR_CATEGORIES, `${k} → gear ${c}`);
    assert.ok(v.service.length + v.gear.length > 0, k);
  }
  assert.deepEqual(categoriesFor("transport"), { service: ["travel"], gear: [] });
  assert.deepEqual(categoriesFor("nope"), { service: [], gear: [] });
});

test("quote moves: who may act and from which state", () => {
  assert.deepEqual(moveQuote({ status: "sent", validUntil: null }, "quote", "supplier"), { to: "quoted" });
  assert.ok("error" in moveQuote({ status: "sent", validUntil: null }, "quote", "club"));
  assert.ok("error" in moveQuote({ status: "sent", validUntil: null }, "accept", "club"));
  assert.ok("error" in moveQuote({ status: "quoted", validUntil: null }, "decline", "supplier"));
  assert.deepEqual(moveQuote({ status: "quoted", validUntil: "2026-12-31" }, "accept", "club", "2026-12-12"), { to: "accepted" });
  assert.match((moveQuote({ status: "quoted", validUntil: "2026-12-01" }, "accept", "club", "2026-12-12") as { error: string }).error, /expired/);
  assert.deepEqual(moveQuote({ status: "sent", validUntil: null }, "withdraw", "club"), { to: "withdrawn" });
  assert.ok("error" in moveQuote({ status: "accepted", validUntil: null }, "withdraw", "club"));
  assert.ok("error" in moveQuote({ status: "accepted", validUntil: null }, "quote", "supplier"));
});

test("club discount: integer minor units, 1-50 percent", () => {
  assert.equal(discountedMinor(10000, 10), 9000);
  assert.equal(discountedMinor(999, 15), 849); // 149.85 off rounds to 150
  assert.equal(discountedMinor(5000, null), 5000);
  assert.equal(parseDiscount(""), null);
  assert.equal(parseDiscount("50"), 50);
  assert.equal(parseDiscount("0"), undefined);
  assert.equal(parseDiscount("51"), undefined);
  assert.equal(parseDiscount("7.5"), undefined);
  const base = { kind: "service", title: "Team bus hire", description: "Coaches for up to 60 players and staff.", category: "travel", price: "300", currency: "ZMW", priceUnit: "day", condition: "", size: "", city: "", country: "", contactEmail: "a@b.co", adult: "on" };
  assert.ok(listingSchema.safeParse({ ...base, clubDiscount: "10" }).success);
  assert.ok(listingSchema.safeParse(base).success);
  assert.ok(!listingSchema.safeParse({ ...base, clubDiscount: "60" }).success);
  assert.ok(listingSchema.safeParse({ ...base, category: "accommodation" }).success);
});

test("need and quote forms", () => {
  const n = { kind: "kit", title: "Away kit", detail: "22 shirts, shorts and socks, sizes S to XL.", budget: "", currency: "ZMW", neededBy: "", city: "", country: "" };
  assert.ok(needSchema.safeParse(n).success);
  assert.ok(!needSchema.safeParse({ ...n, kind: "sponsorship" }).success);
  assert.ok(!needSchema.safeParse({ ...n, detail: "kit" }).success);
  assert.ok(!needSchema.safeParse({ ...n, neededBy: "soon" }).success);
  const q = { price: "1200", currency: "ZMW", validDays: "14", note: "22 kits printed, delivered to the ground." };
  assert.ok(quoteSchema.safeParse(q).success);
  assert.ok(!quoteSchema.safeParse({ ...q, validDays: "120" }).success);
  assert.ok(!quoteSchema.safeParse({ ...q, note: "ok" }).success);
});
