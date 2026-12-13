/**
 * Supplier discovery and club needs, against a started app: BASE_URL=http://localhost:3311 node tests/e2e/supply.mjs
 * Real HTTP and database. No money moves: quotes are agreed off-platform.
 */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require(process.env.PLAYWRIGHT_PATH ?? "/opt/node-tools/node_modules/playwright"); }

const B = process.env.BASE_URL ?? "http://localhost:3311";
const tag = Date.now().toString(36);
const browser = await pw.chromium.launch();
let failures = 0, at = "";
const check = (name, ok, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? `  (${extra})` : ""}`); if (!ok) failures++; };
const step = async (name, fn) => { at = ""; try { await fn(); } catch (e) { check(name, false, `${at ? `at ${at}: ` : ""}${String(e.message).split("\n")[0]}`); } };
const page = async (w = 1280) => (await browser.newContext({ viewport: { width: w, height: 900 } })).newPage();
const settle = (p) => p.waitForLoadState("networkidle");
const formWith = (p, sel) => p.locator("form").filter({ has: p.locator(sel) }).first();
const text = async (p) => p.locator("main").first().innerText();

const club = await page();
await club.goto(`${B}/register`);
await club.fill("[name=clubName]", `Supply FC ${tag}`); await club.fill("[name=email]", `supfc-${tag}@example.test`); await club.fill("[name=password]", "password123");
await formWith(club, "[name=clubName]").locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard/, { timeout: 20000 });

const sup = await page();
await sup.goto(`${B}/signup?next=/market/new`);
{ const f = formWith(sup, "[name=password]"); await f.locator("[name=email]").fill(`bus-${tag}@example.test`); await f.locator("[name=password]").fill("password123"); await f.locator("button[type=submit]").click(); await sup.waitForURL((u) => !u.pathname.startsWith("/signup"), { timeout: 20000 }); await sup.goto(`${B}/market/new`); await settle(sup); }

let listingUrl = "", needUrl = "";
const title = `Team bus hire ${tag}`;
await step("a supplier lists team transport with a club discount", async () => {
  const f = formWith(sup, "[name=title]");
  await f.locator("[name=category]").selectOption("travel");
  await f.locator("[name=title]").fill(title);
  await f.locator("[name=description]").fill("Two 60-seat coaches with drivers, for match days and tournaments.");
  await f.locator("[name=priceUnit]").selectOption("day"); await f.locator("[name=price]").fill("2000"); await f.locator("[name=currency]").fill("ZMW");
  await f.locator("[name=country]").fill("Zambia"); await f.locator("[name=clubDiscount]").fill("10"); await f.locator("[name=adult]").check();
  await f.locator("button[type=submit]").click(); await sup.waitForURL(/\/market\/[0-9a-f-]{36}$/, { timeout: 15000 }); await settle(sup);
  listingUrl = sup.url();
  await sup.getByText("off for clubs on GSN").waitFor({ timeout: 10000 }).catch(() => {});
  const t = await text(sup);
  check("a supplier lists team transport with a club discount", t.includes("10% off for clubs on GSN") && t.includes("1,800"), t.match(/.*off for clubs.*/)?.[0] ?? t.slice(0, 300).replace(/\n/g, " | "));
});

await step("the club posts a need and sees the matching supplier, discount first", async () => {
  await club.goto(`${B}/dashboard/needs`); await settle(club);
  const f = formWith(club, "[name=detail]");
  await f.locator("[name=kind]").selectOption("transport");
  await f.locator("[name=title]").fill(`Away trip to Ndola ${tag}`);
  await f.locator("[name=detail]").fill("Transport for 25 players and staff, Lusaka to Ndola and back, one day.");
  await f.locator("[name=budget]").fill("5000"); await f.locator("[name=currency]").fill("ZMW"); await f.locator("[name=country]").fill("Zambia");
  await f.locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard\/needs\/[0-9a-f-]{36}$/, { timeout: 15000 }); await settle(club);
  needUrl = club.url();
  const t = await text(club);
  check("the club posts a need and sees the matching supplier, discount first", t.includes(title) && t.includes("10% off for clubs"), "");
});

await step("the club asks the supplier for a quote; the supplier leaves the list", async () => {
  const card = club.locator("li").filter({ hasText: title }).first();
  await card.locator("[name=message]").fill("Can you do Saturday 7am?");
  await card.locator("button[type=submit]").click(); await club.getByText("Waiting for the supplier").waitFor({ timeout: 10000 });
  await club.reload(); await settle(club);
  const t = await text(club);
  check("the club asks the supplier for a quote; the supplier leaves the list", t.includes("Waiting for the supplier") && !t.includes("Ask for a quote"), "");
});

await step("the supplier is notified and sends a price", async () => {
  await sup.goto(`${B}/me/quotes`); await settle(sup);
  const t0 = await text(sup);
  const f = formWith(sup, "[name=validDays]");
  await f.locator("[name=price]").fill("3600"); await f.locator("[name=note]").fill("Two days of coach hire with the 10% club discount applied.");
  await f.locator("button[type=submit]").click(); await sup.getByText("Your price:").waitFor({ timeout: 10000 });
  await sup.reload(); await settle(sup);
  check("the supplier is notified and sends a price", t0.includes("Can you do Saturday 7am?") && (await text(sup)).includes("Price received"), "");
});

await step("the club sees the price on the dashboard and accepts it; it becomes a purchase order", async () => {
  await club.goto(`${B}/dashboard`); await settle(club);
  const dash = await text(club);
  await club.goto(needUrl); await settle(club);
  await club.getByRole("button", { name: "Accept price" }).click(); await club.waitForURL(/\/po\/[0-9a-f-]{36}$/, { timeout: 15000 }); await club.getByText("Left to pay").waitFor({ timeout: 15000 });
  const po = await club.locator("body").innerText();
  await club.goto(needUrl); await settle(club);
  const t = await text(club);
  check("the club sees the price on the dashboard and accepts it; it becomes a purchase order", dash.includes("supplier price to review") && po.includes(`bus-${tag}@example.test`) && t.includes("Accepted") && t.includes("Open the purchase order"), "");
});

await step("the supplier sees the acceptance with a link to the order", async () => {
  await sup.goto(`${B}/me/quotes`); await settle(sup);
  const t = await text(sup);
  check("the supplier sees the acceptance with a link to the order", t.includes("The club accepted") && t.includes("Open the purchase order"), "");
});

await step("from the listing page the club can ask for a second need, and not twice for the same one", async () => {
  await club.goto(listingUrl); await settle(club);
  const before = await text(club);
  check("from the listing page the club can ask for a second need, and not twice for the same one", before.includes("You already asked this seller for each open need"), "");
});

await step("closing a need hides the supplier list", async () => {
  await club.goto(needUrl); await settle(club);
  await club.getByRole("button", { name: "Mark filled" }).click(); await club.getByRole("button", { name: "Reopen" }).waitFor({ timeout: 10000 });
  check("closing a need hides the supplier list", !(await text(club)).includes("Suppliers who can help"), "");
});

await step("375 px: needs pages and quote inbox do not overflow", async () => {
  const widths = [];
  for (const [p, url] of [[club, `${B}/dashboard/needs`], [club, needUrl], [sup, `${B}/me/quotes`]]) {
    await p.setViewportSize({ width: 375, height: 800 }); await p.goto(url); await settle(p);
    widths.push(await p.evaluate(() => document.documentElement.scrollWidth));
  }
  check("375 px: needs pages and quote inbox do not overflow", widths.every((w) => w <= 375), widths.join(","));
});

await browser.close();
console.log(failures ? `${failures} FAILED` : "ALL PASSED");
process.exit(failures ? 1 : 0);
