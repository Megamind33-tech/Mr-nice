import { test } from "node:test";
import assert from "node:assert/strict";
import { COUNTRIES, fmtDate, inYearlyWindow, nationalDayNear, pickPromo, promoProblem, resolveRegion, type Promo } from "../src/lib/locale.ts";

test("country data is well formed and global", () => {
  const codes = new Set(COUNTRIES.map((c) => c.code));
  assert.equal(codes.size, COUNTRIES.length);
  for (const c of COUNTRIES) { assert.match(c.code, /^[A-Z]{2}$/); assert.match(c.currency, /^[A-Z]{3}$/); if (c.day) assert.match(c.day.md, /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/); new Intl.NumberFormat(c.locale, { style: "currency", currency: c.currency }); }
  assert.ok(new Set(COUNTRIES.map((c) => c.region)).size >= 6);
});

test("region: choice, then network, then browser, else international (never a single country)", () => {
  assert.equal(resolveRegion({ chosen: "br", geo: "KE" }).country, "BR");
  assert.deepEqual(resolveRegion({ geo: "KE" }), { country: "KE", locale: "en-KE", currency: "KES", name: "Kenya", source: "network" });
  assert.equal(resolveRegion({ geo: "XX", acceptLanguage: "pt-BR,pt;q=0.9" }).currency, "BRL");
  const none = resolveRegion({});
  assert.equal(none.country, ""); assert.equal(none.currency, "USD");
  const unknown = resolveRegion({ geo: "IS" });
  assert.equal(unknown.country, "IS"); assert.equal(unknown.currency, "USD");
});

test("dates follow the visitor's locale", () => {
  assert.equal(fmtDate("2026-07-04", "en-US"), "Jul 4, 2026");
  assert.equal(fmtDate("2026-07-04", "en-GB"), "4 Jul 2026");
});

test("yearly windows wrap the new year; national days per nation", () => {
  assert.equal(inYearlyWindow(new Date("2026-12-31T10:00:00Z"), "12-27", "01-02"), true);
  assert.equal(inYearlyWindow(new Date("2027-01-02T10:00:00Z"), "12-27", "01-02"), true);
  assert.equal(inYearlyWindow(new Date("2027-01-03T10:00:00Z"), "12-27", "01-02"), false);
  assert.equal(nationalDayNear(new Date("2026-10-24T08:00:00Z"), "ZM")?.name, "Independence Day");
  assert.equal(nationalDayNear(new Date("2026-10-24T08:00:00Z"), "KE"), null);
  assert.equal(nationalDayNear(new Date("2026-07-04T08:00:00Z"), "US")?.country.name, "United States");
  assert.equal(nationalDayNear(new Date("2026-07-04T08:00:00Z"), "GB"), null);
});

const base: Promo = { id: "x", theme: "christmas", headline: "Merry Christmas, {{country}}", body: null, ctaLabel: null, ctaHref: null, countries: [], excludeCountries: [], yearly: true, startsOn: "2026-12-01", endsOn: "2026-12-26", priority: 1, active: true };
test("promotions: targeting, exclusion, priority and national days", () => {
  const dec = new Date("2026-12-13T12:00:00Z");
  assert.equal(pickPromo([base], dec, "NG")?.headline, "Merry Christmas, Nigeria");
  assert.equal(pickPromo([{ ...base, excludeCountries: ["SA"] }], dec, "SA"), null);
  assert.equal(pickPromo([{ ...base, countries: ["GB"] }], dec, "NG"), null);
  assert.equal(pickPromo([base], new Date("2027-12-10T00:00:00Z"), "NG")?.id, "x"); // yearly
  assert.equal(pickPromo([{ ...base, yearly: false }], new Date("2027-12-10T00:00:00Z"), "NG"), null);
  const nd: Promo = { ...base, id: "nd", theme: "national_day", headline: "Happy {{national_day}}, {{country}}", priority: 5 };
  assert.equal(pickPromo([base, nd], new Date("2026-12-12T09:00:00Z"), "KE")?.headline, "Happy Jamhuri Day, Kenya");
  assert.equal(pickPromo([base, nd], new Date("2026-12-12T09:00:00Z"), "ZM")?.id, "x");
  assert.match(promoProblem({ ...base, ctaHref: "https://evil.example" })!, /page on GSN/);
  assert.match(promoProblem({ ...base, countries: ["Kenya"] })!, /two-letter/);
  assert.equal(promoProblem(base), null);
});
