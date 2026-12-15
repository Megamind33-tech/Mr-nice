/**
 * Jersey Studio smoke test. Serves public/jersey-studio on a static port (no app or database needed) and checks the
 * 3D kit loads, a style applies, a photo print layer applies, a squad CSV loads and the squad pack ZIP is built.
 * Needs a WebGL-capable Chromium (SwiftShader works). SHOTS=<dir> saves screenshots.
 */
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require(process.env.PLAYWRIGHT_PATH ?? "/opt/node-tools/node_modules/playwright"); }
const root = path.resolve("public/jersey-studio");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".obj": "text/plain", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(new URL(q.url, "http://x").pathname)); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { "content-type": types[path.extname(f)] ?? "application/octet-stream" }); r.end(d); } }); }).listen(0);
const B = `http://localhost:${srv.address().port}`;
let failures = 0;
const check = (n, ok, x = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${n}${x ? `  (${x})` : ""}`); if (!ok) failures++; };
const browser = await pw.chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, acceptDownloads: true });
const p = await ctx.newPage(); const errors = []; p.on("pageerror", (e) => errors.push(String(e.message)));
await p.goto(`${B}/index.html?fresh=1&cloth=kits/kit-tucked.obj`); await p.waitForFunction("window.ready", null, { timeout: 180000 });
check("kit loads with the studio UI", (await p.locator("#gs-rail button").count()) >= 7);
await p.waitForFunction("window.__studio", null, { timeout: 20000 });
await p.evaluate(() => document.querySelector("#gs-body .gs-tile[aria-label^='Hoops']").click()); await p.waitForTimeout(3000);
check("the garment loads with its panels (no URL parameters needed)", await p.evaluate(() => window.__studio.panels().length >= 12));
check("a one-click style applies", await p.evaluate(() => window.__studio.state().DS.layers.body.length === 1));
await p.click("#gs-rail button:nth-child(4)"); await p.waitForTimeout(500);
check("photo prints are listed", (await p.locator("#gs-body .gs-tile").count()) >= 7);
fs.writeFileSync("/tmp/squad-smoke.csv", "number,name,size,quantity\n9,Mwansa,L,1\n10,Banda,M,2\n");
await p.click("#gs-rail button:nth-child(7)"); await p.setInputFiles("#sq-file", "/tmp/squad-smoke.csv"); await p.waitForTimeout(800);
check("squad CSV loads", await p.evaluate(() => window.__studio.state().DS.squad.length === 2));
await p.click("#gs-rail button:nth-child(6)"); await p.click("#gs-body .gs-tile[aria-label^='Number']");
await p.evaluate(() => window.__studio.setView(Math.PI, 0.06, 3.5)); await p.click("canvas.gl", { position: { x: 500, y: 260 } }); await p.waitForTimeout(2500);
await p.click("#gs-rail button:nth-child(7)");
const [d] = await Promise.all([p.waitForEvent("download", { timeout: 600000 }), p.click("#sq-exp")]);
const buf = fs.readFileSync(await d.path());
check("squad pack is a ZIP with each player's folder", buf.slice(0, 2).toString() === "PK" && buf.includes("09_MWANSA") && buf.includes("10_BANDA") && buf.includes("manifest.csv") && buf.includes("shared/front_6000ppm.png") && buf.includes("09_MWANSA/back_6000ppm.png"));
// Every shirt shape loads with all its panels, and the Kit tab switches between them keeping the design.
{
  const shapes = ["tucked", "untucked", "tucked-crew", "untucked-crew", "tucked-long", "untucked-long", "tucked-crew-long", "untucked-crew-long"];
  for (const k of shapes) {
    const pp = await ctx.newPage(); const er = []; pp.on("pageerror", (e) => er.push(String(e.message)));
    await pp.goto(`${B}/index.html?fresh=1&cloth=kits/kit-${k}.obj`); await pp.waitForFunction("window.ready", null, { timeout: 180000 });
    check(`shape ${k} loads with its panels`, (await pp.evaluate(() => window.__studio.panels().length)) >= 14 && er.length === 0, er.join(" | ").slice(0, 120));
    await pp.close();
  }
  const pk = await ctx.newPage(); await pk.goto(`${B}/index.html?fresh=1`); await pk.waitForFunction("window.ready", null, { timeout: 180000 });
  await pk.evaluate(() => document.querySelector("#gs-body .gs-tile[aria-label^='Hoops']").click()); await pk.waitForTimeout(2500);
  await pk.getByText("Kit", { exact: true }).last().click(); await pk.waitForTimeout(400);
  await pk.getByRole("button", { name: "Crew neck", exact: true }).click(); await pk.waitForFunction(() => /kit-crew/.test(location.search) || /(kit|flat)-(un)?tucked-crew/.test(decodeURIComponent(location.search)), null, { timeout: 30000 });
  await pk.waitForFunction("window.ready && window.__studio", null, { timeout: 180000 });
  await pk.getByText("Kit", { exact: true }).last().click(); await pk.waitForTimeout(400);
  await pk.getByRole("button", { name: "Long sleeve", exact: true }).click(); await pk.waitForFunction(() => /(kit|flat)-(un)?tucked-crew-long/.test(decodeURIComponent(location.search)), null, { timeout: 30000 });
  await pk.waitForFunction("window.ready && window.__studio", null, { timeout: 180000 });
  check("switching to crew neck and long sleeves keeps the design", await pk.evaluate(() => window.__studio.state().DS.layers.body.length === 1 && window.__studio.panels().length >= 12));
}
// Save to the club: the studio opened from GSN loads its design and the order's squad, and saves a design the server accepts.
{
  const { cleanJersey } = await import("../../src/lib/kit/jersey.ts");
  const DID = "11111111-1111-4111-8111-111111111111", OID = "22222222-2222-4222-8222-222222222222";
  const doc = { v: 1, cloth: "untucked", whole: true, fabric: "satin", KIT: { primary: "#115599", trim: "#ffffff", accent: "#ffffff", panel: "#0a3a66", bottom: "#115599", sock: "#115599", stripes: 0 }, DS: { layers: { body: [{ kind: "pat", id: "hoops", c: "second", sc: 1, op: 1, dx: 0, dy: 0, rot: 0, hide: false }], sleeve: [], shorts: [], socks: [] }, decals: [], sleeve: null, hideCrest: false, hideNum: false, c2: "#f5c400", guides: false, size: "M" }, images: {} };
  let saved = null;
  const p2 = await ctx.newPage(); const errs2 = []; p2.on("pageerror", (e) => errs2.push(String(e.message)));
  const j = (b, st = 200) => ({ status: st, contentType: "application/json", body: JSON.stringify(b) });
  await p2.route("**/api/kit/jersey/" + DID, (r) => { if (r.request().method() === "GET") return r.fulfill(j({ id: DID, name: "Home kit", doc })); saved = r.request().postDataJSON(); return r.fulfill(j({ id: DID, name: saved.name, attached: true })); });
  await p2.route("**/api/kit/" + OID + "/lines.json", (r) => r.fulfill(j({ order: OID, designId: DID, lines: [{ name: "BANDA", number: 10, size: "L", quantity: 1 }, { name: "PHIRI", number: 7, size: "M", quantity: 2 }] })));
  await p2.goto(`${B}/index.html?fresh=1&gsn=1&order=${OID}&design=${DID}`); await p2.waitForFunction("window.ready", null, { timeout: 180000 });
  await p2.waitForFunction("window.__studio && window.__studio.state().DS.layers.body.length === 1 && window.__studio.state().DS.squad.length === 2", null, { timeout: 150000 });
  check("a saved design and the order's squad load from the club account", await p2.evaluate(() => window.__studio.state().KIT.primary === "#115599"));
  check("the Save button shows only inside GSN", await p2.locator("#gs-save").isVisible() && !(await p.locator("#gs-save").isVisible()));
  await p2.click("#gs-save"); await p2.waitForFunction(() => /Saved to your club/.test(document.getElementById("gs-msg").textContent), null, { timeout: 15000 });
  check("saving sends a design the server accepts, with the order and a preview", Boolean(saved) && saved.order === OID && cleanJersey(saved.doc).ok && /^data:image\/jpeg;base64,/.test(saved.preview) && saved.preview.length < 120000 && !("squad" in saved.doc.DS), saved ? String(saved.preview?.length) : "nothing sent");
  check("an order adds a Send print files menu item", (await p2.locator("#m-send").count()) === 1 && (await p.locator("#m-send").count()) === 0);
  check("no page errors on the GSN page", errs2.length === 0, errs2.join(" | ").slice(0, 200));
}
check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 200));
await browser.close(); srv.close(); process.exit(failures ? 1 : 0);
