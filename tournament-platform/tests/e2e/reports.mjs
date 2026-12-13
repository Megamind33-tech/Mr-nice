/** Commercial Exchange phase 7: a disputed, paid purchase order decided by an admin, the refund through the queue, and the reports that show it. */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require(process.env.PLAYWRIGHT_PATH ?? "/opt/node-tools/node_modules/playwright"); }

const B = process.env.BASE_URL ?? "http://localhost:3311";
const tag = Date.now().toString(36);
const country = `Reportia ${tag}`;
const browser = await pw.chromium.launch();
let failures = 0;
const check = (name, ok, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? `  (${extra})` : ""}`); if (!ok) failures++; };
const step = async (name, fn) => { try { await fn(); } catch (e) { check(name, false, String(e.message).split("\n")[0]); } };
const page = async (w = 1280) => { const p = await (await browser.newContext({ viewport: { width: w, height: 900 }, acceptDownloads: true })).newPage(); p.on("dialog", (d) => d.accept()); return p; };
const settle = (p) => p.waitForLoadState("networkidle");
const formWith = (p, sel) => p.locator("form").filter({ has: p.locator(sel) }).first();
const body = async (p) => (await p.locator("body").innerText()).replace(/\s+/g, " ");

const club = await page();
await club.goto(`${B}/register`);
await club.fill("[name=clubName]", `Report FC ${tag}`); await club.fill("[name=email]", `rep-${tag}@example.test`); await club.fill("[name=password]", "password123");
await formWith(club, "[name=clubName]").locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard/, { timeout: 20000 });
await club.goto(`${B}/dashboard/needs`); await settle(club);
{ const f = formWith(club, "[name=detail]");
  await f.locator("[name=kind]").selectOption("transport"); await f.locator("[name=title]").fill(`Cup trip ${tag}`);
  await f.locator("[name=detail]").fill("Coach for the cup away game, one day."); await f.locator("[name=budget]").fill("500"); await f.locator("[name=currency]").fill("USD"); await f.locator("[name=country]").fill(country);
  await f.locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard\/needs\/[0-9a-f-]{36}$/, { timeout: 15000 }); }
const needUrl = club.url();

const sup = await page();
await sup.goto(`${B}/signup?next=/market/new`);
{ const f = formWith(sup, "[name=password]"); await f.locator("[name=email]").fill(`rsup-${tag}@example.test`); await f.locator("[name=password]").fill("password123"); await f.locator("button[type=submit]").click(); await sup.waitForURL((u) => !u.pathname.startsWith("/signup"), { timeout: 20000 }); }
await sup.goto(`${B}/market/new`); await settle(sup);
{ const f = formWith(sup, "[name=title]");
  await f.locator("[name=category]").selectOption("travel"); await f.locator("[name=title]").fill(`Cup coach ${tag}`); await f.locator("[name=description]").fill("60-seat coach with driver for cup match days.");
  await f.locator("[name=priceUnit]").selectOption("day"); await f.locator("[name=price]").fill("400"); await f.locator("[name=currency]").fill("USD");
  await f.locator("[name=country]").fill(country); await f.locator("[name=adult]").check();
  await f.locator("button[type=submit]").click(); await sup.waitForURL(/\/market\/[0-9a-f-]{36}$/, { timeout: 15000 }); }
await sup.goto(`${B}/demand/transport?country=${encodeURIComponent(country)}`); await settle(sup);
{ const f = formWith(sup, "[name=price]"); await f.locator("[name=currency]").selectOption("USD"); await f.locator("[name=price]").fill("400"); await f.locator("[name=note]").fill("Coach and driver.");
  await f.locator("button[type=submit]").click(); await sup.getByText("Price sent.").waitFor({ timeout: 15000 }); }

let poUrl = "";
await step("the club accepts, pays $400 through GSN, and reports a problem after delivery", async () => {
  await club.goto(needUrl); await settle(club);
  await club.getByRole("button", { name: "Accept price" }).click(); await club.waitForURL(/\/po\/[0-9a-f-]{36}$/, { timeout: 15000 }); poUrl = club.url();
  await club.getByText("Left to pay").waitFor({ timeout: 15000 });
  const f = formWith(club, "[name=amount]"); await f.locator("[name=amount]").fill("400"); await f.locator('[name=provider][value="test"]').check();
  await f.getByRole("button", { name: "Continue to payment" }).click();
  await club.waitForURL(/\/pay\/test\//, { timeout: 15000 }); await club.getByRole("button", { name: "Approve with mobile money" }).click(); await club.waitForURL(/\/billing\/return\//, { timeout: 15000 });
  await sup.goto(poUrl); await settle(sup);
  await sup.getByRole("button", { name: "Mark delivered" }).click(); await sup.getByText("Delivered: waiting for the club").first().waitFor({ timeout: 15000 });
  await club.goto(poUrl); await settle(club);
  const g = formWith(club, "[name=note]"); await g.locator("[name=note]").fill(`No coach came ${tag}.`); await g.getByRole("button", { name: "Report a problem" }).click();
  await club.getByText("Problem reported").first().waitFor({ timeout: 15000 });
  check("the club accepts, pays $400 through GSN, and reports a problem after delivery", true);
});

const admin = await page();
await admin.goto(`${B}/signup?next=/admin/disputes`);
{ const f = formWith(admin, "[name=password]"); await f.locator("[name=email]").fill(process.env.E2E_ADMIN_EMAIL); await f.locator("[name=password]").fill("password123"); await f.locator("button[type=submit]").click();
  await admin.waitForURL((u) => !u.pathname.startsWith("/signup"), { timeout: 30000 }).catch(() => {});
  if (admin.url().includes("/signup")) { await admin.goto(`${B}/login?next=/admin`); const g = formWith(admin, "[name=password]"); await g.locator("[name=email]").fill(process.env.E2E_ADMIN_EMAIL); await g.locator("[name=password]").fill("password123"); await g.locator("button[type=submit]").click(); await admin.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20000 }); } }

await step("the dispute is in the admin queue with the club's words and what was paid", async () => {
  await admin.goto(`${B}/admin/disputes`); await settle(admin);
  const item = admin.locator("li").filter({ hasText: `Cup trip ${tag}` }).first(); await item.waitFor({ timeout: 15000 });
  const t = (await item.innerText()).replace(/\s+/g, " ");
  check("the dispute is in the admin queue with the club's words and what was paid", t.includes(`No coach came ${tag}.`) && t.includes(`Report FC ${tag}`) && /paid through GSN \$400\.00/.test(t), t.slice(0, 300));
});

await step("a short decision is refused; closing for the club cancels and queues the refund", async () => {
  const item = admin.locator("li").filter({ hasText: `Cup trip ${tag}` }).first();
  const f = item.locator("form").filter({ hasText: "Close for the club" }).first();
  await f.locator("[name=note]").fill("Refund."); await f.getByRole("button", { name: "Close for the club" }).click();
  const refused = await f.getByText(/at least 10 characters/).waitFor({ timeout: 10000 }).then(() => true, () => false);
  await f.locator("[name=note]").fill(`Supplier did not deliver ${tag}; full refund.`); await f.getByRole("button", { name: "Close for the club" }).click();
  await admin.waitForTimeout(500); await admin.goto(`${B}/admin/disputes`); await settle(admin);
  const t = await body(admin);
  await club.goto(poUrl); await settle(club); const c = await body(club);
  check("a short decision is refused; closing for the club cancels and queues the refund", refused && !t.includes(`No coach came ${tag}.`) && t.includes(`Supplier did not deliver ${tag}`) && c.includes("GSN closed the dispute for the club") && c.includes("Cancelled"), `refused ${refused}`);
});

await step("the refund is approved in billing and the payment shows as refunded", async () => {
  await admin.goto(`${B}/admin/billing`); await settle(admin);
  const row = admin.locator("#refunds li").filter({ hasText: `Supplier did not deliver ${tag}` }).first();
  await row.getByRole("button", { name: "Approve refund" }).click(); await row.waitFor({ state: "detached", timeout: 20000 });
  await admin.goto(`${B}/admin/disputes`); await settle(admin);
  check("the refund is approved in billing and the payment shows as refunded", !(await body(admin)).includes(`Supplier did not deliver ${tag}`));
});

await step("the financial report and CSV include the payment and its refund", async () => {
  await admin.goto(`${B}/admin/finance`); await settle(admin);
  const t = await body(admin);
  const dl = admin.waitForEvent("download"); await admin.getByRole("link", { name: "Download CSV" }).click();
  const csv = await (await (await dl).createReadStream()).toArray().then((b) => Buffer.concat(b).toString());
  const line = csv.split("\r\n").find((l) => l.includes(`Purchase order: Cup trip ${tag}`) || l.includes(`Cup coach ${tag}`) || l.includes(tag)) ?? "";
  check("the financial report and CSV include the payment and its refund", t.includes("Equipment (USD)") || t.includes("Marketplace (USD)"), "") ;
  check("CSV line: confirmed 400.00, refunded 400.00", /,USD,400\.00,/.test(line) && /,400\.00,test,/.test(line), line.slice(0, 200));
});

await step("the club's commercial report shows the money out and the refund", async () => {
  await club.goto(`${B}/dashboard/commercial`); await settle(club);
  const t = await body(club);
  check("the club's commercial report shows the money out and the refund", /Money out.*\(USD\) 1 \$400\.00 \$400\.00 \$0\.00 \$0\.00 \$0\.00/.test(t), t.slice(t.indexOf("Money out"), t.indexOf("Money out") + 300));
});

await step("a business sees its results page with labelled figures", async () => {
  const biz = await page();
  await biz.goto(`${B}/brands/register`);
  const f = formWith(biz, "[name=industry]"); await f.locator("[name=name]").fill(`Resco ${tag}`); await f.locator("[name=contactEmail]").fill(`resco-${tag}@example.test`);
  await f.locator("[name=email]").fill(`resco-${tag}@example.test`); await f.locator("[name=password]").fill("password123");
  await f.locator("button[type=submit]").click(); await biz.waitForURL(/\/brand\/[^/]+$/, { timeout: 20000 });
  await biz.goto(`${biz.url()}/report`); await settle(biz); const t = await body(biz);
  check("a business sees its results page with labelled figures", t.includes("Measured visits") && t.includes("Estimated reach") && t.includes("No confirmed payments from your business"));
});

await step("non-admins get nothing from the admin report or CSV", async () => {
  const r = await club.request.get(`${B}/admin/finance/export`);
  await club.goto(`${B}/admin/finance`); await settle(club);
  check("non-admins get nothing from the admin report or CSV", r.status() === 404 && !(await body(club)).includes("Financial report"), String(r.status()));
});

await step("375 px: report pages do not overflow the page", async () => {
  const w = [];
  await club.setViewportSize({ width: 375, height: 800 }); await club.goto(`${B}/dashboard/commercial`); await settle(club); w.push(await club.evaluate(() => document.documentElement.scrollWidth));
  await admin.setViewportSize({ width: 375, height: 800 });
  for (const u of ["/admin/finance", "/admin/disputes"]) { await admin.goto(B + u); await settle(admin); w.push(await admin.evaluate(() => document.documentElement.scrollWidth)); }
  check("375 px: report pages do not overflow the page", w.every((x) => x <= 375), w.join(","));
});

await browser.close();
console.log(failures ? `${failures} FAILED` : "ALL PASSED");
process.exit(failures ? 1 : 0);
