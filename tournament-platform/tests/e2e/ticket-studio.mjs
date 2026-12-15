/**
 * Ticket studio journey, against a started app (BASE_URL, default http://localhost:3311).
 * A club creates a ticketed event from a template, edits it in the studio (Lumio-based editor), publishes it; the
 * ticket shows on the club website and the public marketplace; a fan buys; each issued ticket is drawn with its code.
 * SHOTS=<dir> saves screenshots.
 */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require(process.env.PLAYWRIGHT_PATH ?? "/opt/node-tools/node_modules/playwright"); }

const B = process.env.BASE_URL ?? "http://localhost:3311";
const SHOTS = process.env.SHOTS;
const tag = Date.now().toString(36);
const browser = await pw.chromium.launch();
let failures = 0, at = "";
const check = (name, ok, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? `  (${extra})` : ""}`); if (!ok) failures++; };
const step = async (name, fn) => { at = ""; try { await fn(); } catch (e) { check(name, false, `${at ? `at ${at}: ` : ""}${String(e.message).split("\n")[0]}`); } };
const settle = (p) => p.waitForLoadState("networkidle");
const formWith = (p, sel) => p.locator("form").filter({ has: p.locator(sel) }).first();
const shot = (p, name) => (SHOTS ? p.screenshot({ path: `${SHOTS}/${name}.png` }) : null);
const imgsLoaded = (p, sel) => p.locator(sel).evaluateAll((els) => els.map((i) => i.complete && i.naturalWidth > 0));
const desktop = async () => (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 })).newPage();
const openPanel = async (p, name) => {
  const b = p.getByRole("navigation", { name: "Editor panels" }).getByRole("button", { name, exact: true });
  if ((await b.getAttribute("aria-pressed")) !== "true") await b.click();
};
const phone = async () => (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();

const club = await desktop();
club.on("dialog", (d) => d.accept());
const errors = [];
club.on("pageerror", (e) => errors.push(String(e.message)));
await club.goto(`${B}/register`);
await club.fill("[name=clubName]", `Studio FC ${tag}`); await club.fill("[name=email]", `studio-${tag}@example.test`); await club.fill("[name=password]", "password123");
await formWith(club, "[name=clubName]").locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard/, { timeout: 20000 });

let eventId = "", slug = "";
await step("create a ticketed event from a template", async () => {
  at = "list"; await club.goto(`${B}/dashboard/tickets`); await settle(club);
  const loaded = await imgsLoaded(club, "fieldset img");
  check("template picker shows rendered templates", loaded.length >= 16 && loaded.every(Boolean), `${loaded.filter(Boolean).length}/${loaded.length}`);
  await shot(club, "01-create");
  const f = formWith(club, "[name=startsAt]");
  await f.locator("[name=title]").fill(`Cup Final ${tag}`);
  await f.locator("[name=opponent]").fill("Copperbelt Rovers");
  await f.locator("[name=startsAt]").fill(new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 16));
  await f.locator("[name=venue]").fill("Heroes Stadium");
  await f.locator("[name=price]").fill("150");
  await f.locator("label").filter({ hasText: "Floodlights" }).click();
  await f.locator("button[type=submit]").click();
  at = "studio"; await club.waitForURL(/\/dashboard\/tickets\/[0-9a-f-]{36}\/design/, { timeout: 20000 });
  eventId = club.url().split("/")[5];
  await club.locator(".lumio-editor canvas").first().waitFor({ timeout: 20000 });
  await club.waitForFunction(() => (window.__ticketStudio?.canvas?.getObjects()?.length ?? 0) > 5, null, { timeout: 20000 });
  const n = await club.evaluate(() => window.__ticketStudio.canvas.getObjects().length);
  check("the studio opens on the chosen template", n > 5, `${n} layers`);
  await club.waitForTimeout(800); await shot(club, "02-studio");
});

await step("apply a different template and add a field", async () => {
  at = "templates"; await openPanel(club, "Templates");
  await club.getByRole("button", { name: /Cup Final Gold/ }).first().click();
  await club.getByText(/Started from/).first().waitFor({ timeout: 15000 });
  await club.waitForTimeout(600); await shot(club, "03-template-applied");
  at = "fields"; await openPanel(club, "Ticket details");
  const before = await club.evaluate(() => window.__ticketStudio.canvas.getObjects().length);
  await club.locator("aside button[title]").filter({ hasText: "Venue" }).first().click();
  await club.waitForFunction((b) => window.__ticketStudio.canvas.getObjects().length > b, before, { timeout: 5000 });
  check("a ticket field is added from the panel", true);
  await club.waitForTimeout(500); await shot(club, "04-field-added");
});

await step("publish", async () => {
  at = "publish"; await club.getByRole("button", { name: "Publish", exact: true }).click();
  await club.getByText(/Published: on sale/).first().waitFor({ timeout: 20000 });
  const href = await club.locator('a[href^="/clubs/"]').filter({ hasText: "On your site" }).getAttribute("href");
  slug = href.split("/")[2];
  check("publishing puts the ticket on sale", !!slug);
  await shot(club, "05-published");
  check("no page errors in the studio", !errors.length, errors.slice(0, 2).join(" | "));
});

await step("the studio fits a 390px phone: Publish, tools and panel bar are all reachable", async () => {
  const m = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, storageState: await club.context().storageState() })).newPage();
  at = "open"; await m.goto(`${B}/dashboard/tickets/${eventId}/design`); await m.locator(".lumio-editor canvas").first().waitFor({ timeout: 30000 }); await m.waitForTimeout(1500);
  const inView = async (loc) => { const b = await loc.boundingBox(); return !!b && b.x >= 0 && b.x + b.width <= 390 && b.y >= 0 && b.y + b.height <= 844; };
  check("the Publish button is fully on screen", await inView(m.getByRole("button", { name: /Publish|Take off sale/ }).first()));
  const nav = m.getByRole("navigation", { name: "Editor panels" }).getByRole("button");
  const ok = []; for (let i = 0; i < await nav.count(); i++) ok.push(await inView(nav.nth(i)));
  check("every panel button is on screen", ok.length >= 6 && ok.every(Boolean), `${ok.filter(Boolean).length}/${ok.length}`);
  await m.getByRole("navigation", { name: "Editor panels" }).getByRole("button", { name: "Elements", exact: true }).evaluate((b) => b.click()); // the dev-only Next badge floats over this bar
  const ch = await m.evaluate(() => { const c = document.querySelector(".lumio-editor canvas"); const r = c.getBoundingClientRect(); return r.width; });
  check("the ticket stays a readable size with a panel open", ch > 250, `${Math.round(ch)}px wide`);
  await m.mouse.click(90, 275); await m.waitForTimeout(700);
  const tb = m.getByRole("toolbar", { name: "Selection tools" }); const tbb = await tb.boundingBox();
  const clipped = await tb.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
  check("the text toolbar is fully visible", !!tbb && tbb.x >= 0 && tbb.x + tbb.width <= 390 && !clipped);
  check("no sideways scroll", !(await m.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
  await shot(m, "09-studio-phone"); await m.context().close();
});

await step("the club website and the marketplace show the ticket art", async () => {
  const fan = await desktop();
  at = "club site"; await fan.goto(`${B}/clubs/${slug}/tickets`); await settle(fan);
  const art = `img[src^="/ticket-art/event/${eventId}"]`;
  const site = await imgsLoaded(fan, art);
  check("club website tickets page shows the rendered ticket", site.length === 1 && site[0]);
  await shot(fan, "06-club-site");
  at = "marketplace"; await fan.goto(`${B}/tickets?q=${encodeURIComponent(`Studio FC ${tag}`)}`); await settle(fan);
  const market = await imgsLoaded(fan, art);
  check("public marketplace shows the rendered ticket", market.length === 1 && market[0]);
  await shot(fan, "07-marketplace");
  await fan.context().close();
});

await step("fan buys 2: each issued ticket is drawn with its own code", async () => {
  const fan = await phone();
  at = "buy"; await fan.goto(`${B}/clubs/${slug}/tickets/${eventId}`); await settle(fan);
  const cf = formWith(fan, "[name=quantity]");
  await cf.locator("[name=quantity]").fill("2"); await cf.locator("[name=name]").fill("Chanda Mwale"); await cf.locator("[name=email]").fill(`chanda-${tag}@example.test`);
  await fan.getByRole("button", { name: "Request tickets" }).click(); await fan.waitForURL(/\/order\//, { timeout: 15000 });
  const orderUrl = fan.url();
  at = "mark paid"; await club.goto(`${B}/dashboard/site/orders`); await settle(club);
  await club.locator("li").filter({ hasText: `Cup Final ${tag}` }).first().getByRole("button", { name: "Mark paid" }).click(); await settle(club);
  at = "order"; await fan.goto(orderUrl); await settle(fan);
  const imgs = fan.locator('img[alt^="Ticket "][src^="data:image/png"]');
  const srcs = await imgs.evaluateAll((els) => els.map((i) => i.src));
  const codes = (await fan.locator("body").innerText()).match(/TKT-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}/g) ?? [];
  const wide = await fan.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  check("order page shows 2 issued tickets, each drawn differently (own QR), no sideways scroll",
    srcs.length === 2 && new Set(srcs).size === 2 && new Set(codes).size === 2 && !wide, `${srcs.length} images, ${codes.length} codes`);
  await shot(fan, "08-issued-tickets");
  await fan.context().close();
});

await step("a draft's art is private to its club", async () => {
  const r = await fetch(`${B}/ticket-art/template/not-a-template`);
  const other = await fetch(`${B}/ticket-art/design/00000000-0000-4000-8000-000000000000`);
  check("unknown template and someone else's saved design are not served", r.status === 404 && other.status === 404, `${r.status} ${other.status}`);
});

await browser.close();
console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
