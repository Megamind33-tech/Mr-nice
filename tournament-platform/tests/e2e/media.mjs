/** Media earnings: fans support a match video and an adult player channel through GSN; creators keep 90%. Run with run-media.sh (it picks a seeded video and its owner). */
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
await club.fill("[name=clubName]", `Media FC ${tag}`); await club.fill("[name=email]", `mediafc-${tag}@example.test`); await club.fill("[name=password]", "password123");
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

const VIDEO = process.env.E2E_VIDEO_ID, OWNER = process.env.E2E_VIDEO_OWNER;
const pay = async (p) => {
  const f = formWith(p, "[name=adult]");
  await f.locator('input[name=amount][value="50"]').check({ force: true }); await f.locator('[name=provider][value="test"]').check(); await f.locator("[name=adult]").check();
  await f.getByRole("button", { name: "Send support" }).click();
  await p.waitForURL(/\/pay\/test\//, { timeout: 15000 }); await p.getByRole("button", { name: "Approve with mobile money" }).click(); await p.waitForURL(/\/billing\/return\//, { timeout: 15000 });
};

const fan = await phone();
await step("a fan supports a club's match video; the club sees 90% owed after GSN's 10%", async () => {
  await signup(fan, `mediafan-${tag}@example.test`, "/me");
  await fan.goto(`${B}/watch/${VIDEO}`); await settle(fan);
  const t = await body(fan);
  const said = /keeps 90% of what you give/.test(t);
  await pay(fan);
  const owner = await phone(); await owner.goto(`${B}/login?next=/dashboard/earnings`);
  const f = formWith(owner, "[name=password]"); await f.locator("[name=email]").fill(OWNER); await f.locator("[name=password]").fill("password123"); await f.locator("button[type=submit]").click();
  await owner.waitForURL((u) => new URL(u).pathname === "/dashboard/earnings", { timeout: 30000 }); await settle(owner);
  const e = await body(owner);
  // A 50.00 gift: GSN share 5.00, owed 45.00 less the test provider's fee (none in test mode).
  check("the watch page promises 90%; after payment the club's earnings show 50.00 given, 5.00 GSN share, 45.00 owed, by video", said && /Fans gave \$?50\.00/.test(e) && /GSN share \(10%\) \$?5\.00/.test(e) && /Owed to you \$?45\.00/.test(e), e.slice(e.indexOf("Fan support"), e.indexOf("Fan support") + 400));
  await owner.context().close();
});

await step("a fan supports an adult player's channel; a 15-year-old's channel has no support box", async () => {
  const ada = await addAndClaim(`Ada ${tag}`, "1998-03-01");
  const kid = await addAndClaim(`Kid ${tag}`, "2011-03-01");
  const id = async (p) => { await p.goto(`${B}/player/channel`); await settle(p); return (await p.locator('a[href^="/players/"]').first().getAttribute("href")).split("/").pop(); };
  const adaId = await id(ada), kidId = await id(kid);
  await fan.goto(`${B}/players/${kidId}`); await settle(fan); const kidBox = (await body(fan)).includes(`Support Kid ${tag}`);
  await fan.goto(`${B}/players/${adaId}`); await settle(fan); await pay(fan);
  await ada.goto(`${B}/player/earnings`); await settle(ada); const e = await body(ada);
  check("the adult player gets 45.00 owed from a 50.00 gift; the minor has no support box", !kidBox && /Owed to you \$?45\.00/.test(e), `kid box ${kidBox}`);
});

await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
