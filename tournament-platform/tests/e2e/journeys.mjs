/**
 * Regression journeys, run against a started app (not part of `npm test`):
 *   npm run build && npx next start -p 3311   # on a throwaway database copy
 *   BASE_URL=http://localhost:3311 node tests/e2e/journeys.mjs
 * Each step prints PASS or FAIL; the exit code is the number of failures. Uses Playwright's Chromium.
 */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require(process.env.PLAYWRIGHT_PATH ?? "/opt/node-tools/node_modules/playwright"); }
const B = process.env.BASE_URL ?? "http://localhost:3311";
const SHOTS = process.env.SHOTS_DIR;
const tag = Date.now().toString(36);
const browser = await pw.chromium.launch();
let failures = 0;
const check = (name, ok, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? `  (${extra})` : ""}`); if (!ok) failures++; };
let at = "";
const step = async (name, fn) => { at = ""; try { await fn(); } catch (e) { check(name, false, `${at ? `at ${at}: ` : ""}${String(e.message).split("\n")[0]}`); } };
const page = async () => (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
const settle = (p) => p.waitForLoadState("networkidle");
const formWith = (p, sel) => p.locator("form").filter({ has: p.locator(sel) }).first();
async function press(p, scope, name) { await scope.getByRole("button", { name, exact: true }).first().click(); await settle(p); }
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true }); };
const text = async (p) => (await p.locator("main").first().innerText());

async function registerClub(name) {
  const p = await page(); await p.goto(`${B}/register`);
  await p.fill("[name=clubName]", name); await p.fill("[name=email]", `${name.replace(/\W/g, "").toLowerCase()}-${tag}@example.test`); await p.fill("[name=password]", "password123");
  await formWith(p, "[name=clubName]").locator("button[type=submit]").click(); await p.waitForURL(/\/dashboard/, { timeout: 20000 });
  return p;
}
async function addPlayer(p, name, dob = "2000-05-01") {
  await p.goto(`${B}/dashboard/squad`); const f = formWith(p, "[name=dateOfBirth]");
  await f.locator("[name=name]").fill(name); await f.locator("[name=position]").selectOption({ index: 1 }); await f.locator("[name=dateOfBirth]").fill(dob);
  await f.locator("button[type=submit]").click(); await settle(p);
}

/* --------------------------------------------------------------- clubs, transfers, growth, marketplace */
const seller = await registerClub(`Seller ${tag}`), buyer = await registerClub(`Buyer ${tag}`);
check("register two clubs", true);
let pid = "", offer = "", listing = "";
await step("add player and open to offers", async () => {
  await addPlayer(seller, `Striker ${tag}`);
  await seller.getByRole("button", { name: "Not listed" }).first().click(); await settle(seller);
  await seller.goto(`${B}/dashboard/development`);
  pid = (await seller.locator('a[href^="/dashboard/development/"]').first().getAttribute("href")).split("/").pop();
  check("add player and open to offers", /^[0-9a-f-]{36}$/.test(pid));
});
await step("record a physical test", async () => {
  await seller.goto(`${B}/dashboard/development/${pid}`); const f = formWith(seller, "[name=test]");
  await f.locator("[name=value]").fill("1.85"); await press(seller, f, "Add result");
  check("record a physical test", (await seller.getByText("Result added.").count()) > 0);
});
await step("transfer: offer, counter, accept, consent, complete", async () => {
  await buyer.goto(`${B}/transfers/offers/new?player=${pid}`); const f = formWith(buyer, "[name=fee]");
  await f.locator("[name=fee]").fill("20000"); await f.locator("button[type=submit]").click(); await buyer.waitForURL(/offers\/[0-9a-f-]{36}/, { timeout: 15000 }); offer = buyer.url();
  await seller.goto(offer); const c = formWith(seller, "[name=fee]"); await c.locator("[name=fee]").fill("30000"); await press(seller, c, "Send counter-offer");
  await buyer.goto(offer); await press(buyer, buyer.locator("form").filter({ hasText: "Accept terms" }), "Accept terms");
  await seller.goto(offer); const sc = seller.locator("form").filter({ hasText: "Record: player agrees" }); await sc.locator("[name=signed]").check(); await press(seller, sc, "Record: player agrees");
  await buyer.goto(offer); await press(buyer, buyer.locator("form").filter({ hasText: "Complete transfer" }), "Complete transfer");
  await buyer.goto(`${B}/dashboard/squad`); const inBuyer = (await buyer.getByText(`Striker ${tag}`).count()) > 0;
  await seller.goto(`${B}/dashboard/squad`); const gone = (await seller.getByText(`Striker ${tag}`).count()) === 0;
  check("transfer: offer, counter, accept, consent, complete", inBuyer && gone, `in buyer ${inBuyer}, gone from seller ${gone}`);
});
await step("marketplace: list, enquire, seller reads, report", async () => {
  await buyer.goto(`${B}/market/new`); const f = formWith(buyer, "[name=title]");
  await f.locator("[name=title]").fill(`Keeper coaching ${tag}`); await f.locator("[name=description]").fill("Ten years coaching youth goalkeepers."); await f.locator("[name=price]").fill("25"); await f.locator("[name=adult]").check();
  await press(buyer, f, "Publish listing"); await buyer.waitForURL(/market\/[0-9a-f-]{36}/, { timeout: 15000 }); listing = buyer.url();
  await seller.goto(listing); const e = formWith(seller, "[name=message]"); await e.locator("[name=message]").fill("Hello, are you free on Saturdays?"); await press(seller, e, "Send message");
  await buyer.goto(`${B}/me/listings`); const seen = (await buyer.getByText("free on Saturdays").count()) > 0;
  await seller.goto(listing); const reportable = (await seller.getByText("Report").count()) > 0;
  check("marketplace: list, enquire, seller reads, report", seen && reportable, `seen ${seen}, report button ${reportable}`);
});

/* --------------------------------------------------------------- association: fixture result → match record, live link */
const org = await page();
let edition = "", matchUrl = "", orgHome = "", brandPage = null, brandHome = "";
await step("organiser: season, competition, entries, fixtures", async () => {
  await org.goto(`${B}/organisers/register`); const f = formWith(org, "[name=shortName]");
  at = "organiser sign-up"; await f.locator("[name=name]").fill(`League ${tag}`); await f.locator("[name=email]").fill(`org-${tag}@example.test`); await f.locator("[name=password]").fill("password123");
  await f.locator("button[type=submit]").click(); await org.waitForURL(/\/org\/[^/]+$/, { timeout: 20000 });
  const base = org.url(); orgHome = base.replace(B, "");
  const today = new Date(), iso = (d) => d.toISOString().slice(0, 10);
  at = "add season"; await org.goto(`${base}/seasons`); const s = formWith(org, "[name=ageCutoffOn]");
  await s.locator("[name=name]").fill(`Season ${tag}`); await s.locator("[name=startsOn]").fill(iso(today)); await s.locator("[name=endsOn]").fill(iso(new Date(+today + 200 * 864e5))); await s.locator("[name=ageCutoffOn]").fill(iso(today));
  await press(org, s, "Add season");
  at = "add competition"; await org.goto(`${base}/competitions`); const c = formWith(org, "[name=format]"); await c.locator("[name=name]").fill(`Premier ${tag}`); await press(org, c, "Add competition");
  at = "find season"; await org.goto(`${base}/seasons`); const seasonHref = await org.locator('main a[href*="/seasons/"]').first().getAttribute("href");
  at = "season page"; await org.goto(`${B}${seasonHref}`);
  await press(org, org.locator("main"), "Open registration").catch(() => {});
  const a = formWith(org, "[name=competitionId]"); await a.locator("[name=maxTeams]").fill("8"); await press(org, a, "Add to season");
  await press(org, org.locator("main"), "Open registration");
  await shot(org, "o1-season"); edition = (await org.locator('a[href^="/competitions/"]').first().getAttribute("href")).split("/").pop();
  // both clubs add a team and enter
  at = "clubs enter"; for (const club of [seller, buyer]) {
    await club.goto(`${B}/dashboard/competitions`);
    const t = formWith(club, "[name=ageGroup]"); await t.locator("[name=name]").fill("First team"); await press(club, t, "Add team");
    await shot(club, `o2-${club === seller ? "s" : "b"}`); const card = club.getByText(`Premier ${tag}`, { exact: true }).locator('xpath=ancestor::*[.//button[normalize-space()="Enter team"]][1]'); await card.getByRole("button", { name: "Enter team" }).click(); await settle(club);
  }
  await org.goto(`${B}${seasonHref}`);
  at = "approve clubs and accept entries";
  await org.goto(`${B}${seasonHref}`); await settle(org);
  for (const name of ["Approve", "Approve", "Accept", "Accept"]) {
    const btns = org.getByRole("button", { name, exact: true }); const n = await btns.count();
    if (!n) continue;
    await btns.first().click();
    await org.waitForFunction(([nm, before]) => [...document.querySelectorAll("button")].filter((b) => b.textContent.trim() === nm).length < before, [name, n], { timeout: 15000 });
  }
  await org.goto(`${B}${seasonHref}`);
  await shot(org, "o3-approvals"); at = "close registration"; await org.getByRole("button", { name: "Close registration", exact: true }).click(); await org.getByText("Fixtures out").first().waitFor({ timeout: 15000 }); await shot(org, "o4-closed");
  await org.goto(`${B}/competitions/${edition}`);
  check("organiser: season, competition, entries, fixtures", (await org.getByText("Record the result").count()) > 0);
});
await step("live match linked to the fixture shows on the competition page", async () => {
  await seller.goto(`${B}/dashboard/site/live`);
  const f = formWith(seller, "[name=fixtureId]"); await f.locator("[name=fixtureId]").selectOption({ index: 1 });
  await f.locator("[name=title]").fill(`Derby ${tag}`); await f.locator("[name=opponent]").fill(`Buyer ${tag}`); await f.locator("[name=startsAt]").fill(new Date(Date.now() + 36e5).toISOString().slice(0, 16));
  await press(seller, f, "Schedule match");
  await seller.goto(`${B}/dashboard/site/live`); await press(seller, seller.locator("main"), "Go live").catch(async () => { await seller.getByRole("button", { name: /live/i }).first().click(); await settle(seller); });
  await org.goto(`${B}/competitions/${edition}`);
  check("live match linked to the fixture shows on the competition page", (await org.getByText("Watch live").count()) > 0);
});
await step("official result creates a match record; officials add scorers", async () => {
  await org.goto(`${B}/competitions/${edition}`);
  await org.getByText("Record the result").first().click();
  const r = formWith(org, "[name=home]"); await r.locator("[name=home]").fill("2"); await r.locator("[name=away]").fill("1"); await press(org, r, "Save result");
  await org.goto(`${B}/competitions/${edition}`);
  const link = org.locator('a[href^="/matches/"]').first(); const has = (await link.count()) > 0;
  matchUrl = has ? `${B}${await link.getAttribute("href")}` : "";
  check("official result creates a match record", has);
  at = "clubs cannot score"; await buyer.goto(matchUrl);
  check("clubs get no scorer or confirm controls", (await buyer.getByText("Record scorers").count()) === 0 && (await buyer.getByRole("button", { name: "Confirm result" }).count()) === 0);
  await buyer.goto(`${B}/dashboard/results`);
  check("clubs have no score entry form", (await buyer.locator("[name=goalsFor]").count()) === 0 && (await buyer.getByText("Who records scores").count()) > 0);
  at = "official adds scorers"; await org.goto(matchUrl);
  await org.getByText(`Record scorers: Buyer ${tag}`).click(); await shot(org, "m1-match");
  const forms = org.locator("details").filter({ hasText: `Record scorers: Buyer ${tag}` }).locator("form");
  const first = forms.locator('input[name^="g_"]').first();
  await first.fill("1"); await press(org, forms, "Save scorers"); await org.getByText("Scorers saved.").waitFor({ timeout: 10000 });
  await org.goto(matchUrl); const listed = (await org.getByText("Player contributions").count()) > 0;
  check("official adds a scorer to the official result", listed);
});
await step("events page lists what is coming up", async () => {
  await org.goto(`${B}/events`); await settle(org);
  const t = await text(org); const listed = t.includes(`Premier ${tag}`) || t.includes(`Derby ${tag}`);
  check("events page lists what is coming up", !/went wrong|error/i.test(t) && (listed || t.includes("Nothing scheduled")), listed ? "fixture listed" : "no fixture listed");
});

/* --------------------------------------------------------------- sponsorship: accepted deal shows on the club website */
await step("accepted sponsorship puts the brand on the club site", async () => {
  const brand = await page(); at = "brand sign-up"; await brand.goto(`${B}/brands/register`);
  const f = formWith(brand, "[name=industry]"); await f.locator("[name=name]").fill(`Brand ${tag}`); await f.locator("[name=contactEmail]").fill(`brand-${tag}@example.test`);
  await f.locator("[name=email]").fill(`brand-${tag}@example.test`); await f.locator("[name=password]").fill("password123");
  await f.locator("button[type=submit]").click(); await brand.waitForURL(/\/brand\/[^/]+$/, { timeout: 20000 }); brandPage = brand; brandHome = brand.url().replace(B, "");
  at = "find club"; await brand.goto(`${brand.url()}/clubs?q=${encodeURIComponent(`Seller ${tag}`)}`);
  await brand.locator('a[href*="/offers/new?club="]').first().click(); await brand.waitForURL(/offers\/new/);
  at = "send offer"; const o = formWith(brand, "[name=brief]");
  await o.locator("[name=title]").fill(`Shirt deal ${tag}`); await o.locator("label").filter({ has: brand.locator("[name=placements]") }).first().click();
  await o.locator("[name=brief]").fill("Logo on the front of the first-team shirt for the season."); await o.locator("[name=amount]").fill("2500");
  const d = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10); await o.locator("[name=startsOn]").fill(d(1)); await o.locator("[name=endsOn]").fill(d(200));
  await press(brand, o, "Send offer"); await brand.waitForURL(/offers\/[0-9a-f-]{36}/, { timeout: 15000 });
  at = "club accepts"; await seller.goto(`${B}/offers`); await seller.getByText(`Shirt deal ${tag}`).first().click(); await seller.waitForURL(/\/offers\/[0-9a-f-]{36}/);
  seller.once("dialog", (dl) => dl.accept()); await seller.getByRole("button", { name: "Accept offer" }).click(); await settle(seller); await seller.waitForTimeout(1000);
  at = "club site"; await seller.goto(`${B}/dashboard/site`); const slugLink = await seller.locator('a[href^="/clubs/"]').first().getAttribute("href");
  const site = `${B}${slugLink.split("?")[0].split("/").slice(0, 3).join("/")}`; await settle(seller);
  await seller.goto(site).catch(() => seller.goto(site)); await settle(seller);
  check("accepted sponsorship puts the brand on the club site", (await seller.getByText(`Brand ${tag}`).count()) > 0);
});

await step("club publishes a package, applies to a brand; brand accepts; deliverable proved and confirmed", async () => {
  if (!brandPage) throw new Error("no brand from the previous step");
  const brand = brandPage;
  at = "brand interests"; await brand.goto(`${B}${brandHome}/settings`);
  const i = formWith(brand, "[name=budgetMin]"); await i.locator("[name=budgetMin]").fill("1000"); await i.locator("[name=budgetMax]").fill("9000");
  await i.locator("[name=budgetCurrency]").selectOption("USD"); await i.locator("label").filter({ has: brand.locator('[name=wantedPlacements][value="sleeve"]') }).click();
  await press(brand, i, "Save what you look for"); await brand.getByText("Saved.").first().waitFor({ timeout: 10000 });
  at = "package"; await buyer.goto(`${B}/offers/packages`); const f = formWith(buyer, "[name=slots]");
  await f.locator("[name=title]").fill(`Sleeve partner ${tag}`); await f.locator("label").filter({ has: buyer.locator('[name=placements][value="sleeve"]') }).click();
  await f.locator("[name=description]").fill("Your logo on the left sleeve of every first-team shirt, home and away."); await f.locator("[name=price]").fill("4000");
  await f.locator("[name=currency]").selectOption("USD"); await press(buyer, f, "Publish package"); await buyer.getByText(`Sleeve partner ${tag}`).first().waitFor({ timeout: 10000 });
  at = "find sponsors"; await buyer.goto(`${B}/offers/brands`); await settle(buyer);
  const card = buyer.locator("li").filter({ hasText: `Brand ${tag}` }).first();
  const fits = (await card.innerText()).includes("inside their budget");
  await card.getByRole("link", { name: /^Apply to/ }).click(); await buyer.waitForURL(/offers\/brands\/[0-9a-f-]{36}/);
  at = "apply"; await buyer.getByRole("link", { name: new RegExp(`Sleeve partner ${tag}`) }).click(); await buyer.waitForURL(/package=/); await settle(buyer);
  const a = formWith(buyer, "[name=brief]"); const prefilled = (await a.locator("[name=amount]").inputValue()) === "4000";
  const d = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10); await a.locator("[name=startsOn]").fill(d(2)); await a.locator("[name=endsOn]").fill(d(120));
  await press(buyer, a, "Send application"); await buyer.waitForURL(/\/offers\/[0-9a-f-]{36}$/, { timeout: 15000 }); const app = buyer.url();
  const noFee = (await text(buyer)).includes("no fee is charged");
  at = "brand accepts"; await brand.goto(`${B}${brandHome}/offers?status=applications`); await brand.getByText(`Sleeve partner ${tag}`).first().click(); await brand.waitForURL(/offers\/[0-9a-f-]{36}/);
  brand.once("dialog", (dl) => dl.accept()); await brand.getByRole("button", { name: "Accept application" }).click(); await settle(brand);
  at = "deliverable"; await brand.locator("#deliverables [name=title]").waitFor({ timeout: 10000 }); const dv = formWith(brand, "#deliverables [name=title]");
  await brand.locator("#deliverables [name=title]").fill(`Sleeve logo at opener ${tag}`); await press(brand, brand.locator("#deliverables form").last(), "Add deliverable");
  await brand.getByText(`Sleeve logo at opener ${tag}`).first().waitFor({ timeout: 10000 }); void dv;
  at = "proof"; await buyer.goto(app); await buyer.getByText("Mark as delivered", { exact: true }).first().click();
  const pf = formWith(buyer, "[name=proofUrl]"); await pf.locator("[name=proofUrl]").fill("https://example.test/opener-photo"); await press(buyer, pf, "Mark as delivered");
  await buyer.getByText("Waiting for the brand").first().waitFor({ timeout: 10000 });
  at = "confirm"; await brand.reload(); await brand.getByRole("button", { name: "Confirm received" }).click(); await settle(brand);
  await brand.getByText("1 of 1 confirmed").first().waitFor({ timeout: 10000 });
  check("club publishes a package, applies to a brand; brand accepts; deliverable proved and confirmed", fits && prefilled && noFee, `fit shown ${fits}, prefilled ${prefilled}, fee disclosed ${noFee}`);
});

await step("match official runs the live score; full time makes it official", async () => {
  at = "appoint"; await org.goto(`${B}${orgHome}/officials`);
  const row = org.locator("li").filter({ hasText: `Buyer ${tag}` }).filter({ has: org.locator("[name=officialUserId]") }).first();
  await row.locator("[name=officialUserId]").selectOption({ index: 1 }); await press(org, row, "Appoint"); await row.getByText("Appointed.").waitFor({ timeout: 10000 });
  at = "console"; await org.goto(`${B}/officiate`); await org.getByRole("link", { name: "Open console" }).first().click(); await org.waitForURL(/\/officiate\/[0-9a-f-]{36}/);
  const consoleUrl = org.url();
  await buyer.goto(consoleUrl); await settle(buyer); check("clubs cannot open the match console", (await buyer.getByRole("button", { name: "Kick off" }).count()) === 0 && (await buyer.getByText(/could not be found|404/i).count()) > 0);
  await org.getByRole("button", { name: "Kick off" }).click(); await org.getByRole("button", { name: "Half time" }).waitFor({ timeout: 10000 });
  at = "home goal"; const home = org.locator("form[aria-label$='events']").first();
  await home.locator("[name=playerId]").selectOption({ index: 1 }); await home.locator("[name=minute]").fill("12");
  await home.getByRole("button", { name: "Goal", exact: true }).click(); await org.getByText("1–0").first().waitFor({ timeout: 10000 });
  at = "away goal"; const away = org.locator("form[aria-label$='events']").nth(1);
  await away.locator("[name=minute]").fill("45+2"); await away.getByRole("button", { name: "Goal", exact: true }).click(); await org.getByText("1–1").first().waitFor({ timeout: 10000 });
  at = "card"; await away.locator("[name=minute]").fill("60"); await away.getByRole("button", { name: "Yellow card" }).click(); await org.getByText("Yellow card,").first().waitFor({ timeout: 10000 });
  await shot(org, "officiate-live");
  const pub = await page(); await pub.goto(`${B}/competitions/${edition}`);
  check("public sees the live score", (await text(pub)).includes("Live"));
  at = "full time"; await press(org, org.locator("form").filter({ hasText: "Blow full time" }), "Blow full time"); await org.getByText("The result is official").waitFor({ timeout: 15000 });
  await shot(org, "officiate-ft");
  await pub.goto(`${B}/competitions/${edition}`); const done = (await pub.locator('a[href^="/matches/"]').count()) >= 2;
  check("full time records the official result", done);
  const m = pub.locator('a[href^="/matches/"]').nth(1); await pub.goto(`${B}${await m.getAttribute("href")}`);
  check("the official's goal log becomes the scorers", (await pub.getByText("Player contributions").count()) > 0);
  await org.goto(`${B}${orgHome}`); await settle(org);
  check("league overview shows the card in discipline and the table", (await text(org)).includes("1 yellow") && (await org.locator("article table").count()) > 0);
});

/* --------------------------------------------------------------- pages respond */
for (const u of ["/", "/notifications", "/me", "/feed", "/videos", "/clubs", "/players", "/tournaments", "/tournaments/new", "/subscriptions", "/live", "/matches", "/pricing", "/events", "/transfers", "/market", "/market?tab=gear", "/agencies/register",
  "/dashboard", "/dashboard/squad", "/dashboard/site", "/dashboard/kit", "/dashboard/transfers", "/dashboard/agents", "/dashboard/scouting", "/dashboard/development", "/dashboard/competitions", "/officiate", "/lounge"]) {
  await step(`GET ${u}`, async () => { let r = await seller.goto(B + u); if (!r) r = await seller.goto(B + u); check(`GET ${u}`, !!r && r.status() < 400, String(r?.status())); });
}
await step("a player claims their profile and opens the player studio", async () => {
  at = "claim link"; await buyer.goto(`${B}/dashboard/squad`); await settle(buyer);
  const row = buyer.locator("tr").filter({ hasText: `Striker ${tag}` }).first();
  await row.getByRole("button", { name: "Invite to claim" }).click();
  const url = await row.locator("input[readonly]").inputValue();
  at = "claim"; await org.goto(url.replace(/^https?:\/\/[^/]+/, B)); await settle(org);
  await org.getByRole("button", { name: "This is me: claim my profile" }).click(); await org.waitForURL(/\/me/, { timeout: 20000 });
  at = "studio"; await org.goto(`${B}/player`); await settle(org);
  check("the player studio opens on the player's own hero", (await org.locator("h1").first().innerText()).includes(`Striker ${tag}`));
});
await step("fan home is a video app and the Fan Lounge works end to end", async () => {
  at = "home"; await seller.goto(`${B}/me`); await settle(seller);
  const home = await text(seller);
  check("fan home shows clips, match videos and the lounge", home.includes("Clips") && home.includes("Match videos") && home.includes("Fan Lounge"));
  at = "lounge name"; await seller.goto(`${B}/lounge/gsn`); await settle(seller);
  const nf = formWith(seller, "[name=displayName]");
  await nf.locator("[name=displayName]").fill("me@mail.com"); await nf.locator("button").click(); await seller.locator("#name-err").waitFor({ timeout: 15000 });
  check("an email is refused as a lounge name", (await text(seller)).includes("Do not use an email"));
  await formWith(seller, "[name=displayName]").locator("[name=displayName]").fill(`Fan ${tag}`); await formWith(seller, "[name=displayName]").locator("button").click();
  at = "post"; await seller.locator("#lounge-body").waitFor({ timeout: 15000 });
  await seller.locator("#lounge-body").fill(`Up the league ${tag}`); await seller.getByRole("button", { name: "Send" }).click();
  await seller.getByText(`Up the league ${tag}`).waitFor({ timeout: 15000 });
  at = "other fan"; await buyer.goto(`${B}/lounge/gsn`); await settle(buyer);
  const t2 = await text(buyer);
  check("another fan sees the message under the lounge name, never the email", t2.includes(`Up the league ${tag}`) && t2.includes(`Fan ${tag}`) && !t2.includes("@example.test"));
  check("other fans can report a lounge message", (await buyer.locator("li", { hasText: `Up the league ${tag}` }).getByText("Report").count()) > 0);
  at = "delete"; await seller.locator("li", { hasText: `Up the league ${tag}` }).getByRole("button", { name: "Delete" }).click({ force: true }); await settle(seller);
  await seller.reload(); await settle(seller);
  check("authors can delete their own message", !(await text(seller)).includes(`Up the league ${tag}`));
  at = "closed room"; await seller.goto(`${B}/lounge/club-00000000-0000-4000-8000-000000000000`); await settle(seller);
  check("unknown lounges are closed", (await text(seller)).includes("This lounge is closed"));
});
let admin;
if (process.env.E2E_ADMIN_EMAIL) await step("a platform admin gets the admin overview; others do not", async () => {
  admin = await page(); at = "admin sign-up"; await admin.goto(`${B}/signup?next=/admin`);
  const f = formWith(admin, "[name=password]"); await f.locator("[name=email]").fill(process.env.E2E_ADMIN_EMAIL); await f.locator("[name=password]").fill("password123");
  await f.locator("button[type=submit]").click(); await admin.waitForURL(/\/admin/, { timeout: 20000 }); await settle(admin);
  check("admin overview opens", (await admin.locator("h1").first().innerText()).includes("GSN admin") && (await text(admin)).includes("Needs you"));
  await admin.goto(`${B}/admin/reports`); await settle(admin); check("reports queue sits in the admin workspace", (await text(admin)).includes("Reports ("));
  for (const u of ["/admin/agencies", "/admin/printers", "/admin/billing"]) { const r = await admin.goto(B + u); await settle(admin); check(`admin GET ${u}`, !!r && r.status() < 400 && !(await text(admin)).includes("Not available")); }
  await seller.goto(`${B}/admin`); await settle(seller); check("non-admins see Not available", (await seller.locator("body").innerText()).includes("Not available"));
});
await step("a brand sponsors a competition edition; the association accepts; the competition page shows the sponsor", async () => {
  if (!brandPage || !edition) throw new Error("needs the brand and the edition from earlier steps");
  const brand = brandPage;
  at = "brand finds the competition"; await brand.goto(`${B}${brandHome}/events?q=${encodeURIComponent(`League ${tag}`)}`); await settle(brand);
  await brand.locator(`a[href*="/offers/new?competition=${edition}"]`).first().click(); await brand.waitForURL(/offers\/new\?competition=/); await settle(brand);
  const shirt = await brand.locator('[name=placements][value="shirt_front"]').count();
  const o = formWith(brand, "[name=brief]"); await o.locator("[name=title]").fill(`League title deal ${tag}`);
  await o.locator("label").filter({ has: brand.locator('[name=placements][value="naming_rights"]') }).click();
  await o.locator("[name=brief]").fill("Naming rights for the league this season."); await o.locator("[name=amount]").fill("8000");
  const d = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10); await o.locator("[name=startsOn]").fill(d(0)); await o.locator("[name=endsOn]").fill(d(120));
  await press(brand, o, "Send offer"); await brand.waitForURL(/offers\/[0-9a-f-]{36}/, { timeout: 15000 });
  at = "association accepts"; await org.goto(`${B}/offers`); await settle(org); await org.getByText(`League title deal ${tag}`).first().click(); await org.waitForURL(/\/offers\/[0-9a-f-]{36}/);
  org.once("dialog", (dl) => dl.accept()); await org.getByRole("button", { name: "Accept offer" }).click(); await settle(org); await org.waitForTimeout(800);
  at = "competition page"; await seller.goto(`${B}/competitions/${edition}`); await settle(seller);
  check("a brand sponsors a competition edition; the association accepts; the competition page shows the sponsor", shirt === 0 && (await text(seller)).includes(`Brand ${tag}`), `shirt option ${shirt}`);
});
if (SHOTS) {
  // Design review shots at 2x, desktop and phone, reusing the signed-in sessions.
  for (const [who, url, n] of [[org, `/competitions/${edition}`, "competition"], [buyer, "/dashboard", "club-desk"], [buyer, "/offers/brands", "find-sponsors"], [buyer, "/offers/packages", "packages"], [org, orgHome, "org-desk"], [seller, "/me", "fan-desk"], [buyer, "/lounge/gsn", "lounge-room"], [org, "/player", "player-desk"], ...(admin ? [[admin, "/admin", "admin-desk"]] : []), ...(brandPage ? [[brandPage, brandHome, "brand-desk"]] : [])]) {
    for (const [w, h, suffix] of [[1280, 900, ""], [375, 812, "-375"]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, storageState: await who.context().storageState() });
      const p = await ctx.newPage(); await p.goto(B + url); await settle(p); await p.waitForTimeout(500); await p.screenshot({ path: `${SHOTS}/${n}${suffix}.png`, fullPage: true });
      if (w === 375) { const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); check(`${n} fits a 375px phone without sideways scrolling`, over <= 1, `${over}px over`); if (over > 1 && process.env.DEBUG_OVERFLOW) console.log(await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && ![...e.children].some((c) => c.getBoundingClientRect().right > innerWidth + 1)).slice(0, 6).map((e) => e.tagName + '.' + String(e.className).slice(0, 90) + ' :: ' + (e.textContent || '').slice(0, 40)).join('\n'))); }
      await ctx.close();
    }
  }
}
await browser.close();
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures);
