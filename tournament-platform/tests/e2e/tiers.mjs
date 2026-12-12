/**
 * Paid tiers (master prompt sections 4 and 8): Player Standard and the fan tiers, bought through the test provider.
 * Run like payments.mjs: PAYMENTS_TEST_MODE=1 … npx next start -p 3311, then BASE_URL=… node tests/e2e/tiers.mjs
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

const fan = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await fan.goto(`${B}/signup?next=/pricing`);
{ const f = formWith(fan, "[name=password]"); await f.locator("[name=email]").fill(`fan-${tag}@example.test`); await f.locator("[name=password]").fill("password123"); await f.locator("button[type=submit]").click(); await fan.waitForURL((u) => new URL(u).pathname === "/pricing", { timeout: 20000 }); }

await step("pricing shows the prompt's tiers in Zambia", async () => {
  await fan.goto(`${B}/pricing?country=ZM`); await settle(fan);
  const t = (await fan.locator("main").innerText()).replace(/\s+/g, " ");
  const ok = ["Player Standard", "ZMW 30.00", "Fan Plus", "ZMW 20.00", "Fan Premium", "ZMW 50.00", "Fan VIP", "ZMW 100.00"].every((s) => t.includes(s));
  const wide = await fan.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  check("pricing shows the prompt's tiers in Zambia, no sideways scroll on a phone", ok && !wide);
});

async function buy(plan, adult) {
  await fan.goto(`${B}/billing/checkout?plan=${plan}&country=ZM`); await settle(fan);
  const f = formWith(fan, "[name=voucher]");
  await f.locator('[name=provider][value="test"]').check();
  if (adult) await f.locator("[name=adult]").check();
  else await f.locator("[name=adult]").evaluate((el) => el.removeAttribute("required"));
  await f.locator("button[type=submit]").click();
}

await step("fan plans need an adult", async () => {
  await buy("fan_plus", false); await fan.waitForTimeout(1500);
  check("fan plans need the buyer to confirm they are 18 or over (checked on the server)", (await fan.locator("main").innerText()).includes("Confirm you are 18 or over"));
});

await step("buy Fan Plus and get the badge", async () => {
  at = "checkout"; await buy("fan_plus", true); await fan.waitForURL(/\/pay\/test\//, { timeout: 15000 });
  at = "approve"; await fan.getByRole("button", { name: "Approve with mobile money" }).click(); await fan.waitForURL(/\/billing\/return\//, { timeout: 15000 });
  at = "lounge"; await fan.goto(`${B}/lounge/gsn`); await settle(fan);
  const nameForm = fan.locator("[name=displayName]");
  if (await nameForm.count()) { await nameForm.fill(`Fan ${tag}`); await fan.getByRole("button", { name: "Save name" }).click(); await fan.locator("[name=body]").waitFor({ timeout: 10000 }); }
  await fan.locator("[name=body]").fill(`Hello from ${tag}`); await fan.getByRole("button", { name: "Send" }).click();
  await fan.getByText(`Hello from ${tag}`).waitFor({ timeout: 10000 });
  const row = fan.locator("li").filter({ hasText: `Hello from ${tag}` }).first();
  const badge = await fan.locator("li").filter({ hasText: `Fan ${tag}` }).filter({ hasText: "Plus supporter" }).count();
  check("a paid Fan Plus shows a Plus supporter badge in the Fan Lounge", badge > 0 && (await row.count()) > 0);
});

await step("paid lounges follow the plan", async () => {
  at = "member"; await fan.goto(`${B}/lounge/tier-plus`); await settle(fan);
  const inPlus = await fan.locator("[name=body]").count();
  await fan.locator("[name=body]").fill(`Members only ${tag}`); await fan.getByRole("button", { name: "Send" }).click();
  await fan.getByText(`Members only ${tag}`).waitFor({ timeout: 10000 });
  await fan.goto(`${B}/lounge/tier-premium`); await settle(fan);
  const premiumLocked = (await fan.getByText("Join with Fan Premium").count()) > 0 && !(await fan.locator("[name=body]").count());
  at = "index"; await fan.goto(`${B}/lounge`); await settle(fan);
  const idx = await fan.locator("main, body").first().innerText();
  at = "outsider";
  const other = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await other.goto(`${B}/signup?next=/lounge/tier-plus`);
  { const f = formWith(other, "[name=password]"); await f.locator("[name=email]").fill(`free-${tag}@example.test`); await f.locator("[name=password]").fill("password123"); await f.locator("button[type=submit]").click(); await other.waitForURL((u) => new URL(u).pathname === "/lounge/tier-plus", { timeout: 40000 }); }
  await settle(other);
  const t = await other.locator("body").innerText();
  const outsiderLocked = t.includes("Join with Fan Plus") && !t.includes(`Members only ${tag}`) && !(await other.locator("[name=body]").count());
  check("Fan Plus opens the Supporters Lounge; Premium stays locked; a free fan sees no members' messages",
    inPlus === 1 && premiumLocked && idx.includes("Supporters Lounge") && idx.includes("VIP Lounge") && outsiderLocked, `plus ${inPlus}, premium locked ${premiumLocked}, outsider locked ${outsiderLocked}`);
});

await step("one fan plan at a time", async () => {
  await buy("fan_vip", true); await fan.waitForTimeout(1500);
  check("a second fan plan waits until the first ends", /You already have Fan Plus until/.test(await fan.locator("main").innerText()));
});

await step("Player Standard needs a player channel", async () => {
  await fan.goto(`${B}/billing/checkout?plan=player_standard&country=ZM`); await settle(fan);
  check("Player Standard is offered only to players with a channel", (await fan.locator("main").innerText()).includes("Player Standard is for players with a channel"));
});

await browser.close();
console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
