/**
 * Jersey Studio on the running app: save a design to the club, attach it to an order, send print files, and download them as the printer.
 *   ADMIN_EMAILS=admin-<TAG>@example.test npx next dev -p 3411     # throwaway PGlite data in .data
 *   TAG=<TAG> BASE_URL=http://localhost:3411 node tests/e2e/jersey-order.mjs      (SHOTS_DIR=<dir> saves screenshots)
 */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require(process.env.PLAYWRIGHT_PATH ?? "/opt/node-tools/node_modules/playwright"); }
const RUN = Date.now().toString(36);
const B = process.env.BASE_URL ?? "http://localhost:3411", TAG = process.env.TAG, SHOTS = process.env.SHOTS_DIR;
if (!TAG) throw new Error("Set TAG to the suffix of ADMIN_EMAILS (admin-<TAG>@example.test).");
const browser = await pw.chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
let failures = 0;
const check = (n, ok, x = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${n}${x ? `  (${x})` : ""}`); if (!ok) failures++; };
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}.png` }); };
const newPage = async () => (await browser.newContext({ viewport: { width: 1500, height: 900 }, acceptDownloads: true })).newPage();
const form = (p, sel) => p.locator("form").filter({ has: p.locator(sel) }).first();
const settle = (p) => p.waitForLoadState("networkidle");
try {
  // 1. an admin lists a print shop
  const a = await newPage(); await a.goto(`${B}/login`);
  await a.fill("[name=email]", `admin-${TAG}@example.test`); await a.fill("[name=password]", "password123");
  await form(a, "[name=password]").locator("button[type=submit]").click();
  if (!(await a.waitForURL((u) => !/\/login/.test(u.pathname), { timeout: 15000 }).then(() => true).catch(() => false))) {
    await a.goto(`${B}/register`); await a.fill("[name=clubName]", `Admin FC ${TAG}`); await a.fill("[name=email]", `admin-${TAG}@example.test`); await a.fill("[name=password]", "password123");
    await form(a, "[name=clubName]").locator("button[type=submit]").click(); await a.waitForURL(/\/dashboard/, { timeout: 60000 });
  }
  await a.goto(`${B}/admin/printers`);
  const pf = form(a, "[name=country]"); await pf.locator("[name=name]").fill(`Studio Prints ${RUN}`); await pf.locator("[name=city]").fill("Lusaka"); await pf.locator("[name=country]").fill("ZM");
  await pf.locator("button[type=submit]").click(); await settle(a);
  const link = await a.locator(`input[aria-label='Private link for Studio Prints ${RUN}']`).inputValue();
  check("a print shop is listed with a private link", /\/printer\//.test(link), link.replace(/\/printer\/.*/, "/printer/…"));
  const token = link.split("/printer/")[1];

  // 2. a club opens the studio, designs, saves
  const p = await newPage(); const errs = []; p.on("pageerror", (e) => errs.push(String(e.message)));
  await p.goto(`${B}/register`);
  await p.fill("[name=clubName]", `Kit FC ${RUN}`); await p.fill("[name=email]", `kit-${RUN}@example.test`); await p.fill("[name=password]", "password123");
  await form(p, "[name=clubName]").locator("button[type=submit]").click(); await p.waitForURL(/\/dashboard/, { timeout: 60000 });
  await p.goto(`${B}/kit-studio`);
  const fr = p.frameLocator("iframe");
  const frame = await (await p.waitForSelector("iframe")).contentFrame();
  await frame.waitForFunction("window.ready", null, { timeout: 240000 });
  check("the studio opens inside the app, signed in", await frame.locator("#gs-save").isVisible());
  await frame.evaluate(() => document.querySelector("#gs-body .gs-tile[aria-label^='Hoops']").click()); await p.waitForTimeout(2500);
  await frame.evaluate(() => document.querySelector("#gs-rail button:nth-child(8)")?.click());
  await frame.locator("#gs-save").click();
  await frame.waitForFunction(() => /Saved to your club/.test(document.getElementById("gs-msg").textContent), null, { timeout: 30000 });
  const url = await frame.evaluate(() => location.search);
  check("saving to the club account works", /design=[0-9a-f-]{36}/.test(url), url);
  await shot(p, "studio-saved");
  await p.goto(`${B}/dashboard/kit`); await settle(p);
  const card = p.locator("a[href^='/kit-studio?design=']").first();
  check("the saved design shows on the Jerseys page with its preview", (await card.count()) === 1 && (await card.locator("img[src^='data:image/jpeg']").count()) === 1);
  await shot(p, "jerseys-page");

  // 3. an order with one player, then open the studio from it
  await p.goto(`${B}/dashboard/kit/orders/new`);
  await p.locator("[name=printer]").selectOption({ label: `Studio Prints ${RUN}, Lusaka` });
  await form(p, "[name=printer]").locator("button[type=submit]").click(); await p.waitForURL(/\/dashboard\/kit\/orders\/[0-9a-f-]{36}/, { timeout: 30000 });
  const orderId = p.url().match(/orders\/([0-9a-f-]{36})/)[1];
  const lf = form(p, "[name=quantity]"); await lf.locator("[name=name]").fill("Mwansa"); await lf.locator("[name=number]").fill("9"); await lf.locator("[name=size]").selectOption("L");
  await lf.locator("button[type=submit]").click(); await settle(p);
  check("the order has a player line", (await p.locator("main").innerText()).includes("MWANSA") || (await p.locator("main").innerText()).includes("Mwansa"));
  await p.goto(`${B}/kit-studio?order=${orderId}`);
  const f2 = await (await p.waitForSelector("iframe")).contentFrame();
  await f2.waitForFunction("window.ready", null, { timeout: 240000 });
  await f2.locator("#gs-save").click();
  await f2.waitForFunction(() => /attached to the order|Saved to your club/.test(document.getElementById("gs-msg").textContent), null, { timeout: 30000 });
  await p.waitForTimeout(500);
  await f2.waitForFunction("window.__studio && window.__studio.state().DS.squad.length === 1", null, { timeout: 30000 });
  check("opened from the order, the squad loads from the order", true);
  await p.goto(`${B}/dashboard/kit/orders/${orderId}`); await settle(p);
  check("the order shows the Jersey Studio design with an edit link", (await p.locator("a[href^='/kit-studio?order=']").count()) === 1);
  await shot(p, "order-draft");

  // 4. send the print files, then the printer downloads them
  await p.goto(`${B}/kit-studio?order=${orderId}`);
  const f3 = await (await p.waitForSelector("iframe")).contentFrame();
  await f3.waitForFunction("window.ready", null, { timeout: 240000 });
  await f3.waitForFunction("window.__studio.state().DS.squad.length === 1", null, { timeout: 30000 });
  await f3.locator("#b-exp").click(); await f3.locator("#m-send").click();
  await f3.waitForFunction(() => /Print files sent|Export stopped|failed/.test(document.getElementById("gs-msg").textContent), null, { timeout: 900000 });
  const msg = await f3.locator("#gs-msg").innerText();
  check("print files are sent to the order", /Print files sent/.test(msg), msg);
  await p.goto(`${B}/dashboard/kit/orders/${orderId}`); await settle(p);
  check("the order lists the attached print files", (await p.locator("a[href$='pack.zip']").count()) === 1);
  p.on("dialog", (d) => d.accept());
  const send = p.getByRole("button", { name: "Send to printer", exact: true }).first();
  await send.click(); await p.waitForTimeout(500);
  await settle(p); await p.waitForTimeout(1500);
  const pr = await newPage(); await pr.goto(`${B}/printer/${token}/orders/${orderId}`); await settle(pr);
  const zip = pr.locator("a[href*='pack.zip']");
  check("the printer sees the print files on their order", (await zip.count()) === 1);
  await shot(pr, "printer-order");
  const [dl] = await Promise.all([pr.waitForEvent("download", { timeout: 60000 }), zip.first().click()]);
  const buf = (await import("node:fs")).readFileSync(await dl.path());
  check("the printer downloads a ZIP with the player's folder and manifest", buf.slice(0, 2).toString() === "PK" && buf.includes("manifest.csv") && buf.includes("shared/front_6000ppm.png") && buf.length > 200000, `${(buf.length / 1024).toFixed(0)} KB`);
  if (SHOTS) (await import("node:fs")).writeFileSync(`${SHOTS}/pack.zip`, buf);
  const anon = await (await newPage()).request.get(`${B}/api/kit/${orderId}/pack.zip`);
  check("without the printer link the download is refused", anon.status() === 404);
  check("no page errors", errs.length === 0, errs.join(" | ").slice(0, 200));
} catch (e) { check("journey ran to the end", false, String(e.message).split("\n")[0]); }
await browser.close(); process.exit(failures ? 1 : 0);
