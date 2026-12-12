/** Player experiences (master prompt section 10): adults only, ask -> accept -> pay through GSN -> done. Run with run-exp.sh. */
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
await club.fill("[name=clubName]", `Exp FC ${tag}`); await club.fill("[name=email]", `expfc-${tag}@example.test`); await club.fill("[name=password]", "password123");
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

let ada, kid, offerUrl = "", playerId = "";
await step("an adult player offers a meet-and-greet; it shows on the channel", async () => {
  at = "claim"; ada = await addAndClaim(`Ada ${tag}`, "1998-03-01");
  at = "offer"; await ada.goto(`${B}/player/experiences`); await settle(ada);
  const f = formWith(ada, "[name=kind]");
  await f.locator("[name=kind]").selectOption("meet_greet"); await f.locator("[name=title]").fill(`Meet Ada ${tag}`);
  await f.locator("[name=description]").fill("Photos and a chat after Saturday training."); await f.locator("[name=price]").fill("150");
  await f.locator("[name=duration]").fill("30"); await f.locator("[name=place]").fill("Club ground");
  await f.locator("button[type=submit]").click(); await ada.getByText(`Meet Ada ${tag}`).first().waitFor({ timeout: 10000 });
  const split = (await body(ada)).includes("You get 80%");
  at = "channel"; playerId = (await ada.locator('a[href^="/players/"]').first().getAttribute("href")).split("/").pop();
  const fan = await phone(); await fan.goto(`${B}/players/${playerId}`); await settle(fan);
  offerUrl = await fan.locator('a[href^="/experiences/"]').first().getAttribute("href");
  check("an adult player offers a meet-and-greet; the 80/20 split is shown; it appears on the channel", split && (await body(fan)).includes(`Meet Ada ${tag}`) && Boolean(offerUrl));
  await fan.context().close();
});

const fan = await phone();
await step("fan asks; nothing to pay until the player accepts", async () => {
  await signup(fan, `booker-${tag}@example.test`, "/me");
  await fan.goto(`${B}${offerUrl}`); await settle(fan);
  const f = formWith(fan, "[name=preferred]");
  await f.locator("[name=preferred]").fill(new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 16));
  await f.locator("[name=message]").fill("For my son's birthday photo.");
  await f.locator("[name=adult]").check(); await f.locator("button[type=submit]").click();
  await fan.waitForURL(/\/me\/experiences/, { timeout: 15000 }); await fan.getByText("Waiting for the player").first().waitFor({ timeout: 15000 });
  const t = await body(fan);
  check("fan asks to book; it waits for the player and there is no Pay button yet", t.includes("Waiting for the player") && !(await fan.getByRole("button", { name: /^Pay / }).count()), t.slice(0, 400));
});

await step("player accepts; fan pays through the provider; booking is paid", async () => {
  at = "accept"; await ada.goto(`${B}/player/experiences`); await settle(ada);
  const contactHidden = !(await body(ada)).includes(`booker-${tag}@example.test`);
  await ada.getByRole("button", { name: "Accept and ask the fan to pay" }).click(); await ada.getByText("Accepted: waiting for payment").first().waitFor({ timeout: 10000 });
  at = "pay"; await fan.goto(`${B}/me/experiences`); await settle(fan);
  await fan.locator('[name=provider][value="test"]').check(); await fan.getByRole("button", { name: /^Pay / }).click();
  await fan.waitForURL(/\/pay\/test\//, { timeout: 15000 }); await fan.getByRole("button", { name: "Approve with mobile money" }).click();
  await fan.waitForURL(/\/billing\/return\//, { timeout: 15000 });
  await fan.goto(`${B}/me/experiences`); await settle(fan);
  const paid = (await body(fan)).includes("Paid: booked");
  await ada.goto(`${B}/player/experiences`); await settle(ada);
  const contactShown = (await body(ada)).includes(`booker-${tag}@example.test`);
  check("player accepts; the fan pays through the provider; only then is it booked and the fan's contact shown", contactHidden && paid && contactShown, `hidden before ${contactHidden}, paid ${paid}, shown after ${contactShown}`);
});

await step("player marks it done", async () => {
  ada.once("dialog", (d) => d.accept());
  await ada.getByRole("button", { name: "Mark done" }).click();
  await ada.getByText("Done").first().waitFor({ timeout: 10000 });
  await fan.goto(`${B}/me/experiences`); await settle(fan);
  check("player marks the booking done and the fan sees it", (await body(fan)).includes("Done"));
});

await step("players under 18 cannot offer experiences", async () => {
  at = "kid"; try { kid = await addAndClaim(`Kid ${tag}`, `${new Date().getFullYear() - 15}-01-01`); } catch (e) { await club.screenshot({ path: "/tmp/claude-0/s/028679846854/scratchpad/kid.png", fullPage: true }); throw e; }
  await kid.goto(`${B}/player/experiences`); await settle(kid);
  const t = await body(kid);
  check("a 15-year-old player sees that experiences are for 18 and over, with no form", t.includes("aged 18 and over") && !(await kid.locator("[name=price]").count()));
});

await browser.close();
console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
