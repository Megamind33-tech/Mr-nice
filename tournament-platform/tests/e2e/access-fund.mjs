/** Player Access Fund (master prompt section 4): a player asks privately, donors give, an admin grants a plan from the fund. Run with run-fund.sh. */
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

const club = await phone();
await club.goto(`${B}/register`);
await club.fill("[name=clubName]", `Fund FC ${tag}`); await club.fill("[name=email]", `fundfc-${tag}@example.test`); await club.fill("[name=password]", "password123");
await formWith(club, "[name=clubName]").locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard/, { timeout: 20000 });
async function addAndClaim(name, dob) {
  await club.goto(`${B}/dashboard/squad`); const f = formWith(club, "[name=dateOfBirth]");
  await f.locator("[name=name]").fill(name); await f.locator("[name=position]").selectOption({ index: 1 }); await f.locator("[name=dateOfBirth]").fill(dob);
  await f.evaluate((form) => form.requestSubmit()); await club.locator("tr").filter({ hasText: name }).first().waitFor({ timeout: 15000 });
  at = `invite ${name}`; const row = club.locator("tr").filter({ hasText: name }).first();
  await row.getByRole("button", { name: "Invite to claim" }).click();
  const url = (await row.locator("input[readonly]").inputValue()).replace(/^https?:\/\/[^/]+/, B);
  at = `claim ${name}`; const p = await phone(); await signup(p, `${name.split(" ")[0].toLowerCase()}-${tag}@example.test`, "/me");
  await p.goto(url); await settle(p); await p.getByRole("button", { name: "This is me: claim my profile" }).click(); await p.waitForURL(/\/me/, { timeout: 20000 });
  return p;
}


const admin = await phone();
await signup(admin, process.env.E2E_ADMIN_EMAIL, "/admin");
const reason = `I train every day but my family cannot pay this month ${tag}`;
let ben;

await step("a player asks the fund privately; the request waits for an admin", async () => {
  at = "claim"; ben = await addAndClaim(`Ben ${tag}`, "2008-05-04");
  at = "ask"; await ben.goto(`${B}/player/access-fund`); await settle(ben);
  const f = formWith(ben, "[name=reason]");
  await f.locator("[name=plan]").selectOption("player_pro"); await f.locator("[name=months]").selectOption("3"); await f.locator("[name=reason]").fill(reason);
  await f.locator("button[type=submit]").click(); await ben.getByText("Waiting for a decision").first().waitFor({ timeout: 15000 });
  check("a player (under 18 too) asks the fund for Player Pro; it waits for a decision", (await body(ben)).includes("Player Pro, 3 months"));
});

await step("the admin cannot grant more than the fund holds", async () => {
  await admin.goto(`${B}/admin/access-fund`); await settle(admin);
  const t = await body(admin);
  await admin.getByRole("button", { name: /^Approve/ }).first().click(); await admin.getByText(/does not hold enough/).first().waitFor({ timeout: 10000 });
  check("the admin sees the reason; approving with an empty fund is refused", t.includes(reason) && /In the fund (ZMW|K) ?0(\.00)?/.test(t), t.slice(0, 300));
});

await step("a donor gives through the provider; the fund counts it only once confirmed", async () => {
  const donor = await phone(); await signup(donor, `donor-${tag}@example.test`, "/access-fund");
  await settle(donor);
  const f = formWith(donor, "[name=amount]");
  await f.locator("[name=amount]").fill("200"); await f.locator('[name=provider][value="test"]').check(); await f.getByRole("button", { name: "Give" }).click();
  await donor.waitForURL(/\/pay\/test\//, { timeout: 15000 });
  at = "before confirm"; const before = await (await phone()).goto(`${B}/access-fund`).then((r) => r.text());
  await donor.getByRole("button", { name: "Approve with mobile money" }).click(); await donor.waitForURL(/\/billing\/return\//, { timeout: 15000 });
  await donor.goto(`${B}/access-fund`); await settle(donor);
  const t = await body(donor);
  check("a gift counts only after the provider confirms it; the public page shows totals, not names or reasons", !/200\.00/.test(before) && /200(\.00)?/.test(t) && !t.includes(reason) && !t.includes(`Ben ${tag}`), t.slice(0, 300));
  await donor.context().close();
});

await step("the admin grants the plan from the fund; the player has Player Pro and pays nothing", async () => {
  await admin.goto(`${B}/admin/access-fund`); await settle(admin);
  await admin.getByRole("button", { name: /^Approve/ }).first().click(); at = "approve"; await admin.getByText("No requests are waiting").first().waitFor({ timeout: 15000 });
  await admin.goto(`${B}/admin/access-fund`); await settle(admin);
  const a = await body(admin);
  await ben.goto(`${B}/player/access-fund`); await settle(ben);
  const b = await body(ben);
  await ben.goto(`${B}/billing`); await settle(ben);
  const bill = await body(ben);
  check("approving draws K180 from the fund, leaves K20, and turns Player Pro on for 3 months", /In the fund (ZMW|K) ?20\.00/.test(a) && /Approved · (ZMW|K) ?180\.00/.test(a) && b.includes("Your plan runs until") && bill.includes("Player Pro"), a.slice(0, 300));
});

await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
