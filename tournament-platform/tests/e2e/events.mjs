/**
 * Tournament sponsorship, against a started app: BASE_URL=http://localhost:3311 node tests/e2e/events.mjs
 * Real HTTP and database. No money moves: sponsors pay the organiser directly.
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
const page = async () => (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
const settle = (p) => p.waitForLoadState("networkidle");
const formWith = (p, sel) => p.locator("form").filter({ has: p.locator(sel) }).first();
const text = async (p) => p.locator("main").first().innerText();
const d = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

const org = await page();
await org.goto(`${B}/register`);
await org.fill("[name=clubName]", `Cup Hosts ${tag}`); await org.fill("[name=email]", `cuphost-${tag}@example.test`); await org.fill("[name=password]", "password123");
await formWith(org, "[name=clubName]").locator("button[type=submit]").click(); await org.waitForURL(/\/dashboard/, { timeout: 20000 });

let tUrl = "", tId = "";
const cup = `Lusaka Cup ${tag}`;
await step("a club organises a tournament and publishes a naming-rights package for it", async () => {
  at = "new tournament"; await org.goto(`${B}/tournaments/new`); await settle(org);
  const f = formWith(org, "[name=format]"); await f.locator("[name=name]").fill(cup); await f.locator("[name=location]").fill("Lusaka");
  await f.locator("button[type=submit]").click(); await org.waitForURL(/\/tournaments\/[0-9a-f-]{36}$/, { timeout: 15000 }); await settle(org);
  tUrl = org.url(); tId = tUrl.split("/").pop();
  at = "packages"; await org.getByRole("link", { name: "Sell sponsorship for this tournament" }).click(); await org.waitForURL(/\/offers\/packages/); await settle(org);
  const shirtOffered = await org.locator('[name=placements][value="shirt_front"]').count();
  const p = formWith(org, "[name=slots]");
  await p.locator("[name=title]").fill(`Title sponsor ${tag}`);
  await p.locator("label").filter({ has: org.locator('[name=placements][value="naming_rights"]') }).click();
  await p.locator("label").filter({ has: org.locator('[name=placements][value="stadium_board"]') }).click();
  await p.locator("[name=description]").fill("The cup carries your name on every fixture, table and video, plus boards at the ground.");
  await p.locator("[name=price]").fill("5000");
  await p.getByRole("button", { name: "Publish package" }).click(); await org.getByText(`Title sponsor ${tag}`).first().waitFor({ timeout: 10000 });
  check("a club organises a tournament and publishes a naming-rights package for it", shirtOffered === 0 && (await text(org)).includes("Naming rights"), `shirt option shown: ${shirtOffered}`);
});

const brand = await page();
await brand.goto(`${B}/brands/register`);
{ const f = formWith(brand, "[name=industry]"); await f.locator("[name=name]").fill(`Cupbrand ${tag}`); await f.locator("[name=contactEmail]").fill(`cupbrand-${tag}@example.test`);
  await f.locator("[name=email]").fill(`cupbrand-${tag}@example.test`); await f.locator("[name=password]").fill("password123");
  await f.locator("button[type=submit]").click(); await brand.waitForURL(/\/brand\/[^/]+$/, { timeout: 20000 }); }
const brandHome = brand.url();

await step("a brand finds the tournament with its package and sends an offer from it", async () => {
  at = "find"; await brand.goto(`${brandHome}/events?q=${encodeURIComponent(cup)}`); await settle(brand);
  const card = brand.locator("li").filter({ hasText: cup }).first();
  const listed = (await card.innerText()).includes("1 sponsorship package");
  await card.getByRole("link", { name: "Send offer" }).click(); await brand.waitForURL(/offers\/new\?tournament=/); await settle(brand);
  at = "choose package"; await brand.getByRole("link", { name: new RegExp(`Title sponsor ${tag}`) }).click(); await brand.waitForURL(/package=/); await settle(brand);
  const o = formWith(brand, "[name=brief]");
  const prefilled = await o.locator("[name=title]").inputValue();
  await o.locator("[name=brief]").fill("Naming rights for the whole cup and boards at the final.");
  await o.locator("[name=startsOn]").fill(d(0)); await o.locator("[name=endsOn]").fill(d(60));
  await o.getByRole("button", { name: "Send offer" }).click(); await brand.waitForURL(/offers\/[0-9a-f-]{36}/, { timeout: 15000 }); await settle(brand);
  check("a brand finds the tournament with its package and sends an offer from it", listed && prefilled === `Title sponsor ${tag}` && (await text(brand)).includes(cup), `listed ${listed}, title "${prefilled}"`);
});

await step("the organiser sees the offer in its inbox, named after the tournament, and accepts", async () => {
  await org.goto(`${B}/offers`); await settle(org);
  const row = (await text(org)).includes(`Cupbrand ${tag}`) && (await text(org)).includes(cup);
  await org.getByText(`Title sponsor ${tag}`).first().click(); await org.waitForURL(/\/offers\/[0-9a-f-]{36}/); await settle(org);
  const named = (await text(org)).includes("Tournament");
  org.once("dialog", (dl) => dl.accept()); await org.getByRole("button", { name: "Accept offer" }).click(); await settle(org); await org.waitForTimeout(800);
  check("the organiser sees the offer in its inbox, named after the tournament, and accepts", row && named, `inbox ${row}, panel ${named}`);
});

await step("the tournament page shows the brand as a sponsor; a fan sees it too", async () => {
  const fan = await page(); await fan.goto(tUrl); await settle(fan);
  const t = await text(fan);
  check("the tournament page shows the brand as a sponsor; a fan sees it too", t.includes("Sponsors") && t.includes(`Cupbrand ${tag}`) && t.includes("Sponsorship available"), "");
});

await step("the brand's tournament page links straight to a new offer", async () => {
  await brand.goto(tUrl); await settle(brand);
  check("the brand's tournament page links straight to a new offer", (await brand.locator(`a[href*="/offers/new?tournament=${tId}"]`).count()) > 0, "");
});

await step("375 px: brand tournament list, tournament page and packages do not overflow", async () => {
  const widths = [];
  for (const [p, url] of [[brand, `${brandHome}/events`], [brand, tUrl], [org, `${B}/offers/packages?as=tournament-${tId}`]]) {
    await p.setViewportSize({ width: 375, height: 800 }); await p.goto(url); await settle(p);
    widths.push(await p.evaluate(() => document.documentElement.scrollWidth));
  }
  check("375 px: brand tournament list, tournament page and packages do not overflow", widths.every((w) => w <= 375), widths.join(","));
});

await browser.close();
console.log(failures ? `${failures} FAILED` : "ALL PASSED");
process.exit(failures ? 1 : 0);
