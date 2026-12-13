/** Commercial Exchange phase 4: club shop paid through GSN, promo codes, player referral links and commissions. */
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
const ok = (p) => { p.on("dialog", (d) => d.accept()); return p; };

async function signup(email) {
  const p = ok(await page()); await p.goto(`${B}/signup`);
  const f = formWith(p, "[name=password]"); await f.locator("[name=email]").fill(email); await f.locator("[name=password]").fill("password123");
  await f.locator("button[type=submit]").click(); await p.waitForURL((u) => !u.pathname.startsWith("/signup"), { timeout: 20000 }); return p;
}
const club = ok(await page());
await club.goto(`${B}/register`);
await club.fill("[name=clubName]", `Shop FC ${tag}`); await club.fill("[name=email]", `shopfc-${tag}@example.test`); await club.fill("[name=password]", "password123");
await formWith(club, "[name=clubName]").locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard/, { timeout: 20000 });

const CODE = `XMAS${tag}`.toUpperCase().slice(0, 20), shirt = `Home shirt ${tag}`;
let ref = "", orderUrl = "", shopUrl = "";
await step("the club adds a product, a promo code and a player's shop link", async () => {
  at = "player"; await club.goto(`${B}/dashboard/squad`); let f = formWith(club, "[name=dateOfBirth]");
  await f.locator("[name=name]").fill(`Winger ${tag}`); await f.locator("[name=position]").selectOption({ index: 1 }); await f.locator("[name=dateOfBirth]").fill("2001-03-01");
  await f.locator("button[type=submit]").click(); await club.getByText(`Winger ${tag}`).first().waitFor({ timeout: 15000 });
  at = "product"; await club.goto(`${B}/dashboard/site/shop`); f = formWith(club, "[name=sizes]");
  await f.locator("[name=name]").fill(shirt); await f.locator("[name=price]").fill("45"); await f.locator("button[type=submit]").click(); await club.getByText(shirt).first().waitFor({ timeout: 15000 });
  at = "code"; await club.goto(`${B}/dashboard/shop-codes`); await settle(club); f = formWith(club, "[name=code]");
  await f.locator("[name=code]").fill(CODE.toLowerCase()); await f.locator("[name=percentOff]").fill("10"); await f.locator("[name=maxUses]").fill("1");
  await f.getByRole("button", { name: "Create code" }).click(); await club.getByText(`Used 0 of 1`).waitFor({ timeout: 15000 });
  at = "link"; f = formWith(club, "[name=percent]"); await f.locator("[name=percent]").fill("10"); await f.getByRole("button", { name: "Save link" }).click();
  await club.getByText(/\/r\/[A-Z0-9]{6,12}/).first().waitFor({ timeout: 15000 });
  ref = (await club.locator("main").innerText()).match(/\/r\/([A-Z0-9]{6,12})/)[1];
  check("the club adds a product, a promo code and a player's shop link", (await club.locator("main").innerText()).includes(CODE), ref);
});

const fan = await signup(`fan-${tag}@example.test`);
await step("a fan follows the player's link, uses the code and pays through GSN", async () => {
  await fan.goto(`${B}/r/${ref}`); await fan.waitForURL(/\/clubs\/[^/]+\/shop$/, { timeout: 15000 }); shopUrl = fan.url(); await settle(fan);
  await fan.locator("a").filter({ hasText: shirt }).first().click(); await fan.waitForURL(/\/shop\/[0-9a-f-]{36}$/); await settle(fan);
  const f = formWith(fan, "[name=promo]");
  await f.locator("[name=name]").fill("Fan One"); await f.locator("[name=email]").fill(`fan-${tag}@example.test`); await f.locator("[name=promo]").fill(CODE.toLowerCase());
  await f.locator("button").last().click(); await fan.waitForURL(/\/order\/[0-9a-f-]{36}$/, { timeout: 15000 }); await fan.getByRole("heading", { name: "Pay online through GSN" }).waitFor({ timeout: 15000 });
  orderUrl = fan.url(); const t0 = await fan.locator("body").innerText();
  const discounted = t0.includes("$40.50") && t0.includes("$4.50 off");
  const pf = formWith(fan, "[name=provider]"); await pf.locator('[name=provider][value="test"]').check(); await pf.getByRole("button", { name: /Pay \$40\.50/ }).click();
  await fan.waitForURL(/\/pay\/test\//, { timeout: 15000 }); await fan.getByRole("button", { name: "Approve with mobile money" }).click(); await fan.waitForURL(/\/billing\/return\//, { timeout: 15000 });
  await fan.goto(orderUrl); await settle(fan); const t = await fan.locator("body").innerText();
  check("a fan follows the player's link, uses the code and pays through GSN", discounted && t.includes("Paid through GSN") && !t.includes("Pay online through GSN"), `discounted ${discounted}`);
});

await step("the code is used up for the next buyer", async () => {
  const g = ok(await page()); await g.goto(shopUrl); await settle(g);
  await g.locator("a").filter({ hasText: shirt }).first().click(); await g.waitForURL(/\/shop\/[0-9a-f-]{36}$/); await settle(g);
  const f = formWith(g, "[name=promo]"); await f.locator("[name=name]").fill("Guest Two"); await f.locator("[name=email]").fill(`guest-${tag}@example.test`); await f.locator("[name=promo]").fill(CODE);
  await f.locator("button").last().click();
  check("the code is used up for the next buyer", await g.getByText("That code has been used up.").waitFor({ timeout: 10000 }).then(() => true, () => false), "");
});

await step("another account cannot pay someone else's order", async () => {
  const o = await signup(`other-${tag}@example.test`); await o.goto(orderUrl); await settle(o);
  const t = await o.locator("body").innerText();
  check("another account cannot pay someone else's order", !t.includes("Pay online through GSN") || t.includes("Only the account that placed this order"), "");
});

await step("the club sees the GSN payment and a pending 10% commission for the player", async () => {
  await club.goto(`${B}/dashboard/site/orders`); await settle(club); const orders = await club.locator("main").innerText();
  await club.goto(`${B}/dashboard/shop-codes`); await settle(club); const t = await club.locator("main").innerText();
  check("the club sees the GSN payment and a pending 10% commission for the player", orders.includes("Paid through GSN") && orders.includes("$4.50 code discount")
    && t.includes("1 visit · 1 paid order") && t.includes("$4.05") && t.includes("Pending: refund window open") && (await club.getByRole("button", { name: "Mark paid" }).count()) === 0 && t.includes("Used 1 of 1"), "");
});

await step("375 px: order page and codes page do not overflow", async () => {
  const w = [];
  for (const [p, u] of [[fan, orderUrl], [club, `${B}/dashboard/shop-codes`]]) { await p.setViewportSize({ width: 375, height: 800 }); await p.goto(u); await settle(p); w.push(await p.evaluate(() => document.documentElement.scrollWidth)); }
  check("375 px: order page and codes page do not overflow", w.every((x) => x <= 375), w.join(","));
});

await browser.close();
console.log(failures ? `${failures} FAILED` : "ALL PASSED");
process.exit(failures ? 1 : 0);
