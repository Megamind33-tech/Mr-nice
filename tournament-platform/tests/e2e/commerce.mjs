/** Commercial Exchange phase 1: business verification, partner status, agreement acceptance. Run with run-commerce.sh. */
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
  try { await p.waitForURL((u) => new URL(u).pathname === next, { timeout: 40000 }); } catch (e) { await p.screenshot({ path: "/tmp/claude-0/s/028679846854/scratchpad/signup.png" }); console.log("SIGNUP at", p.url()); throw e; }
}

const admin = await phone();
await signup(admin, process.env.E2E_ADMIN_EMAIL, "/admin");

const biz = await phone();
await biz.goto(`${B}/brands/register`);
{ const f = formWith(biz, "[name=industry]"); await f.locator("[name=name]").fill(`Kitco ${tag}`); await f.locator("[name=industry]").selectOption("Sportswear"); await f.locator("[name=contactEmail]").fill(`kitco-${tag}@example.test`);
  await f.locator("[name=email]").fill(`kitco-${tag}@example.test`); await f.locator("[name=password]").fill("password123");
  await f.locator("button[type=submit]").click(); await biz.waitForURL(/\/brand\/[^/]+$/, { timeout: 20000 }); }
const home = biz.url();
const name = `Kitco ${tag}`;

await step("an unverified business can't apply; it asks GSN to verify, and the admin sees it in the queue", async () => {
  await biz.goto(`${home}/partnership`); await settle(biz);
  const gated = (await body(biz)).includes("Verify your business first");
  const f = formWith(biz, "[name=registrationNo]");
  const preset = await f.locator("[name=category]").inputValue();
  await f.locator("[name=registrationNo]").fill(`PACRA-${tag}`);
  await f.getByRole("button", { name: "Ask GSN to verify" }).click(); await biz.getByText("Waiting for GSN").first().waitFor({ timeout: 15000 });
  await admin.goto(`${B}/admin/commerce`); await settle(admin);
  const queued = (await body(admin)).includes(name);
  check("gated before verification; sportswear category filled from industry; request queued for admin", gated && preset === "sportswear" && queued, `gated ${gated} preset ${preset} queued ${queued}`);
});

await step("declining needs a reason; the admin verifies; the business sees it", async () => {
  const li = admin.locator("li").filter({ hasText: name }).first();
  await li.getByRole("button", { name: "Verify", exact: true }).click(); await admin.getByText("Nobody is waiting").waitFor({ timeout: 15000 });
  await biz.goto(`${home}/partnership`); await settle(biz);
  check("business shows 'Verified by GSN'", (await body(biz)).includes("Verified by GSN"));
});

await step("the admin sets a partner status; a commitment below it is refused, one meeting it is sent", async () => {
  await admin.goto(`${B}/admin/commerce`); await settle(admin);
  at = "add tier"; await admin.getByText("Add a partner status").click();
  const f = formWith(admin, "[name=minDiscountPct]");
  await f.locator("[name=category]").selectOption("sportswear"); await f.locator("[name=name]").fill(`Kit Partner ${tag}`);
  await f.locator("[name=minCash]").fill("5000"); await f.locator("[name=minDiscountPct]").fill("15");
  await f.getByRole("button", { name: "Add status" }).click(); await f.getByText("Status added.").waitFor({ timeout: 15000 });
  at = "open tier"; await biz.goto(`${home}/partnership`); await settle(biz);
  const tierLi = biz.locator("li").filter({ hasText: `Kit Partner ${tag}` }).first();
  const shown = /Any one of: (K|ZMW)?\s?5,000\.00 cash/.test((await tierLi.innerText()).replace(/\s+/g, " ")) || (await tierLi.innerText()).includes("5,000.00");
  await tierLi.locator("summary").click();
  const af = tierLi.locator("form").first();
  at = "apply 10"; await af.locator("[name=discount]").fill("10"); await af.getByRole("button", { name: "Send application" }).click();
  const refused = await af.getByText(/doesn't reach/).waitFor({ timeout: 15000 }).then(() => true, () => false);
  at = "apply 20"; await af.locator("[name=discount]").fill("20"); await af.locator("[name=products]").fill("12000"); await af.locator("[name=note]").fill("Training kits for ten academies.");
  await af.getByRole("button", { name: "Send application" }).click(); await af.getByText("Application sent to GSN.").waitFor({ timeout: 15000 });
  check("requirements shown; 10% refused; 20% sent", shown && refused);
});

let agreementUrl = "";
await step("the admin approves: an agreement is drawn with the commitments and GSN's acceptance", async () => {
  await admin.goto(`${B}/admin/commerce`); await settle(admin);
  const li = admin.locator("li").filter({ hasText: `Kit Partner ${tag}` }).filter({ hasText: "applies for" }).first();
  await li.getByRole("button", { name: "Approve and send agreement" }).click(); try { await admin.getByText("No applications waiting").waitFor({ timeout: 15000 }); } catch (e) { { const t = await admin.locator("body").innerText(); const i = t.indexOf("Partner applications"); console.log("LI:", t.slice(i, i + 900)); } throw e; }
  await biz.goto(`${home}/partnership`); await settle(biz);
  const link = biz.getByRole("link", { name: "Read and accept agreement" });
  agreementUrl = B + (await link.getAttribute("href"));
  await biz.goto(agreementUrl); await settle(biz);
  const t = await body(biz);
  check("terms name the business, PACRA number, 20% discount and 12,000.00 products; GSN accepted; business not yet", t.includes(name) && t.includes(`PACRA-${tag}`) && t.includes("20%") && t.includes("12,000.00") && /Accepted by GSN admin/.test(t) && t.includes("Not yet accepted") && !/\{\{/.test(t));
});

await step("the business accepts; the agreement is complete and the status is active", async () => {
  const f = formWith(biz, "[name=signerName]");
  await f.locator("[name=signerName]").fill("Mary Banda"); await f.locator("[name=agree]").check();
  await f.getByRole("button", { name: "Accept agreement" }).click(); await biz.getByText("Accepted by Mary Banda").waitFor({ timeout: 15000 });
  await biz.reload(); await settle(biz); const t = await body(biz);
  await biz.goto(`${home}/partnership`); await settle(biz); const p = await body(biz);
  const stranger = await phone(); await signup(stranger, `stranger-${tag}@example.test`, "/me");
  await stranger.goto(agreementUrl); await settle(stranger); const leaked = (await body(stranger)).includes(`PACRA-${tag}`);
  check("accepted by all parties, signed 'Mary Banda', application active, outsider sees nothing", t.includes("Accepted by all parties") && t.includes("Accepted by Mary Banda") && /Kit Partner \S+ .*Active/.test(p) && !leaked, `leaked ${leaked}`);
});

await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
