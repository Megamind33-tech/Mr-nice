/**
 * Ticket QR codes and gate check-in (master prompt section 11), against a started app (see run-tickets.sh).
 * A club sells tickets, marks the order paid, the fan sees one QR per seat, the gate admits each code once.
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
const settle = (p) => p.waitForLoadState("networkidle");
const formWith = (p, sel) => p.locator("form").filter({ has: p.locator(sel) }).first();
const phone = async () => (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();

const club = await phone();
await club.goto(`${B}/register`);
await club.fill("[name=clubName]", `Gate FC ${tag}`); await club.fill("[name=email]", `gatefc-${tag}@example.test`); await club.fill("[name=password]", "password123");
await formWith(club, "[name=clubName]").locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard/, { timeout: 20000 });

let orderUrl = "", codes = [];
await step("fan requests 2 tickets; nothing to scan before payment", async () => {
  at = "event"; await club.goto(`${B}/dashboard/site/tickets`); await settle(club);
  const f = formWith(club, "[name=startsAt]");
  await f.locator("[name=title]").fill(`Derby ${tag}`);
  await f.locator("[name=startsAt]").fill(new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 16));
  await f.locator("[name=price]").fill("50");
  await f.locator("button[type=submit]").click(); await club.getByText(`Derby ${tag}`).first().waitFor({ timeout: 10000 });
  at = "club site"; const site = await club.locator('a[href^="/clubs/"]').first().getAttribute("href");
  const s = site.split("/")[2];
  const fan = await phone();
  await fan.goto(`${B}/clubs/${s}/tickets`); await settle(fan);
  const evHref = await fan.locator(`a[href*="/clubs/${s}/tickets/"]`).first().getAttribute("href");
  await fan.goto(`${B}${evHref}`); await settle(fan);
  const cf = formWith(fan, "[name=quantity]");
  await cf.locator("[name=quantity]").fill("2"); await cf.locator("[name=name]").fill("Ada Fan"); await cf.locator("[name=email]").fill(`ada-${tag}@example.test`);
  await fan.getByRole("button", { name: "Request tickets" }).click(); await fan.waitForURL(/\/order\//, { timeout: 15000 });
  orderUrl = fan.url();
  const t = await fan.locator("body").innerText();
  check("fan requests 2 tickets; no QR until the club marks it paid", /pay the club directly/i.test(t) && !(await fan.locator("[role=img][aria-label^='QR code']").count()));
  await fan.context().close();
});

await step("club marks paid: one QR code per seat", async () => {
  at = "mark paid"; await club.goto(`${B}/dashboard/site/orders`); await settle(club);
  const row = club.locator("li").filter({ hasText: `Derby ${tag}` }).first();
  await row.getByRole("button", { name: "Mark paid" }).click(); await settle(club);
  const fan = await phone(); await fan.goto(orderUrl); await settle(fan);
  const qrs = fan.locator("[role=img][aria-label^='QR code']");
  codes = (await fan.locator("body").innerText()).match(/TKT-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}/g) ?? [];
  const wide = await fan.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  check("club marks paid: the fan's page shows one QR code per seat, no sideways scroll", (await qrs.count()) === 2 && new Set(codes).size === 2 && !wide, `${await qrs.count()} QR, ${codes.length} codes`);
  await fan.context().close();
});

const gate = async (code) => {
  await club.locator("#gate-code").fill(code); await club.getByRole("button", { name: "Check", exact: true }).click();
  await club.locator("[role=status]").filter({ hasText: /Let in|Stop/ }).waitFor({ timeout: 10000 }); await club.waitForTimeout(300);
  return club.locator("[role=status]").innerText();
};

await step("gate admits each code once", async () => {
  at = "gate"; await club.goto(`${B}/gate`); await settle(club);
  const first = await gate(codes[0]);
  await club.goto(`${B}/gate`); await settle(club);
  const again = await gate(codes[0].toLowerCase().replace(/-/g, " "));
  const junk = await gate("TKT-AAAA-BBBB-CCCC");
  check("gate admits a ticket once; a second scan says already used; a made-up code is refused", first.includes("Let in") && first.includes("Ada Fan") && again.includes("Already used") && junk.includes("Not a ticket"), `${first} | ${again} | ${junk}`.replace(/\n/g, " "));
  const count = await club.locator("li").filter({ hasText: `Derby ${tag}` }).innerText();
  check("gate shows how many are in", /1\s*in of 2/.test(count), count);
});

await step("cancelled order: the unused ticket stops working", async () => {
  await club.goto(`${B}/dashboard/site/orders`); await settle(club);
  await club.locator("li").filter({ hasText: `Derby ${tag}` }).first().getByRole("button", { name: "Mark cancelled" }).click(); await settle(club);
  await club.goto(`${B}/gate`); await settle(club);
  const r = await gate(codes[1]);
  check("cancelled order: the unused ticket is refused at the gate", r.includes("Cancelled ticket"), r.replace(/\n/g, " "));
});

await step("another club cannot check these tickets", async () => {
  const other = await phone();
  await other.goto(`${B}/register`);
  await other.fill("[name=clubName]", `Other FC ${tag}`); await other.fill("[name=email]", `other-${tag}@example.test`); await other.fill("[name=password]", "password123");
  await formWith(other, "[name=clubName]").locator("button[type=submit]").click(); await other.waitForURL(/\/dashboard/, { timeout: 20000 });
  await other.goto(`${B}/gate`); await settle(other);
  await other.locator("#gate-code").fill(codes[0]); await other.getByRole("button", { name: "Check", exact: true }).click();
  await other.locator("[role=status]").filter({ hasText: /Let in|Stop/ }).waitFor({ timeout: 10000 });
  check("another club's gate refuses the ticket", (await other.locator("[role=status]").innerText()).includes("someone else's event"));
});

await step("Player Pro is K60 a month in Zambia", async () => {
  const p = await phone(); await p.goto(`${B}/pricing?country=ZM`); await settle(p);
  const t = (await p.locator("main").innerText()).replace(/\s+/g, " ");
  check("Player Pro is K60 a month in Zambia", /Player Pro ZMW 60\.00 \/ month/.test(t));
});

await browser.close();
console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
