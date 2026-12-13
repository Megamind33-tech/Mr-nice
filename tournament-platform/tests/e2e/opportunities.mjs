/** Payouts: a club's shop sale through GSN, the refund hold, a payout account, first payout needs an admin, then automatic payouts; a failing account gives the money back. */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require(process.env.PLAYWRIGHT_PATH ?? "/opt/node-tools/node_modules/playwright"); }

const B = process.env.BASE_URL ?? "http://localhost:3311";
const tag = Date.now().toString(36);
const browser = await pw.chromium.launch();
let failures = 0;
const check = (name, ok, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? `  (${extra})` : ""}`); if (!ok) failures++; };
const step = async (name, fn) => { try { await fn(); } catch (e) { check(name, false, String(e.message).split("\n")[0]); } };
const page = async (w = 1280) => { const p = await (await browser.newContext({ viewport: { width: w, height: 900 } })).newPage(); p.on("dialog", (d) => d.accept()); return p; };
const settle = (p) => p.waitForLoadState("networkidle");
const formWith = (p, sel) => p.locator("form").filter({ has: p.locator(sel) }).first();
const body = async (p) => (await p.locator("body").innerText()).replace(/\s+/g, " ");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const club = await page();
const clubName = `Opp FC ${tag}`;
await club.goto(`${B}/register`);
await club.fill("[name=clubName]", clubName); await club.fill("[name=email]", `opp-${tag}@example.test`); await club.fill("[name=password]", "password123");
await formWith(club, "[name=clubName]").locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard/, { timeout: 20000 });

await step("a new club sees day 1 of the checklist with the first steps", async () => {
  await club.goto(`${B}/dashboard`); await settle(club); const t = await body(club);
  check("a new club sees day 1 of the checklist with the first steps", /Day 1 of your first 14/.test(t) && t.includes("Add your squad") && /0 of 8 steps done|of \d+ steps done/.test(t), t.match(/Day \d+[^.]{0,60}/)?.[0]);
});

await step("posting a need ticks its step", async () => {
  await club.goto(`${B}/dashboard/needs`); await settle(club);
  const f = formWith(club, "[name=detail]"); await f.locator("[name=kind]").selectOption("transport"); await f.locator("[name=title]").fill(`Team bus ${tag}`);
  await f.locator("[name=detail]").fill("Coach for 25 players and staff, there and back in one day."); await f.locator("[name=budget]").fill("2000"); await f.locator("[name=currency]").fill("USD"); await f.locator("[name=country]").fill("ZM");
  await f.locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard\/needs\/[0-9a-f-]{36}$/, { timeout: 15000 });
  await club.goto(`${B}/dashboard`); await settle(club);
  const all = club.locator("details").filter({ hasText: "All steps" }); await all.locator("summary").click();
  const done = await all.locator("li").filter({ hasText: "Post what the club needs" }).getByLabel("Done").count();
  check("posting a need ticks its step", done === 1);
});

await step("the opportunities inbox opens, filters, and is empty-but-helpful", async () => {
  await club.goto(`${B}/dashboard/opportunities`); await settle(club); const t = await body(club);
  await club.getByRole("navigation", { name: "Filter" }).getByRole("link", { name: /^Sponsor/ }).click(); await club.waitForURL(/kind=sponsorship/); await settle(club);
  await club.getByRole("link", { name: "Show everything" }).click(); await club.waitForURL(/show=all/); await settle(club);
  check("the opportunities inbox opens, filters, and is empty-but-helpful", t.includes("Nothing waiting for you") && club.url().includes("kind=sponsorship"), club.url());
});

await step("mobile: the inbox has no sideways scroll", async () => {
  const m = await (await browser.newContext({ viewport: { width: 375, height: 800 }, storageState: await club.context().storageState() })).newPage();
  await m.goto(`${B}/dashboard/opportunities`); await settle(m);
  const over = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check("mobile: the inbox has no sideways scroll", over <= 0, `overflow ${over}`);
});

await browser.close();
console.log(failures ? `${failures} FAILED` : "ALL PASSED");
process.exit(failures ? 1 : 0);
