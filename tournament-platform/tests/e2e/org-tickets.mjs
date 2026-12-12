/** Tickets for association and tournament events: an association sells, a fan pays online, QR tickets, the association gate admits once, a club gate refuses. Run with run-otix.sh. */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require(process.env.PLAYWRIGHT_PATH ?? "/opt/node-tools/node_modules/playwright"); }

const B = process.env.BASE_URL ?? "http://localhost:3311";
const tag = Date.now().toString(36);
const browser = await pw.chromium.launch();
let failures = 0, at = "";
const check = (name, ok, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? `  (${extra})` : ""}`); if (!ok) failures++; };
const step = async (name, fn) => { at = ""; try { await fn(); } catch (e) { check(name, false, `${at ? `at ${at}: ` : ""}${String(e.message).split("\n")[0]}`); } };
const settle = (p) => p.waitForLoadState("networkidle");
const formWith = (p, sel) => p.locator("form").filter({ has: p.locator(sel) }).first();
const phone = async () => (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
const body = async (p) => (await p.locator("body").innerText()).replace(/\s+/g, " ");
async function signup(p, email, next) {
  await p.goto(`${B}/signup?next=${encodeURIComponent(next)}`);
  const f = formWith(p, "[name=password]"); await f.locator("[name=email]").fill(email); await f.locator("[name=password]").fill("password123"); await f.locator("button[type=submit]").click();
  try { await p.waitForURL((u) => new URL(u).pathname === next, { timeout: 40000 }); } catch (e) { console.log("SIGNUP at", p.url()); throw e; }
}
const gate = async (p, code) => {
  await p.locator("#gate-code").fill(code); await p.getByRole("button", { name: "Check", exact: true }).click();
  await p.locator("[role=status]").filter({ hasText: /Let in|Stop/ }).waitFor({ timeout: 10000 }); await p.waitForTimeout(300);
  return p.locator("[role=status]").innerText();
};

const org = await phone();
let orgBase = "", eventUrl = "", codes = [];
await step("an association puts a 3-seat final on sale", async () => {
  await org.goto(`${B}/organisers/register`); const f = formWith(org, "[name=shortName]");
  await f.locator("[name=name]").fill(`Tix Assoc ${tag}`); await f.locator("[name=email]").fill(`tixassoc-${tag}@example.test`); await f.locator("[name=password]").fill("password123");
  await f.locator("button[type=submit]").click(); await org.waitForURL(/\/org\/[^/]+$/, { timeout: 30000 }); orgBase = org.url();
  await org.goto(`${orgBase}/tickets`); await settle(org);
  const e = formWith(org, "[name=capacity]");
  await e.locator("[name=title]").fill(`Final ${tag}`); await e.locator("[name=venue]").fill("Heroes Stadium");
  await e.locator("[name=startsAt]").fill(new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 16)); await e.locator("[name=price]").fill("50"); await e.locator("[name=capacity]").fill("3");
  await e.evaluate((form) => form.requestSubmit()); await org.getByRole("link", { name: `Final ${tag}` }).waitFor({ timeout: 15000 });
  eventUrl = await org.getByRole("link", { name: `Final ${tag}` }).getAttribute("href");
  const assoc = await phone(); await assoc.goto(`${B}/associations/${orgBase.split("/").pop()}`); await settle(assoc);
  check("the event is on sale and listed on the association's public page", (await body(org)).includes("0 of 3 sold") && (await body(assoc)).includes(`Final ${tag}`));
  await assoc.context().close();
});

const fan = await phone();
await step("a fan pays online for 2; tickets appear only after the provider confirms", async () => {
  await signup(fan, `tixfan-${tag}@example.test`, "/me");
  await fan.goto(`${B}${eventUrl}`); await settle(fan);
  const f = formWith(fan, "[name=qty]"); await f.locator("[name=qty]").selectOption("2"); await f.locator('[name=provider][value="test"]').check(); await f.getByRole("button", { name: "Pay" }).click();
  await fan.waitForURL(/\/pay\/test\//, { timeout: 15000 });
  const peek = await phone(); await signup(peek, `peek-${tag}@example.test`, "/me"); // the held seats already count for others
  await peek.goto(`${B}${eventUrl}`); await settle(peek); const held = (await body(peek)).includes("1 left");
  await fan.getByRole("button", { name: "Approve with mobile money" }).click(); await fan.waitForURL(/\/billing\/return\//, { timeout: 15000 });
  await fan.goto(`${B}/me/tickets`); await settle(fan);
  codes = (await body(fan)).match(/TKT-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}/g) ?? [];
  const qrs = await fan.locator("[role=img][aria-label^='QR code']").count();
  at = "over capacity"; await peek.goto(`${B}${eventUrl}`); await settle(peek);
  const opts = await formWith(peek, "[name=qty]").locator("[name=qty] option").count();
  check("2 QR tickets after payment; seats are held during payment; only 1 can still be bought", qrs === 2 && new Set(codes).size === 2 && held && opts === 1, `qr ${qrs}, held ${held}, options ${opts}`);
  await peek.context().close();
});

await step("the association's gate admits each ticket once; the sale shows on its page", async () => {
  await org.goto(`${B}/gate`); await settle(org);
  const first = await gate(org, codes[0]); const again = await gate(org, codes[0]);
  await org.goto(`${orgBase}/tickets`); await settle(org); const t = await body(org);
  check("Let in, then Already used; the tickets page shows 2 of 3 sold and 1 let in", /Let in/.test(first) && /Already used/.test(again) && t.includes("2 of 3 sold") && t.includes("1 let in"), `${first} | ${again}`);
});

await step("a club's gate refuses the association's ticket", async () => {
  const club = await phone(); await club.goto(`${B}/register`);
  await club.fill("[name=clubName]", `Other FC ${tag}`); await club.fill("[name=email]", `otherfc-${tag}@example.test`); await club.fill("[name=password]", "password123");
  await formWith(club, "[name=clubName]").locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard/, { timeout: 20000 });
  await club.goto(`${B}/gate`); await settle(club);
  const r = await gate(club, codes[1]);
  await fan.goto(`${B}/me/tickets`); await settle(fan); const f = await body(fan);
  check("a club gate says it is someone else's event; the fan sees ticket 1 used and ticket 2 still valid", /someone else/.test(r) && f.includes("Used at") && (await fan.locator("[role=img][aria-label^='QR code']").count()) === 1, r);
});

await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
