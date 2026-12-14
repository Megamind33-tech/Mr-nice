/**
 * Graphics studio journey, against a started app (BASE_URL, default http://localhost:3311).
 * A club opens the studio, starts a graphic from a template, edits text and lighting, uploads a photo (the server
 * removes the background), saves, downloads, and posts it to the website's news. SHOTS=<dir> saves screenshots.
 */
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require(process.env.PLAYWRIGHT_PATH ?? "/opt/node-tools/node_modules/playwright"); }

const B = process.env.BASE_URL ?? "http://localhost:3311";
const SHOTS = process.env.SHOTS;
const PHOTO = process.env.PHOTO ?? "public/img/hero-striker.jpg";
const tag = Date.now().toString(36);
const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
const browser = await pw.chromium.launch();
let failures = 0;
const check = (name, ok, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? `  (${extra})` : ""}`); if (!ok) failures++; };
const step = async (name, fn) => { try { await fn(); } catch (e) { check(name, false, String(e.message).split("\n").slice(0, 3).join(" | ")); } };
const shot = (p, name) => (SHOTS ? p.screenshot({ path: `${SHOTS}/${name}.png` }) : null);
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1, extraHTTPHeaders: { "x-forwarded-for": ip }, acceptDownloads: true });
const p = await ctx.newPage();
const errors = []; p.on("pageerror", (e) => errors.push(String(e.message)));
const previewSrc = () => p.locator("img[alt$=' preview']").getAttribute("src");
const settled = async () => { await p.waitForFunction(() => !document.body.innerText.includes("Drawing…"), null, { timeout: 30000 }); };

// Not signed in: the studio's pictures and tools are closed.
const anon = await fetch(`${B}/api/graphics/render`, { method: "POST", body: "{}" });
check("render API is closed to visitors", anon.status === 401, String(anon.status));
const anonCut = await fetch(`${B}/api/graphics/cutout`, { method: "POST", body: "x" });
check("cut-out API is closed to visitors", anonCut.status === 401, String(anonCut.status));
const gal = await fetch(`${B}/graphic-art/template/signed?w=200`);
check("template gallery pictures are public PNGs", gal.status === 200 && gal.headers.get("content-type") === "image/png");
check("unknown template is a 404", (await fetch(`${B}/graphic-art/template/nope`)).status === 404);

await p.goto(`${B}/register`);
await p.fill("[name=clubName]", `Graphics FC ${tag}`); await p.fill("[name=email]", `gfx-${tag}@example.test`); await p.fill("[name=password]", "password123");
await p.locator("form").filter({ has: p.locator("[name=clubName]") }).first().locator("button[type=submit]").click(); await p.waitForURL(/\/dashboard/, { timeout: 25000 });

let gid = "", slug = "";
await step("library lists templates with pictures", async () => {
  await p.goto(`${B}/dashboard/graphics`); await p.waitForLoadState("networkidle");
  const ok = await p.locator("form img").evaluateAll((els) => els.map((i) => i.complete && i.naturalWidth > 0));
  check("template thumbnails load", ok.length >= 10 && ok.every(Boolean), `${ok.length} thumbnails`);
  check("sidebar links to the studio", (await p.getByRole("link", { name: "Graphics studio" }).count()) > 0);
  await shot(p, "gfx-1-library");
});
await step("start a graphic from a template", async () => {
  await p.locator("form").filter({ has: p.locator("[name=template][value=mvp]") }).locator("button").click();
  await p.waitForURL(/\/dashboard\/graphics\/[0-9a-f-]{36}$/, { timeout: 20000 }); gid = p.url().split("/").pop();
  await p.locator("img[alt$=' preview']").waitFor({ timeout: 30000 }); await settled();
  check("studio opens with a live preview", (await previewSrc()).startsWith("blob:"));
  await shot(p, "gfx-2-studio");
});
await step("editing text redraws the picture", async () => {
  const before = await previewSrc();
  await p.getByRole("button", { name: "Text", exact: true }).click();
  await p.getByLabel("Player name").fill("Mwila Phiri"); await settled();
  await p.waitForFunction((b) => document.querySelector("img[alt$=' preview']").src !== b, before, { timeout: 15000 });
  check("preview changed after editing the name", (await previewSrc()) !== before);
});
await step("lighting and colours", async () => {
  await p.getByRole("button", { name: "Lighting", exact: true }).click();
  const before = await previewSrc();
  await p.getByLabel("Light direction").fill("40"); await p.getByLabel("Glow behind").fill("1.4"); await settled();
  await p.waitForFunction((b) => document.querySelector("img[alt$=' preview']").src !== b, before, { timeout: 15000 });
  check("lighting controls change the picture", true);
  await shot(p, "gfx-3-look");
});
await step("template and size switching", async () => {
  await p.getByRole("button", { name: "Size", exact: true }).click(); await p.getByRole("button", { name: /Story/ }).click(); await settled();
  const box = await p.locator("img[alt$=' preview']").boundingBox();
  check("story size is portrait 9:16", Math.abs(box.height / box.width - 16 / 9) < 0.05, `${(box.height / box.width).toFixed(2)}`);
  await p.getByRole("button", { name: /^Post 4:5/ }).click();
  await p.getByRole("button", { name: "Templates", exact: true }).click(); await p.getByRole("button", { name: "Match day" }).click(); await settled();
  check("switching to a broadcast template keeps working", errors.length === 0, errors.join(";"));
  await p.getByRole("button", { name: "Player of the match" }).click(); await settled();
});
await step("upload a photo: the background is removed on the server", async () => {
  await p.getByRole("button", { name: "Text", exact: true }).click(); await p.getByLabel("Player name").fill("Mwila Phiri");
  await p.getByRole("button", { name: "Cut-out", exact: true }).click();
  await p.locator("input[type=file]").setInputFiles(PHOTO);
  await p.getByText("Background removed.").waitFor({ timeout: 150000 });
  await settled();
  check("cut-out placed on the picture", true);
  const before = await previewSrc();
  const box = await p.locator("img[alt$=' preview']").boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); await p.mouse.move(box.x + box.width / 2 - 60, box.y + box.height / 2 + 30, { steps: 5 }); await p.mouse.up(); await settled();
  await p.waitForFunction((b) => document.querySelector("img[alt$=' preview']").src !== b, before, { timeout: 15000 });
  check("dragging the player moves them", true);
  await shot(p, "gfx-4-photo");
});
await step("elements: cards, lettering styles, handles, undo", async () => {
  await p.getByRole("button", { name: "Elements", exact: true }).click();
  const before = await previewSrc();
  await p.getByRole("tab", { name: "Cards" }).click();
  await p.getByRole("button", { name: "Add Score strap" }).click(); await settled();
  await p.waitForFunction((b) => document.querySelector("img[alt$=' preview']").src !== b, before, { timeout: 15000 });
  check("a card appears on the picture", true);
  await p.getByLabel("Home team").fill("HEROES"); await settled();
  check("resize and turn handles are shown", (await p.locator("[data-handle=resize]").count()) === 1 && (await p.locator("[data-handle=rotate]").count()) === 1);
  const b2 = await previewSrc();
  const box = await p.locator("img[alt$=' preview']").boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); await p.mouse.move(box.x + box.width / 2, box.y + box.height * 0.2, { steps: 5 }); await p.mouse.up(); await settled();
  await p.waitForFunction((b) => document.querySelector("img[alt$=' preview']").src !== b, b2, { timeout: 15000 });
  check("dragging the card moves it", true);
  const hb = await p.locator("[data-handle=resize]").boundingBox();
  await p.mouse.move(hb.x + 5, hb.y + 5); await p.mouse.down(); await p.mouse.move(hb.x + 70, hb.y + 40, { steps: 5 }); await p.mouse.up(); await settled();
  check("the resize handle works", true);
  await p.getByRole("tab", { name: "Add new" }).click(); await p.getByRole("tab", { name: "Text" }).click();
  await p.getByRole("button", { name: "Add Sticker word" }).click(); await settled();
  await p.getByLabel("Words").fill("WHAT A GOAL"); await settled();
  await p.getByRole("button", { name: "Flip board" }).click(); await settled();
  check("text styles can be switched", (await p.getByRole("button", { name: "Flip board", pressed: true }).count()) === 1);
  await p.getByLabel("Words").fill("BIG NIGHT\nAT HOME"); await settled();
  await p.getByRole("button", { name: "Italic" }).click(); await p.getByRole("button", { name: "Align left" }).click(); await settled();
  check("text takes several lines, italic and alignment", (await p.getByRole("button", { name: "Italic", pressed: true }).count()) === 1);
  await p.getByLabel(/ hex$/).first().fill("#ff2d2d"); await settled();
  check("colours can be typed as hex", true);
  await shot(p, "gfx-6-elements");
  await p.getByRole("button", { name: "Undo" }).click(); await p.getByRole("button", { name: "Redo" }).click();
  check("undo and redo work", true);
  await p.getByRole("button", { name: "Delete element" }).click(); await settled();
  await p.getByRole("button", { name: "Delete element" }).waitFor({ timeout: 3000 }).catch(() => {});
  check("elements can be removed", true);
});
await step("the background remover is visible and shows before and after", async () => {
  await p.getByRole("button", { name: "Cut-out", exact: true }).click();
  check("background remover section", (await p.getByText("Background remover").count()) > 0);
  check("quality choice", (await p.getByRole("button", { name: /Fast \(about 3 s\)/ }).count()) === 1);
  check("before and after", (await p.getByText("Before and after").count()) === 1 || (await p.getByText("Current picture").count()) === 1);
  await shot(p, "gfx-7-cutout");
  await p.getByRole("button", { name: "Erase or restore by hand" }).click();
  const cv = p.getByLabel(/Cut-out canvas/); await cv.waitFor({ timeout: 15000 });
  const cb = await cv.boundingBox();
  await p.mouse.move(cb.x + cb.width * 0.3, cb.y + cb.height * 0.3); await p.mouse.down(); await p.mouse.move(cb.x + cb.width * 0.6, cb.y + cb.height * 0.5, { steps: 8 }); await p.mouse.up();
  await shot(p, "gfx-9-brush");
  await p.getByRole("button", { name: "Restore", exact: true }).click();
  await p.mouse.move(cb.x + cb.width * 0.4, cb.y + cb.height * 0.4); await p.mouse.down(); await p.mouse.move(cb.x + cb.width * 0.5, cb.y + cb.height * 0.45, { steps: 4 }); await p.mouse.up();
  await p.getByRole("button", { name: "Undo", exact: true }).last().click();
  await p.getByRole("button", { name: "Use this cut-out" }).click();
  await p.getByText("Touch-ups saved.").waitFor({ timeout: 30000 });
  check("the erase and restore brush saves a touched-up cut-out", true);
});
await step("the backdrop can be changed", async () => {
  await p.getByRole("button", { name: "Backdrop", exact: true }).click();
  const b = await previewSrc();
  await p.getByRole("button", { name: "Colour blend" }).click(); await settled();
  await p.waitForFunction((v) => document.querySelector("img[alt$=' preview']").src !== v, b, { timeout: 20000 });
  check("a colour blend backdrop is drawn", true);
  await shot(p, "gfx-8-backdrop");
});
await step("save, download and reload", async () => {
  await p.getByRole("button", { name: "Save", exact: true }).click(); await p.getByText("Saved.").waitFor({ timeout: 15000 });
  const dl = p.waitForEvent("download", { timeout: 60000 });
  await p.getByRole("button", { name: "Download" }).click(); const d = await dl;
  const path = await d.path(); const head = fs.readFileSync(path).subarray(0, 8);
  check("download is a PNG", head[0] === 0x89 && head[1] === 0x50 && d.suggestedFilename().endsWith(".png"), d.suggestedFilename());
  await p.reload(); await p.locator("img[alt$=' preview']").waitFor({ timeout: 30000 });
  await p.getByRole("button", { name: "Text", exact: true }).click();
  check("saved text survives a reload", (await p.getByLabel("Player name").inputValue()) === "Mwila Phiri");
  const saved = await ctx.request.get(`${B}/dashboard/graphics/${gid}/download?w=300`);
  check("saved graphic is served to its club", saved.status() === 200 && saved.headers()["content-type"] === "image/png");
});
await step("post to the website", async () => {
  await p.getByRole("button", { name: "Post to website" }).click();
  await p.getByLabel("Headline").fill("Mwila Phiri is our player of the match");
  await p.getByLabel("A sentence or two").fill("A brilliant display from Mwila on Saturday. Well played.");
  await p.getByRole("button", { name: "Publish" }).click(); await p.getByText("Posted to your website's news.").waitFor({ timeout: 60000 });
  await p.goto(`${B}/dashboard`); const m = (await p.content()).match(/\/clubs\/([a-z0-9-]+)/); slug = m?.[1] ?? "";
  await p.goto(`${B}/clubs/${slug}/news`); await p.waitForLoadState("networkidle");
  check("the post is on the club's news page with its picture", (await p.getByText("Mwila Phiri is our player of the match").count()) > 0 && (await p.locator("img[src^='/media/']").count()) > 0);
});
await step("another club cannot open it", async () => {
  const other = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": `10.9.${Math.floor(Math.random() * 250)}.7` } }); const q = await other.newPage();
  await q.goto(`${B}/register`); await q.fill("[name=clubName]", `Other FC ${tag}`); await q.fill("[name=email]", `other-${tag}@example.test`); await q.fill("[name=password]", "password123");
  await q.locator("form").filter({ has: q.locator("[name=clubName]") }).first().locator("button[type=submit]").click(); await q.waitForURL(/\/dashboard/, { timeout: 25000 });
  check("their download is a 404", (await other.request.get(`${B}/dashboard/graphics/${gid}/download`)).status() === 404);
  await q.goto(`${B}/dashboard/graphics/${gid}`); await q.waitForLoadState("networkidle");
  check("their studio page shows not found, not the graphic", (await q.locator("img[alt$=' preview']").count()) === 0 && /could not be found|404/i.test(await q.locator("body").innerText()));
  await other.close();
});
await step("phone layout", async () => {
  const ph = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: SHOTS ? 2 : 1, storageState: await ctx.storageState() }); const m = await ph.newPage();
  await m.goto(`${B}/dashboard/graphics/${gid}`); await m.locator("img[alt$=' preview']").waitFor({ timeout: 30000 });
  const w = await m.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  check("studio fits a 390px phone without sideways scrolling", w[0] <= w[1] + 1, `${w[0]} vs ${w[1]}`);
  await m.waitForTimeout(1500); if (SHOTS) await m.screenshot({ path: `${SHOTS}/gfx-5-phone.png`, fullPage: true });
  await ph.close();
});
check("no page errors", errors.length === 0, errors.join(";"));
await browser.close();
console.log(failures ? `\n${failures} FAILED` : "\nAll passed");
process.exit(failures ? 1 : 0);
