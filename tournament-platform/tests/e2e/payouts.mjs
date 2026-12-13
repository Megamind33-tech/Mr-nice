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
const cron = () => fetch(`${B}/api/cron/billing`, { method: "POST", headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } }).then((r) => r.json());

const club = await page();
const clubName = `Payout FC ${tag}`;
await club.goto(`${B}/register`);
await club.fill("[name=clubName]", clubName); await club.fill("[name=email]", `po-${tag}@example.test`); await club.fill("[name=password]", "password123");
await formWith(club, "[name=clubName]").locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard/, { timeout: 20000 });
const shirt = `Home shirt ${tag}`;
await club.goto(`${B}/dashboard/site/shop`); { const f = formWith(club, "[name=sizes]"); await f.locator("[name=name]").fill(shirt); await f.locator("[name=price]").fill("45"); await f.locator("button[type=submit]").click(); await club.getByText(shirt).first().waitFor({ timeout: 15000 }); }

const fan = await page();
async function buy() {
  await fan.goto(`${B}/clubs`); await settle(fan);
  await fan.locator("a").filter({ hasText: clubName }).first().click(); await fan.waitForURL(/\/clubs\/[^/]+$/); const shop = `${fan.url()}/shop`;
  await fan.goto(shop); await settle(fan); await fan.locator("a").filter({ hasText: shirt }).first().click(); await fan.waitForURL(/\/shop\/[0-9a-f-]{36}$/); await settle(fan);
  const f = formWith(fan, "[name=promo]"); await f.locator("[name=name]").fill("Fan One"); await f.locator("[name=email]").fill(`fan-${tag}@example.test`);
  await f.locator("button").last().click(); await fan.waitForURL(/\/order\/[0-9a-f-]{36}$/, { timeout: 15000 }); await fan.getByRole("heading", { name: "Pay online through GSN" }).waitFor({ timeout: 15000 });
  const g = formWith(fan, "[name=provider]"); await g.locator('[name=provider][value="test"]').check(); await g.getByRole("button", { name: /Pay \$45(\.00)?$/ }).click();
  await fan.waitForURL(/\/pay\/test\//, { timeout: 15000 }); await fan.getByRole("button", { name: "Approve with mobile money" }).click(); await fan.waitForURL(/\/billing\/return\//, { timeout: 15000 });
}
await fan.goto(`${B}/signup`); { const f = formWith(fan, "[name=password]"); await f.locator("[name=email]").fill(`pofan-${tag}@example.test`); await f.locator("[name=password]").fill("password123"); await f.locator("button[type=submit]").click(); await fan.waitForURL((u) => !u.pathname.startsWith("/signup"), { timeout: 20000 }); }

await step("a paid sale is held first, then ready to pay out", async () => {
  await buy();
  await club.goto(`${B}/dashboard/payouts`); await settle(club); const held = await body(club);
  await wait(6000); await club.reload(); await settle(club); const ready = await body(club);
  check("a paid sale is held first, then ready to pay out", held.includes("still in the refund hold") && /\$4\d\.\d\d ready to pay out/.test(ready), `${held.match(/\$[\d.,]+ (ready|still)[^.]*/)?.[0]} | ${ready.match(/\$[\d.,]+ ready[^)]*\)?/)?.[0]}`);
});

await step("no account: no payout button; a bad number is refused; a good account is saved", async () => {
  const noBtn = (await club.getByRole("button", { name: /^Pay out/ }).count()) === 0;
  const f = formWith(club, "[name=accountName]");
  await f.locator("[name=currency]").fill("USD"); await f.locator("[name=method]").selectOption("mobile_money"); await f.locator("[name=network]").selectOption("mtn");
  await f.locator("[name=accountNumber]").fill("12"); await f.locator("[name=accountName]").fill(clubName); await f.locator("[name=confirm]").check();
  await f.locator("button[type=submit]").click(); const refused = await f.getByText(/country code/).waitFor({ timeout: 10000 }).then(() => true, () => false);
  await f.locator("[name=accountNumber]").fill("260971234567"); await f.locator("button[type=submit]").click(); await f.getByText(/Payouts to it start/).waitFor({ timeout: 15000 });
  await club.reload(); await settle(club);
  check("no account: no payout button; a bad number is refused; a good account is saved", noBtn && refused && (await body(club)).includes("••••••4567"), `noBtn ${noBtn} refused ${refused}`);
});

let admin;
await step("the first payout to a new account waits for an admin; approval sends it; the provider confirms", async () => {
  await club.getByRole("button", { name: /^Pay out \$4\d/ }).click(); await club.getByText("Waiting for GSN to approve").first().waitFor({ timeout: 15000 });
  admin = await page();
  await admin.goto(`${B}/signup?next=/admin/payouts`);
  const s = formWith(admin, "[name=password]"); await s.locator("[name=email]").fill(process.env.E2E_ADMIN_EMAIL); await s.locator("[name=password]").fill("password123"); await s.locator("button[type=submit]").click();
  await admin.waitForURL((u) => !u.pathname.startsWith("/signup"), { timeout: 30000 }).catch(() => {});
  if (admin.url().includes("/signup")) { await admin.goto(`${B}/login?next=/admin`); const g = formWith(admin, "[name=password]"); await g.locator("[name=email]").fill(process.env.E2E_ADMIN_EMAIL); await g.locator("[name=password]").fill("password123"); await g.locator("button[type=submit]").click(); await admin.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20000 }); }
  await admin.goto(`${B}/admin/payouts`); await settle(admin);
  const item = admin.locator("li").filter({ hasText: clubName }).filter({ has: admin.getByRole("button", { name: "Approve and send" }) }).first();
  const why = (await item.innerText()).includes("First payout to this account");
  await item.getByRole("button", { name: "Approve and send" }).click(); await admin.getByText("Nothing waiting").waitFor({ timeout: 20000 });
  await club.reload(); await settle(club); const t = await body(club);
  check("the first payout to a new account waits for an admin; approval sends it; the provider confirms", why && t.includes("· Paid") && !/\$4\d\.\d\d ready to pay out/.test(t), `why ${why}`);
});

await step("automatic payouts: the next sale is paid out by the scheduled run without an admin", async () => {
  await club.goto(`${B}/dashboard/payouts`); await settle(club);
  const f = formWith(club, "[name=auto]"); await f.locator("[name=auto]").check(); await f.locator("button[type=submit]").click(); await f.getByText("Saved.").waitFor({ timeout: 15000 });
  await buy(); await wait(6000);
  const r = await cron();
  await club.reload(); await settle(club); const t = await body(club);
  check("automatic payouts: the next sale is paid out by the scheduled run without an admin", r.payouts?.started >= 1 && (t.match(/· Paid · automatic/g) ?? []).length === 1, JSON.stringify(r.payouts));
});

await step("a failing account: the payout fails and the money is back in the balance", async () => {
  const f = formWith(club, "[name=accountName]");
  await f.locator("[name=currency]").fill("USD"); await f.locator("[name=method]").selectOption("mobile_money"); await f.locator("[name=network]").selectOption("airtel");
  await f.locator("[name=accountNumber]").fill("260970000000"); await f.locator("[name=accountName]").fill(clubName); await f.locator("[name=confirm]").check();
  await f.locator("button[type=submit]").click(); await f.getByText(/Payouts to it start/).waitFor({ timeout: 15000 });
  await buy(); await wait(6000);
  await club.goto(`${B}/dashboard/payouts`); await settle(club);
  await club.getByRole("button", { name: /^Pay out \$4\d/ }).click(); await club.getByText("Waiting for GSN to approve").first().waitFor({ timeout: 15000 });
  await admin.goto(`${B}/admin/payouts`); await settle(admin);
  const item = admin.locator("li").filter({ hasText: clubName }).filter({ has: admin.getByRole("button", { name: "Approve and send" }) }).first();
  await item.getByRole("button", { name: "Approve and send" }).click(); await admin.getByText("Nothing waiting").waitFor({ timeout: 20000 });
  await club.reload(); await settle(club); const t = await body(club);
  check("a failing account: the payout fails and the money is back in the balance", t.includes("test provider declined") && /\$4\d\.\d\d ready to pay out/.test(t));
});

await step("someone else cannot see or move this club's payouts", async () => {
  await fan.goto(`${B}/dashboard/payouts`); await settle(fan);
  check("someone else cannot see or move this club's payouts", !(await body(fan)).includes(clubName) && !fan.url().endsWith("/dashboard/payouts") || !(await body(fan)).includes("••••"), fan.url());
});

await step("375 px: payout pages fit", async () => {
  await club.setViewportSize({ width: 375, height: 800 }); await club.reload(); await settle(club);
  const a = await club.evaluate(() => document.documentElement.scrollWidth);
  await admin.setViewportSize({ width: 375, height: 800 }); await admin.goto(`${B}/admin/payouts`); await settle(admin);
  const b = await admin.evaluate(() => document.documentElement.scrollWidth);
  check("375 px: payout pages fit", a <= 375 && b <= 375, `${a},${b}`);
});

await browser.close();
console.log(failures ? `${failures} FAILED` : "ALL PASSED");
process.exit(failures ? 1 : 0);
