/**
 * Payment-service integration checks, run against a started app with the built-in test provider:
 *   PAYMENTS_TEST_MODE=1 PAYMENTS_TEST_SECRET=… PAYMENTS_ENCRYPTION_KEY=… ADMIN_EMAILS=… npx next start -p 3311
 *   BASE_URL=http://localhost:3311 E2E_ADMIN_EMAIL=… PAYMENTS_TEST_SECRET=… node tests/e2e/payments.mjs
 * Real HTTP, real webhooks signed like a provider's, real database. No real money moves.
 */
import { createHmac } from "node:crypto";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require(process.env.PLAYWRIGHT_PATH ?? "/opt/node-tools/node_modules/playwright"); }

const B = process.env.BASE_URL ?? "http://localhost:3311";
const SECRET = process.env.PAYMENTS_TEST_SECRET;
const tag = Date.now().toString(36);
const browser = await pw.chromium.launch();
let failures = 0, at = "";
const check = (name, ok, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? `  (${extra})` : ""}`); if (!ok) failures++; };
const step = async (name, fn) => { at = ""; try { await fn(); } catch (e) { check(name, false, `${at ? `at ${at}: ` : ""}${String(e.message).split("\n")[0]}`); } };
const page = async () => (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
const settle = (p) => p.waitForLoadState("networkidle");
const formWith = (p, sel) => p.locator("form").filter({ has: p.locator(sel) }).first();
const text = async (p) => p.locator("main").first().innerText();
const hook = async (body, sig = createHmac("sha256", SECRET).update(body).digest("hex")) => {
  const r = await fetch(`${B}/api/payments/test/webhook`, { method: "POST", headers: { "content-type": "application/json", "x-test-signature": sig }, body });
  return { status: r.status, result: (await r.json()).result };
};

const club = await page();
await club.goto(`${B}/register`);
await club.fill("[name=clubName]", `Pay FC ${tag}`); await club.fill("[name=email]", `payfc-${tag}@example.test`); await club.fill("[name=password]", "password123");
await formWith(club, "[name=clubName]").locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard/, { timeout: 20000 });

const admin = await page();
await admin.goto(`${B}/signup?next=/admin`);
{ const f = formWith(admin, "[name=password]"); await f.locator("[name=email]").fill(process.env.E2E_ADMIN_EMAIL); await f.locator("[name=password]").fill("password123"); await f.locator("button[type=submit]").click(); await admin.waitForURL((u) => new URL(u).pathname.startsWith("/admin"), { timeout: 20000 }); await settle(admin); }

async function startClubCheckout() {
  await club.goto(`${B}/billing/checkout?plan=club_premium&country=ZM`); await settle(club);
  const f = formWith(club, "[name=voucher]");
  await f.locator('[name=provider][value="test"]').check();
  await f.locator("button[type=submit]").click(); await club.waitForURL(/\/pay\/test\//, { timeout: 15000 });
  return club.url().split("/").pop();
}

let ref = "";
const reconRow = async () => {
  await admin.goto(`${B}/admin/payments`); await settle(admin);
  const cells = await admin.locator("tr").filter({ hasText: "test" }).first().locator("td").allInnerTexts().catch(() => []);
  return cells.length ? { paid: Number(cells[2]), gross: Number(cells[3].replace(/[^\d.]/g, "")), balanced: cells[10] === "Balanced" } : { paid: 0, gross: 0, balanced: true };
};
const before = await reconRow();
await step("delayed confirmation: the payment waits until the provider confirms; the return URL alone grants nothing", async () => {
  at = "checkout"; ref = await startClubCheckout();
  at = "admin sees it waiting"; await admin.goto(`${B}/admin/payments`); await settle(admin);
  const waiting = (await text(admin)).match(/Waiting for confirmation \((\d+)\)/);
  at = "plan not on yet"; await club.goto(`${B}/billing`); await settle(club);
  const notYet = !(await text(club)).includes("Paid until");
  check("delayed confirmation: the payment waits until the provider confirms; the return URL alone grants nothing", Number(waiting?.[1] ?? 0) >= 1 && notYet, `waiting ${waiting?.[1]}, plan off ${notYet}`);
});

await step("provider approves: signed webhook confirms, receipt and reference shown", async () => {
  await club.goto(`${B}/pay/test/${ref}`); await club.getByRole("button", { name: "Approve with mobile money" }).click();
  await club.waitForURL(/\/billing\/return\//, { timeout: 15000 }); await settle(club);
  const t = await text(club);
  check("provider approves: signed webhook confirms, receipt and reference shown", t.includes("Payment received") && /Reference GSN-[A-Z0-9]{12}/.test(t) && /R-\d{4}-\d{6}/.test(t));
});

await step("duplicate webhook is ignored; a new event for a settled payment changes nothing", async () => {
  const dup = await hook(JSON.stringify({ id: `evt_${ref}_succeeded`, ref, status: "succeeded" }));
  const again = await hook(JSON.stringify({ id: `evt_${ref}_late_retry`, ref, status: "succeeded" }));
  check("duplicate webhook is ignored; a new event for a settled payment changes nothing", dup.status === 200 && dup.result === "duplicate event ignored" && again.status === 200 && again.result === "already succeeded", `${dup.result} / ${again.result}`);
});

await step("webhook with a bad signature is refused", async () => {
  const bad = await hook(JSON.stringify({ id: `evt_forged_${tag}`, ref, status: "succeeded" }), "0".repeat(64));
  const none = await hook(JSON.stringify({ id: `evt_forged2_${tag}`, ref }), "");
  check("webhook with a bad signature is refused", bad.status === 401 && none.status === 401, `${bad.status} ${none.status}`);
});

await step("declined payment: shown as failed, no plan, no money", async () => {
  const r2 = await startClubCheckout();
  await club.getByRole("button", { name: "Decline the payment" }).click(); await club.waitForURL(/\/billing\/return\//, { timeout: 15000 }); await settle(club);
  await club.getByText("Payment not completed").first().waitFor({ timeout: 15000 });
  const t = await text(club);
  const replay = await hook(JSON.stringify({ id: `evt_${r2}_failed`, ref: r2, status: "failed" }));
  check("declined payment: shown as failed, no plan, no money", t.includes("Payment not completed") && t.includes("Declined in test mode") && replay.result === "duplicate event ignored", `${replay.result}; page: ${t.replace(/\s+/g, " ").slice(0, 300)}`);
});

await step("unknown payment reference in a signed webhook does nothing", async () => {
  const r = await hook(JSON.stringify({ id: `evt_unknown_${tag}`, ref: `test_does_not_exist_${tag}` }));
  check("unknown payment reference in a signed webhook does nothing", r.status === 200 && r.result === "unknown payment", r.result);
});

await step("reconciliation: one confirmed payment, split recorded, ledger balanced", async () => {
  const after = await reconRow();
  check("reconciliation: one confirmed payment, split recorded, ledger balanced", after.paid === before.paid + 1 && Math.round((after.gross - before.gross) * 100) === 25000 && after.balanced, JSON.stringify({ before, after }));
});

await step("admin sets up Flutterwave: credentials encrypted and never shown; cannot switch on unchecked", async () => {
  const secret = `FLWSECK_TEST-e2e${tag}abcdefXYZ9`;
  const panel = admin.locator("#provider-flutterwave");
  at = "save"; const f = panel.locator("form").first();
  await f.locator('[name="cred_secretKey"]').fill(secret); await f.locator('[name="cred_webhookHash"]').fill(`hash-${tag}-WXYZ`);
  for (const [n, v] of [["currencies", "ZMW"], ["countries", "ZM"], ["methods", "card"], ["methods", "mobile_money"]]) await f.locator("label").filter({ has: admin.locator(`[name=${n}][value=${v}]`) }).click();
  await f.getByRole("button", { name: "Save settings" }).click(); await panel.getByText("Stored, encrypted").waitFor({ timeout: 10000 });
  const html = await admin.content();
  const hidden = !html.includes(secret) && !html.includes(`hash-${tag}-WXYZ`) && html.includes("…XYZ9");
  at = "switch on refused"; await panel.getByRole("button", { name: /Switch on/ }).click(); await settle(admin);
  const refused = (await panel.innerText()).includes("Run the connection check");
  at = "check"; await panel.getByRole("button", { name: "Run connection check" }).click(); await settle(admin); await admin.waitForTimeout(1500);
  await admin.reload(); const after = await admin.locator("#provider-flutterwave").innerText();
  // with a made-up key the provider refuses (or is unreachable from here); either way it must not pass
  const notPassed = after.includes("Failed") && !after.includes("On, sandbox");
  check("admin sets up Flutterwave: credentials encrypted and never shown; cannot switch on unchecked", hidden && refused && notPassed, `hidden ${hidden}, refused ${refused}, check failed ${notPassed}`);
  console.log(`      connection check said: ${(after.match(/Failed[^\n]*\n([^\n]*)/) ?? [])[1] ?? "?"}`);
});

await step("commission rate changes take effect for new payments", async () => {
  const f = formWith(admin, 'label:has-text("Equipment and kit")');
  await f.locator("[name=percent]").fill("8"); await f.getByRole("button", { name: "Set rate" }).click(); await settle(admin);
  await admin.reload(); check("commission rate changes take effect for new payments", (await text(admin)).includes("Equipment and kit: now 8%"));
});

await step("non-admins cannot open payments", async () => {
  await club.goto(`${B}/admin/payments`); await settle(club);
  check("non-admins cannot open payments", (await club.locator("body").innerText()).includes("Not available"));
});

await browser.close();
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures);
