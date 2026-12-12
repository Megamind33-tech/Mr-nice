/** Campaign milestones, news and spending reports (master prompt section 7), against a started app (see run-camp.sh). */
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

const club = await phone();
await club.goto(`${B}/register`);
await club.fill("[name=clubName]", `Fund FC ${tag}`); await club.fill("[name=email]", `fundfc-${tag}@example.test`); await club.fill("[name=password]", "password123");
await formWith(club, "[name=clubName]").locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard/, { timeout: 20000 });
let slug = "", campUrl = "";

await step("club starts a campaign with steps", async () => {
  at = "create"; await club.goto(`${B}/dashboard/site/giving`); await settle(club);
  const f = formWith(club, "[name=goal]");
  await f.locator("[name=title]").fill(`Pitch ${tag}`); await f.locator("[name=category]").selectOption("infrastructure"); await f.locator("[name=goal]").fill("1000");
  await f.locator("[name=description]").fill("New goalposts and fencing for the home ground.");
  await f.locator("button[type=submit]").click(); await club.getByRole("link", { name: `Pitch ${tag}` }).waitFor({ timeout: 10000 });
  slug = (await club.locator('a[href^="/clubs/"]').first().getAttribute("href")).split("/")[2];
  await club.getByRole("link", { name: `Pitch ${tag}` }).click(); await club.waitForURL(/\/dashboard\/campaigns\//); await settle(club); campUrl = club.url();
  at = "steps";
  for (const [t, a] of [["Goalposts", "300"], ["Fencing", "800"]]) {
    const s = formWith(club, "[name=target]"); await s.locator("[name=title]").fill(t); await s.locator("[name=target]").fill(a); await s.locator("button[type=submit]").click();
    await club.getByText(t, { exact: true }).waitFor({ timeout: 10000 });
  }
  const s = formWith(club, "[name=target]"); await s.locator("[name=title]").fill("Too far"); await s.locator("[name=target]").fill("2000"); await s.locator("button[type=submit]").click();
  await club.getByText("cannot need more than the campaign's goal").waitFor({ timeout: 10000 });
  check("club starts an infrastructure campaign with two steps; a step past the goal is refused", (await body(club)).includes("Pitch, buildings and facilities"));
});

const fan = await phone();
await step("signed-in fan gives; club marks it paid", async () => {
  at = "fan signup"; await fan.goto(`${B}/signup?next=/me`);
  { const f = formWith(fan, "[name=password]"); await f.locator("[name=email]").fill(`giver-${tag}@example.test`); await f.locator("[name=password]").fill("password123"); await f.locator("button[type=submit]").click(); await fan.waitForURL((u) => new URL(u).pathname === "/me", { timeout: 40000 }); }
  at = "give"; await fan.goto(`${B}/clubs/${slug}/support`); await settle(fan);
  const sec = fan.locator("section").filter({ hasText: `Pitch ${tag}` }).first();
  await sec.locator("[name=amount]").fill("500"); await sec.locator("[name=name]").fill("Grace Giver"); await sec.locator("[name=email]").fill(`giver-${tag}@example.test`);
  await sec.getByRole("button", { name: "Give" }).click(); await fan.waitForURL(/\/order\//, { timeout: 15000 });
  at = "mark paid"; await club.goto(`${B}/dashboard/site/orders`); await settle(club);
  await club.locator("li").filter({ hasText: `Pitch ${tag}` }).first().getByRole("button", { name: "Mark paid" }).click(); await settle(club);
  await club.goto(campUrl); await settle(club);
  const t = await body(club);
  check("a paid donation counts as raised; the first step shows the money is there", /Raised \S*500(\.00)?\b/.test(t) && t.includes("Money raised") && t.includes("Raising now"), t.slice(0, 300));
});

await step("spending can never be more than what came in", async () => {
  const f = formWith(club, "[name=amount]");
  await f.locator("[name=amount]").fill("600"); await f.locator("[name=body]").fill("Goalposts from the welder"); await f.locator("button[type=submit]").click();
  await club.getByText("more than the donations received").waitFor({ timeout: 10000 });
  await f.locator("[name=amount]").fill("250"); await f.locator("button[type=submit]").click();
  await club.getByText(/Spent \S*250(\.00)?/).first().waitFor({ timeout: 10000 });
  const t = await body(club);
  check("spending more than received is refused; a real spend is recorded and cannot be removed", /Not yet spent \S*250(\.00)?/.test(t) && (await club.locator("li").filter({ hasText: "Goalposts from the welder" }).getByRole("button", { name: "Remove" }).count()) === 0);
});

await step("club marks a step done", async () => {
  const li = club.locator("li").filter({ hasText: "Goalposts" }).filter({ hasText: "Money raised" }).first();
  await li.getByText("Mark done").click();
  await li.locator("[name=note]").fill("Goalposts are up at the home ground."); await li.getByRole("button", { name: "Tell donors it is done" }).click();
  await club.getByText("Goalposts are up at the home ground.").first().waitFor({ timeout: 10000 });
  check("club marks a funded step done with a note", true);
});

await step("public page shows steps, spending and news; donor is told", async () => {
  await fan.goto(`${B}/clubs/${slug}/support`); await settle(fan);
  const t = await body(fan);
  const wide = await fan.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  check("public page shows the steps, what was spent and the receipts list, on a phone without sideways scroll",
    t.includes("Goalposts are up at the home ground.") && /Spent so far: \S*250(\.00)? of \S*500(\.00)?/.test(t) && /spent \S*250(\.00)?/i.test(t) && t.includes("Fencing") && !wide, wide ? "overflow" : "");
  await fan.goto(`${B}/notifications`); await settle(fan);
  const n = await body(fan);
  check("the signed-in donor is notified of spending and the finished step", n.includes(`reported spending on Pitch ${tag}`) && n.includes("is done"));
});

await step("a campaign that took money cannot be deleted", async () => {
  await club.goto(`${B}/dashboard/site/giving`); await settle(club);
  const row = club.locator("div").filter({ hasText: `Pitch ${tag}` }).filter({ hasText: "spent" }).last();
  check("a campaign that took money has no Remove button", (await row.getByRole("button", { name: "Remove" }).count()) === 0);
});

await browser.close();
console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
