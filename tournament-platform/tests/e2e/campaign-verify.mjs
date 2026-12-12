/** Association verification of campaigns: a member club asks, the association verifies, donors see the mark; withdrawing removes it. Run with run-ver.sh. */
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
async function press(p, scope, name) { await scope.getByRole("button", { name, exact: true }).first().click(); await settle(p); }
const iso = (d) => d.toISOString().slice(0, 10);

const club = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
await club.goto(`${B}/register`);
await club.fill("[name=clubName]", `Verify FC ${tag}`); await club.fill("[name=email]", `verfc-${tag}@example.test`); await club.fill("[name=password]", "password123");
await formWith(club, "[name=clubName]").locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard/, { timeout: 20000 });
let slug = "", campUrl = "", orgBase = "";

await step("club starts a campaign; with no association yet it cannot ask", async () => {
  await club.goto(`${B}/dashboard/site/giving`); await settle(club);
  const f = formWith(club, "[name=goal]");
  await f.locator("[name=title]").fill(`Floodlights ${tag}`); await f.locator("[name=category]").selectOption("infrastructure"); await f.locator("[name=goal]").fill("5000");
  await f.locator("[name=description]").fill("Floodlights so the youth teams can train after school.");
  await f.locator("button[type=submit]").click(); await club.getByRole("link", { name: `Floodlights ${tag}` }).waitFor({ timeout: 10000 });
  slug = (await club.locator('a[href^="/clubs/"]').first().getAttribute("href")).split("/")[2];
  await club.getByRole("link", { name: `Floodlights ${tag}` }).click(); await club.waitForURL(/\/dashboard\/campaigns\//); await settle(club); campUrl = club.url();
  check("without an approved association the club is told it cannot ask yet", (await body(club)).includes("isn't an approved member of an association"));
});

const org = await phone();
await step("an association approves the club as a member", async () => {
  at = "org sign-up"; await org.goto(`${B}/organisers/register`); const f = formWith(org, "[name=shortName]");
  await f.locator("[name=name]").fill(`Assoc ${tag}`); await f.locator("[name=email]").fill(`assoc-${tag}@example.test`); await f.locator("[name=password]").fill("password123");
  await f.locator("button[type=submit]").click(); await org.waitForURL(/\/org\/[^/]+$/, { timeout: 30000 }); orgBase = org.url();
  at = "season"; await org.goto(`${orgBase}/seasons`); const s = formWith(org, "[name=ageCutoffOn]"); const today = new Date();
  await s.locator("[name=name]").fill(`Season ${tag}`); await s.locator("[name=startsOn]").fill(iso(today)); await s.locator("[name=endsOn]").fill(iso(new Date(+today + 200 * 864e5))); await s.locator("[name=ageCutoffOn]").fill(iso(today));
  await press(org, s, "Add season");
  at = "competition"; await org.goto(`${orgBase}/competitions`); const c = formWith(org, "[name=format]"); await c.locator("[name=name]").fill(`Cup ${tag}`); await press(org, c, "Add competition");
  at = "edition"; await org.goto(`${orgBase}/seasons`); const seasonHref = await org.locator('main a[href*="/seasons/"]').first().getAttribute("href");
  await org.goto(`${B}${seasonHref}`); const a = formWith(org, "[name=competitionId]"); await a.locator("[name=maxTeams]").fill("8"); await press(org, a, "Add to season");
  await press(org, org.locator("main"), "Open registration"); await press(org, org.locator("main"), "Open registration");
  at = "club enters"; await club.goto(`${B}/dashboard/competitions`); const t = formWith(club, "[name=ageGroup]"); await t.locator("[name=name]").fill("First team"); await press(club, t, "Add team");
  await club.goto(`${B}/dashboard/competitions`); await settle(club); await club.getByText(`Cup ${tag}`, { exact: true }).first().waitFor({ timeout: 15000 });
  // Other open competitions may be listed too: take the smallest block holding both our cup's name and an Enter team button.
  const card = club.locator("li, article, section, form, div").filter({ hasText: `Cup ${tag}` }).filter({ has: club.getByRole("button", { name: "Enter team" }) }).last();
  const btn = card.getByRole("button", { name: "Enter team" });
  await btn.first().click(); await settle(club);
  at = "approve club"; await org.goto(`${orgBase}/approvals`); await settle(org);
  await org.locator("#clubs").getByRole("button", { name: "Approve", exact: true }).click(); await settle(org);
  await org.goto(`${orgBase}/approvals`); await settle(org);
  check("the association approves the club", !(await org.locator("#clubs").count()));
});

await step("club asks; the association verifies; donors see the mark", async () => {
  at = "ask"; await club.goto(campUrl); await settle(club);
  await club.getByRole("button", { name: "Ask for verification" }).click(); await club.getByText("Waiting for the association").first().waitFor({ timeout: 10000 });
  at = "public before"; const pub = await phone(); await pub.goto(`${B}/clubs/${slug}/support`); await settle(pub); const before = await body(pub);
  at = "verify"; await org.goto(`${orgBase}/approvals`); await settle(org);
  const q = await body(org);
  await org.locator("#campaigns").getByRole("button", { name: "Verify campaign" }).click(); await org.getByText(/Campaigns you verified/).first().waitFor({ timeout: 15000 });
  await pub.goto(`${B}/clubs/${slug}/support`); await settle(pub); const after = await body(pub);
  check("the association sees the request; after verifying, the support page shows 'Verified by' (and not before)",
    q.includes(`Floodlights ${tag}`) && !before.includes("Verified by") && after.includes(`Verified by Assoc ${tag}`), after.slice(0, 200));
  await pub.context().close();
});

await step("the mark links to the association's public page", async () => {
  const pub = await phone(); await pub.goto(`${B}/clubs/${slug}/support`); await settle(pub);
  await pub.getByRole("link", { name: `Assoc ${tag}` }).first().click(); await pub.waitForURL(/\/associations\//, { timeout: 15000 }); await settle(pub);
  const t = await body(pub);
  check("the association page lists its competition, the verified campaign and the member club", t.includes(`Cup ${tag}`) && t.includes(`Floodlights ${tag}`) && t.includes(`Verify FC ${tag}`), t.slice(0, 300));
  await pub.context().close();
});

await step("editing the goal sends it back to the association; the mark comes off until it checks again", async () => {
  await club.goto(campUrl); await settle(club);
  await club.getByText("Edit campaign").click();
  const f = formWith(club, "[name=description]"); await f.locator("[name=goal]").fill("9000"); await f.getByRole("button", { name: "Save changes" }).click();
  await club.getByText("Waiting for the association").first().waitFor({ timeout: 15000 });
  const pub = await phone(); await pub.goto(`${B}/clubs/${slug}/support`); await settle(pub); const off = !(await body(pub)).includes("Verified by");
  await org.goto(`${orgBase}/approvals`); await settle(org); const back = (await body(org)).includes(`Floodlights ${tag}`) && (await body(org)).includes("9,000");
  await org.locator("#campaigns").getByRole("button", { name: "Verify campaign" }).click(); await org.getByText(/Campaigns you verified/).first().waitFor({ timeout: 15000 });
  await pub.goto(`${B}/clubs/${slug}/support`); await settle(pub); const on = (await body(pub)).includes("Verified by");
  check("after an edit the mark is off and the association sees the new goal; verifying again puts it back", off && back && on, `off ${off}, back ${back}, on ${on}`);
  await pub.context().close();
});

await step("the association withdraws it with a reason; the mark goes and the club is told why", async () => {
  await org.getByText("Withdraw verification").first().click();
  const f = formWith(org, "[name=note]"); await f.locator("[name=note]").fill("Goal changed after we checked."); await f.getByRole("button", { name: "Withdraw verification" }).click();
  await org.getByText(/Campaigns you verified/).first().waitFor({ state: "detached", timeout: 15000 });
  const pub = await phone(); await pub.goto(`${B}/clubs/${slug}/support`); await settle(pub); const t = await body(pub);
  await club.goto(campUrl); await settle(club); const c = await body(club);
  check("after withdrawal the mark is gone; the club sees the reason and can ask again", !t.includes("Verified by") && c.includes("Verification withdrawn. Goal changed after we checked.") && c.includes("Ask for verification"));
});

await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
