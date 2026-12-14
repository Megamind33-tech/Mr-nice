/** Website builder journey: start a site, edit it, publish, see it on the public site; events: RSVP, capacity, door check-in. */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require(process.env.PLAYWRIGHT_PATH ?? "/opt/node-tools/node_modules/playwright"); }
const B = process.env.BASE_URL ?? "http://localhost:3311", SHOTS = process.env.SHOTS, tag = Date.now().toString(36);
const browser = await pw.chromium.launch();
let failures = 0;
const check = (n, ok, x = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${n}${x ? `  (${x})` : ""}`); if (!ok) failures++; };
const step = async (n, fn) => { try { await fn(); } catch (e) { check(n, false, String(e.message).split("\n")[0]); } };
const settle = (p) => p.waitForLoadState("networkidle");
const shot = (p, n) => (SHOTS ? p.screenshot({ path: `${SHOTS}/${n}.png` }) : null);
const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`; // a fresh address, so repeated runs do not hit the sign-up limit
const ctx = async (w = 1440, h = 900) => (await browser.newContext({ viewport: { width: w, height: h }, extraHTTPHeaders: { "x-forwarded-for": ip } })).newPage();
const club = await ctx(); club.on("dialog", (d) => d.accept());
const errs = []; club.on("pageerror", (e) => errs.push(String(e.message)));
await club.goto(`${B}/register`);
await club.fill("[name=clubName]", `Builder FC ${tag}`); await club.fill("[name=email]", `builder-${tag}@example.test`); await club.fill("[name=password]", "password123");
await club.locator("form").filter({ has: club.locator("[name=clubName]") }).locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard/, { timeout: 20000 });
let slug = "";
await step("starter picker, then the editor opens", async () => {
  await club.goto(`${B}/dashboard/site/builder`); await settle(club);
  await club.getByRole("button", { name: /Cinematic/i }).first().click();
  await club.getByRole("button", { name: "Publish site" }).waitFor({ timeout: 20000 });
  check("editor with starter loaded", true);
});
const fr = () => club.frameLocator("iframe[title^='Live preview']");
await step("preview shows the home page", async () => {
  await fr().locator("[data-sid]").first().waitFor({ timeout: 20000 });
  check("sections render in the live preview", (await fr().locator("[data-sid]").count()) >= 3);
  await shot(club, "builder-desktop");
});
await step("click a section, change its heading in the panel", async () => {
  await club.waitForTimeout(2500); await fr().locator("[data-sid]").first().click({ position: { x: 300, y: 300 }, force: true });
  const box = club.getByLabel(/^Headline/).first();
  await box.waitFor({ timeout: 5000 });
  await box.fill(`Welcome${tag}`);
  await fr().getByText(`Welcome${tag}`).first().waitFor({ timeout: 5000 });
  check("panel edit reaches the preview", true);
});
await step("add a section from the library", async () => {
  const before = await fr().locator("[data-sid]").count();
  await club.getByRole("button", { name: "Add", exact: true }).click();
  await club.getByRole("button", { name: "Add Questions and answers" }).click();
  await club.waitForTimeout(500);
  check("section added", (await fr().locator("[data-sid]").count()) === before + 1);
});
await step("switch to phone preview", async () => {
  await club.getByRole("button", { name: "phone preview" }).click(); await club.waitForTimeout(400);
  const w = await club.locator("iframe[title^='Live preview']").evaluate((e) => e.getBoundingClientRect().width);
  check("phone preview is 390 wide", Math.round(w) === 390, String(w)); await shot(club, "builder-phone-preview");
});
await step("publish, then the public site shows it", async () => {
  await club.getByRole("button", { name: "Publish site" }).click(); await club.getByText("Your site is live").waitFor({ timeout: 15000 });
  await club.goto(`${B}/dashboard/site/builder`);
  slug = (await club.getByRole("link", { name: /View live/ }).getAttribute("href")).split("/").pop();
  const pub = await ctx(); await pub.goto(`${B}/clubs/${slug}`); await settle(pub);
  check("public site has the new heading", await pub.getByText(`Welcome${tag}`).first().isVisible());
  check("public site has a menu", (await pub.locator("header a").count()) > 2);
  await shot(pub, "public-site");
  const m = await browser.newContext({ viewport: { width: 390, height: 844 } }).then((c) => c.newPage()); await m.goto(`${B}/clubs/${slug}`); await settle(m);
  check("no sideways scroll on a phone", await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)); await shot(m, "public-site-phone");
});
await step("create an event, RSVP, capacity and check-in", async () => {
  club.setDefaultTimeout(8000);
  await club.goto(`${B}/dashboard/site/events`); await settle(club);
  await club.getByLabel("Event name", { exact: false }).first().fill(`Open day ${tag}`);
  await club.getByLabel("Starts", { exact: false }).first().fill("2030-06-01T10:00");
  await club.getByLabel("Places", { exact: false }).first().fill("1");
  await club.locator("form").filter({ has: club.locator("[name=title]") }).locator("button[type=submit]").first().click(); await club.waitForURL(/site\/events\/[0-9a-f-]{36}/); await settle(club);
  const eid = club.url().split("/").pop();
  const fan = await ctx(); fan.setDefaultTimeout(10000); await fan.goto(`${B}/clubs/${slug}/events/${eid}`); await settle(fan);
  const f = fan.locator("form").filter({ has: fan.locator("[name=guests]") }); await f.locator("[name=name]").fill("Fan One"); await f.locator("[name=email]").fill(`f1-${tag}@example.test`); fan.on("console", (m) => console.log("CONSOLE", m.text().slice(0, 160))); await f.locator("button").last().click();
  await fan.getByText(/EV-[A-Z0-9]{4}-[A-Z0-9]{4}/).first().waitFor({ timeout: 15000 }).catch(async (e) => { console.log("FAN", fan.url(), await fan.locator("body").innerText().then((t) => t.slice(0, 500).replace(/\n/g, " | "))); throw e; });
  check("fan gets a code", true);
  const code = (await fan.getByText(/EV-[A-Z0-9]{4}-[A-Z0-9]{4}/).first().textContent()).match(/EV-[A-Z0-9]{4}-[A-Z0-9]{4}/)[0];
  const fan2 = await ctx(); await fan2.goto(`${B}/clubs/${slug}/events/${eid}`); await settle(fan2);
  check("full event takes no more RSVPs", (await fan2.locator("[name=guests]").count()) === 0);
  await club.reload(); await settle(club);
  await club.locator("#door-code").fill(code); await club.keyboard.press("Enter");
  await club.getByText(/checked in/i).first().waitFor({ timeout: 10000 });
  check("door check-in works", true);
  await shot(club, "events-door");
});
await step("news: draft hidden, publish shows blocks, scheduled stays hidden", async () => {
  club.setDefaultTimeout(10000);
  await club.goto(`${B}/dashboard/site/news/new`); await settle(club);
  await club.getByPlaceholder(/Comets win/).fill(`Derby win ${tag}`);
  await club.getByRole("button", { name: "Paragraph" }).first().click();
  await club.getByLabel("Paragraph", { exact: true }).last().fill("We beat our rivals three nil on Saturday in front of a full house.");
  await club.getByRole("button", { name: "Quote" }).click(); await club.getByLabel("Quote", { exact: true }).fill("Best day of the season"); await club.getByLabel("Who said it").fill("The coach");
  await club.getByRole("button", { name: "Video" }).click(); await club.getByLabel("Video link").fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  await club.getByRole("button", { name: "Save draft" }).click(); await club.waitForURL(/news\/[0-9a-f-]{36}/); await club.getByText(/Draft saved/).waitFor().catch(async (e) => { console.log("ED", (await club.locator("[role=alert]").allTextContents()).join("|"), club.url()); throw e; });
  const sid = club.url().split("/").pop();
  const pub = await ctx(); await pub.goto(`${B}/clubs/${slug}/news/${sid}`); await settle(pub); check("draft story is not public", (await pub.getByText(`Derby win ${tag}`).count()) === 0 && (await pub.getByText(/could not be found/i).count()) > 0);
  await club.getByLabel("Publish now").check(); await club.getByRole("button", { name: /Publish story|Update story/ }).click(); await club.getByText(/Published\./).waitFor();
  await pub.goto(`${B}/clubs/${slug}/news/${sid}`); await settle(pub);
  check("published story shows text, quote and video", (await pub.getByText("Best day of the season").count()) === 1 && (await pub.locator("iframe[src*='youtube']").count()) === 1);
  check("share image / description set", (await pub.locator("meta[property='og:title']").count()) === 1);
  await shot(pub, "story-public");
  await pub.goto(`${B}/clubs/${slug}/news`); await settle(pub); check("story listed on news page", (await pub.getByText(`Derby win ${tag}`).count()) >= 1);
  await club.goto(`${B}/dashboard/site/news/new`); await settle(club);
  await club.getByPlaceholder(/Comets win/).fill(`Later ${tag}`); await club.getByRole("button", { name: "Paragraph" }).first().click();
  await club.getByLabel("Paragraph", { exact: true }).last().fill("This story is scheduled for a future date so nobody sees it yet.");
  await club.getByLabel("Schedule").check(); await club.locator("input[type=datetime-local]").fill("2031-01-01T09:00"); await club.getByRole("button", { name: "Schedule story" }).click(); await club.getByText(/Scheduled\./).waitFor();
  await pub.goto(`${B}/clubs/${slug}/news`); await settle(pub); check("scheduled story is hidden", (await pub.getByText(`Later ${tag}`).count()) === 0);
  await shot(club, "story-editor");
});
check("no page errors in the editor", errs.length === 0, errs[0] ?? "");
await browser.close();
console.log(failures ? `\n${failures} FAILED` : "\nall passed"); process.exit(failures ? 1 : 0);
