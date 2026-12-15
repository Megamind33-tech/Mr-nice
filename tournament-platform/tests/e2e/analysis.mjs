/**
 * Match analysis journey: upload a video, a real worker tracks it, mark the pitch, the worker measures it, the viewer
 * opens lenses and saves a clip. Needs the dev server started with ANALYSIS_WORKER_TOKEN, and for the worker steps:
 *   ANALYSIS_PY=/path/to/venv/bin/python ANALYSIS_WEIGHTS=weights.pt ANALYSIS_CLIP=clip.mp4
 */
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import fs from "node:fs";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require(process.env.PLAYWRIGHT_PATH ?? "/opt/node-tools/node_modules/playwright"); }
const B = process.env.BASE_URL ?? "http://localhost:3311", SHOTS = process.env.SHOTS, tag = Date.now().toString(36);
const TOKEN = process.env.ANALYSIS_WORKER_TOKEN ?? "e2e-worker-token-0123456789";
const { ANALYSIS_PY, ANALYSIS_WEIGHTS, ANALYSIS_CLIP } = process.env;
const browser = await pw.chromium.launch();
let failures = 0;
const check = (n, ok, x = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${n}${x ? `  (${x})` : ""}`); if (!ok) failures++; };
const step = async (n, fn) => { try { await fn(); } catch (e) { check(n, false, String(e.message).split("\n")[0]); } };
const shot = (p, n) => (SHOTS ? p.screenshot({ path: `${SHOTS}/${n}.png` }) : null);
const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 }, extraHTTPHeaders: { "x-forwarded-for": ip } })).newPage();
const errs = []; page.on("pageerror", (e) => errs.push(String(e.message)));
await page.goto(`${B}/register`);
await page.fill("[name=clubName]", `Analysis FC ${tag}`); await page.fill("[name=email]", `analysis-${tag}@example.test`); await page.fill("[name=password]", "password123");
await page.locator("form").filter({ has: page.locator("[name=clubName]") }).locator("button[type=submit]").click(); await page.waitForURL(/\/dashboard/, { timeout: 20000 });

await step("the worker API is closed without the secret", async () => {
  const r = await fetch(`${B}/api/analysis/worker/claim`, { method: "POST" });
  const r2 = await fetch(`${B}/api/analysis/worker/claim`, { method: "POST", headers: { Authorization: "Bearer wrong-wrong-wrong-wrong" } });
  check("claim without or with a wrong token is refused", r.status === 401 && r2.status === 401, `${r.status}/${r2.status}`);
});
await step("a non-video is refused", async () => {
  const r = await page.request.post(`${B}/api/analysis?title=x&rights=1`, { data: Buffer.from("not a video at all, just text") });
  check("text file rejected", r.status() === 415, String(r.status()));
});
let id = "";
await step("upload a video", async () => {
  const clip = ANALYSIS_CLIP && fs.existsSync(ANALYSIS_CLIP) ? fs.readFileSync(ANALYSIS_CLIP) : Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(40)]);
  const r = await page.request.post(`${B}/api/analysis?title=${encodeURIComponent("Test match " + tag)}&rights=1`, { data: clip, headers: { "content-type": "application/octet-stream" } });
  const j = await r.json(); id = j.id;
  check("upload accepted and a job created", r.status() === 200 && !!id, JSON.stringify(j));
  await page.goto(`${B}/dashboard/analysis`);
  await page.getByText("Test match " + tag).waitFor({ timeout: 15000 });
  check("job listed as waiting", await page.getByText(/Waiting for the analysis worker/).first().isVisible());
});
await step("another club cannot open the video or data", async () => {
  const other = await (await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": ip } })).newPage();
  const v = await other.request.get(`${B}/api/analysis/${id}/video`), d = await other.request.get(`${B}/api/analysis/${id}/data`);
  check("anonymous visitors get 404", v.status() === 404 && d.status() === 404, `${v.status()}/${d.status()}`);
});

if (!ANALYSIS_PY || !ANALYSIS_WEIGHTS || !ANALYSIS_CLIP) {
  console.log("SKIP  worker steps (set ANALYSIS_PY, ANALYSIS_WEIGHTS, ANALYSIS_CLIP)");
} else {
  const worker = spawn(ANALYSIS_PY, ["-m", "worker.serve", "--weights", ANALYSIS_WEIGHTS, "--stride", "5", "--poll", "2"], { cwd: "analysis-worker", env: { ...process.env, ANALYSIS_API: B, ANALYSIS_WORKER_TOKEN: TOKEN } });
  let log = ""; worker.stdout.on("data", (d) => (log += d)); worker.stderr.on("data", (d) => (log += d));
  const waitFor = async (re, ms) => { const end = Date.now() + ms; while (Date.now() < end) { await page.goto(`${B}/dashboard/analysis/${id}`); if (await page.getByText(re).first().isVisible().catch(() => false)) return true; await page.waitForTimeout(3000); } return false; };
  try {
    await step("the worker tracks the video", async () => check("job reaches tracked", await waitFor(/Mark the pitch to measure|Tracked\./, 240000), log.split("\n").slice(-3).join(" | ")));
    await step("viewer shows video, boxes and lenses", async () => {
      await page.goto(`${B}/dashboard/analysis/${id}`);
      await page.locator("video").waitFor();
      await page.waitForFunction(() => { const v = document.querySelector("video"); return v && v.readyState >= 2; }, null, { timeout: 30000 });
      await page.evaluate(() => { const v = document.querySelector("video"); v.currentTime = 1; });
      await page.waitForTimeout(800);
      const painted = await page.evaluate(() => { const c = document.querySelector("canvas"); const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; });
      check("overlay draws player boxes", painted > 500, String(painted));
      await page.getByText("Fine-tune what is drawn").click();
      check("metre lenses are locked before calibration", await page.getByRole("button", { name: "Speed", exact: true }).isDisabled());
      await shot(page, "analysis-viewer-tracked");
    });
    await step("mark the pitch and measure", async () => {
      await page.getByRole("button", { name: "Show the pitch" }).first().click();
      const frame = page.getByLabel(/Video frame/);
      await frame.waitFor();
      const box = await frame.boundingBox();
      for (const [fx, fy] of [[0.08, 0.35], [0.1, 0.9], [0.9, 0.35], [0.88, 0.9], [0.5, 0.6]]) await frame.click({ position: { x: box.width * fx, y: box.height * fy } });
      await shot(page, "analysis-calibrate");
      await page.getByRole("button", { name: "Done, measure the match" }).click();
      check("job reaches ready", await waitFor(/^Ready$|Pitch radar/, 120000) || (await page.getByLabel("Pitch radar").isVisible().catch(() => false)), log.split("\n").slice(-3).join(" | "));
    });
    await step("lenses unlock and draw on the radar", async () => {
      await page.goto(`${B}/dashboard/analysis/${id}`);
      await page.getByLabel("Pitch radar").waitFor({ timeout: 30000 });
      if (!(await page.getByRole("button", { name: "Speed", exact: true }).isVisible())) await page.getByText("Fine-tune what is drawn").click();
      for (const n of ["Speed", "Pressing", "Spaces", "Shape", "Possession"]) await page.getByRole("button", { name: n, exact: true }).click();
      await page.evaluate(() => { document.querySelector("video").currentTime = 2; });
      await page.waitForTimeout(1000);
      check("radar painted", await page.getByLabel("Pitch radar").evaluate((c) => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n > 1000; }));
      await page.getByRole("button", { name: /^Players$/ }).last().click();
      check("per-player table has distances", (await page.locator("button", { hasText: /km/ }).count()) > 3);
      await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, "analysis-viewer-measured"); await page.screenshot({ path: SHOTS ? `${SHOTS}/analysis-viewer-full.png` : undefined, fullPage: true });
    });
    await step("save a clip and see it again after reload", async () => {
      await page.getByRole("button", { name: /^Clips/ }).click();
      await page.getByRole("button", { name: "Press won" }).click();
      await page.getByPlaceholder("Coaching note (optional)").fill("Forward closed the keeper early");
      await page.getByRole("button", { name: "Save clip" }).click();
      await page.getByText("Forward closed the keeper early").waitFor();
      await page.reload(); await page.getByRole("button", { name: /^Clips/ }).click();
      check("clip persisted", await page.getByText("Forward closed the keeper early").isVisible());
      await page.getByRole("button", { name: /Share with players/ }).click();
      const link = await page.locator('a[href^="https://wa.me/"]').getAttribute("href");
      const url = decodeURIComponent(link.split("text=")[1]).match(/https?:\/\/\S+/)[0];
      const anon = await (await browser.newContext()).newPage();
      await anon.goto(url);
      check("player link shows the clip without login", await anon.getByText("Forward closed the keeper early").isVisible() && (await anon.request.get(url.replace("/clip/", "/api/analysis/clip/") + "/video", { headers: { Range: "bytes=0-99" } })).status() === 206);
      check("bad player link is 404", (await anon.goto(url.slice(0, -3) + "xyz"))?.status() === 404);
      await anon.close();
      await page.getByRole("button", { name: /Stop sharing/ }).click(); await page.waitForTimeout(800);
      const gone = await (await browser.newContext()).newPage();
      check("stopped link no longer works", (await gone.goto(url))?.status() === 404); await gone.close();
      await page.getByRole("button", { name: "Draw", exact: true }).click();
      const surf = page.getByLabel("Drawing surface"); await surf.waitFor();
      // The video can be taller than the window: aim only at the part that is on screen.
      const at = async (fx, fy) => { const b = await surf.boundingBox(), vh = page.viewportSize().height; const top = Math.max(b.y, 70), bot = Math.min(b.y + b.height, vh - 10); return { x: b.x + b.width * fx, y: top + (bot - top) * fy }; };
      const drag = async (a2, b2) => { const p1 = await at(...a2), p2 = await at(...b2); await page.mouse.move(p1.x, p1.y); await page.mouse.down(); await page.mouse.move(p2.x, p2.y, { steps: 6 }); await page.mouse.up(); };
      await page.getByRole("button", { name: "Arrow", exact: true }).click(); await drag([0.2, 0.3], [0.5, 0.4]);
      await page.getByRole("button", { name: "Circle", exact: true }).click(); await drag([0.7, 0.3], [0.75, 0.36]);
      await page.getByRole("button", { name: "Text", exact: true }).click();
      { const p3 = await at(0.3, 0.6); await page.mouse.click(p3.x, p3.y); }
      await page.getByLabel("Text to write on the video").fill("Space here"); await page.keyboard.press("Enter");
      await page.getByRole("button", { name: /Show their back line/ }).click();
      await page.getByRole("button", { name: /Draw this moment for me/ }).click();
      await page.waitForFunction(() => /(\d+) in total/.test(document.body.innerText) && Number(/(\d+) in total/.exec(document.body.innerText)[1]) >= 5);
      await page.getByLabel("Drawing surface").scrollIntoViewIfNeeded(); await page.evaluate(() => window.scrollTo?.(0, 0)); await page.locator("[aria-label=\"Drawing surface\"]").evaluate((el) => el.scrollIntoView({ block: "start" })); await shot(page, "analysis-draw");
      await page.waitForTimeout(1500);
      await page.reload();
      await page.getByRole("button", { name: "Draw", exact: true }).click();
      check("drawings are saved and come back after reload", Number(/(\d+) in total/.exec(await page.locator("body").innerText())?.[1] ?? 0) >= 5);
      await page.getByRole("button", { name: /Done drawing/ }).click();
      const panel = page.getByLabel("Analyst");
      check("analyst dashboard shows team bars", await panel.getByText("Possession %").first().isVisible() && await panel.getByText("Game momentum").isVisible());
      await shot(page, "analysis-dashboard");
      await panel.getByRole("button", { name: /Read of the game/ }).click();
      check("read of the game lists both teams", await panel.getByText("Our team").isVisible() && await panel.getByText(/how to beat them/).isVisible());
      await shot(page, "analysis-insights");
      await panel.getByRole("button", { name: /Player reports/ }).click();
      check("player report shows physical stats", await panel.getByText("Speed zones").isVisible().catch(() => false) || await panel.getByText("Top speed").first().isVisible());
      await panel.getByRole("button", { name: /Tag board/ }).click();
      await page.keyboard.press("1");
      await page.getByText(/^Attack saved at/).waitFor({ timeout: 8000 });
      check("tag board hotkey saves a clip", true);
      await page.getByRole("button", { name: "Halftime", exact: true }).click();
      check("halftime report opens with talking points", await page.getByText("What to tell the team").isVisible() && await page.getByText("Our share of the ball").first().isVisible());
      await shot(page, "analysis-halftime");
      await page.getByRole("button", { name: "Close" }).click();
      const dl = page.waitForEvent("download", { timeout: 60000 }).catch(() => null);
      await page.getByRole("button", { name: /^Export/ }).click();
      const file = await dl;
      const path = file ? await file.path() : null;
      check("video exports", !!file && (await import("node:fs")).statSync(path).size > 20000, file ? file.suggestedFilename() : "no download");
      if (file) await file.saveAs((process.env.SHOTS ?? "/tmp") + "/export-sample." + file.suggestedFilename().split(".").pop());
    });
  } finally { worker.kill(); }
}
await page.goto(`${B}/dashboard/analysis`); await page.waitForTimeout(2500); await shot(page, "analysis-list");
check("no page errors", errs.length === 0, errs.slice(0, 2).join(" | "));
await browser.close();
console.log(failures ? `\n${failures} FAILED` : "\nAll passed");
process.exit(failures ? 1 : 0);
