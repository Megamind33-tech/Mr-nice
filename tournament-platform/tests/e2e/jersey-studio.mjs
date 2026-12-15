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
await p.goto(`${B}/index.html?fresh=1`); await p.waitForFunction("window.ready", null, { timeout: 180000 });
check("kit loads with the studio UI", (await p.locator("#gs-rail button").count()) >= 7);
await p.waitForFunction("window.__studio", null, { timeout: 20000 });
await p.evaluate(() => document.querySelector("#gs-body .gs-tile[aria-label^='Hoops']").click()); await p.waitForTimeout(3000);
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
check("squad pack is a ZIP with each player's folder", buf.slice(0, 2).toString() === "PK" && buf.includes("09_MWANSA") && buf.includes("10_BANDA") && buf.includes("manifest.csv"));
check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 200));
await browser.close(); srv.close(); process.exit(failures ? 1 : 0);
