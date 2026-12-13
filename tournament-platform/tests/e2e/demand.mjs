/** Commercial Exchange phase 6: demand board (anonymous totals), one price to many clubs, industry pages, admin template edit. */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require(process.env.PLAYWRIGHT_PATH ?? "/opt/node-tools/node_modules/playwright"); }

const B = process.env.BASE_URL ?? "http://localhost:3311";
const tag = Date.now().toString(36);
const country = `Demandia ${tag}`;
const browser = await pw.chromium.launch();
let failures = 0;
const check = (name, ok, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? `  (${extra})` : ""}`); if (!ok) failures++; };
const step = async (name, fn) => { try { await fn(); } catch (e) { check(name, false, String(e.message).split("\n")[0]); } };
const page = async (w = 1280) => { const p = await (await browser.newContext({ viewport: { width: w, height: 900 } })).newPage(); p.on("dialog", (d) => d.accept()); return p; };
const settle = (p) => p.waitForLoadState("networkidle");
const formWith = (p, sel) => p.locator("form").filter({ has: p.locator(sel) }).first();
const body = async (p) => (await p.locator("body").innerText()).replace(/\s+/g, " ");

async function club(n) {
  const p = await page();
  await p.goto(`${B}/register`);
  await p.fill("[name=clubName]", `Demand ${n} FC ${tag}`); await p.fill("[name=email]", `dem${n}-${tag}@example.test`); await p.fill("[name=password]", "password123");
  await formWith(p, "[name=clubName]").locator("button[type=submit]").click(); await p.waitForURL(/\/dashboard/, { timeout: 20000 });
  await p.goto(`${B}/dashboard/needs`); await settle(p);
  const f = formWith(p, "[name=detail]");
  await f.locator("[name=kind]").selectOption("transport");
  await f.locator("[name=title]").fill(`Away trip ${n} ${tag}`);
  await f.locator("[name=detail]").fill("Coach for 25 players and staff, there and back in one day.");
  await f.locator("[name=budget]").fill(n === 1 ? "3000" : "2000"); await f.locator("[name=currency]").fill("USD"); await f.locator("[name=country]").fill(country);
  await f.locator("button[type=submit]").click(); await p.waitForURL(/\/dashboard\/needs\/[0-9a-f-]{36}$/, { timeout: 15000 }); await settle(p);
  return { p, need: p.url() };
}
const a = await club(1), b = await club(2);

const sup = await page();
await sup.goto(`${B}/signup?next=/market/new`);
{ const f = formWith(sup, "[name=password]"); await f.locator("[name=email]").fill(`dsup-${tag}@example.test`); await f.locator("[name=password]").fill("password123"); await f.locator("button[type=submit]").click(); await sup.waitForURL((u) => !u.pathname.startsWith("/signup"), { timeout: 20000 }); }
await sup.goto(`${B}/market/new`); await settle(sup);
{ const f = formWith(sup, "[name=title]");
  await f.locator("[name=category]").selectOption("travel"); await f.locator("[name=title]").fill(`Coach hire ${tag}`);
  await f.locator("[name=description]").fill("60-seat coach with driver for match days.");
  await f.locator("[name=priceUnit]").selectOption("day"); await f.locator("[name=price]").fill("1500"); await f.locator("[name=currency]").fill("USD");
  await f.locator("[name=country]").fill(country); await f.locator("[name=adult]").check();
  await f.locator("button[type=submit]").click(); await sup.waitForURL(/\/market\/[0-9a-f-]{36}$/, { timeout: 15000 }); }

const row = async (p) => { await p.goto(`${B}/demand`); await p.getByRole("heading", { level: 1 }).waitFor(); await settle(p); return (await p.locator("tr").filter({ hasText: country }).allInnerTexts()).join(" ").replace(/\s+/g, " "); };

await step("the board totals both clubs' needs and names neither club", async () => {
  const r = await row(sup); const t = await body(sup);
  check("the board totals both clubs' needs and names neither club", /2/.test(r) && r.includes("$5,000") && !t.includes(`Demand 1 FC ${tag}`) && !t.includes(`Demand 2 FC ${tag}`), r);
});

await step("a supplier prices both clubs at once from a matching listing", async () => {
  await sup.goto(`${B}/demand/transport?country=${encodeURIComponent(country)}`); await settle(sup);
  const anon = !(await body(sup)).includes(`Demand 1 FC ${tag}`);
  const f = formWith(sup, "[name=price]");
  await f.locator("[name=currency]").selectOption("USD"); await f.locator("[name=price]").fill("1400");
  await f.locator("[name=note]").fill("Coach, driver and fuel, there and back.");
  await f.locator("button[type=submit]").click(); await sup.getByText("Price sent.").waitFor({ timeout: 15000 });
  await sup.goto(`${B}/me/quotes`); await settle(sup); const q = await body(sup);
  check("a supplier prices both clubs at once from a matching listing", anon && q.includes(`Demand 1 FC ${tag}`) && q.includes(`Demand 2 FC ${tag}`), `anon ${anon}`);
});

await step("each club sees the price; accepting it makes a purchase order", async () => {
  await b.p.goto(b.need); await settle(b.p); const seen = (await body(b.p)).includes("$1,400");
  await a.p.goto(a.need); await settle(a.p);
  await a.p.getByRole("button", { name: "Accept price" }).click(); await a.p.waitForURL(/\/po\/[0-9a-f-]{36}$/, { timeout: 15000 });
  await a.p.getByText("Left to pay").waitFor({ timeout: 15000 });
  check("each club sees the price; accepting it makes a purchase order", seen && (await body(a.p)).includes("$1,400"), `seen ${seen}`);
});

await step("hiding a need takes it off the board", async () => {
  await b.p.goto(b.need); await settle(b.p);
  await b.p.getByRole("button", { name: "Hide from demand board" }).click(); await b.p.getByRole("button", { name: "Show on demand board" }).waitFor({ timeout: 15000 });
  const r = await row(sup);
  check("hiding a need takes it off the board", !r.includes(country) || !r.includes("$2,000"), r);
});

await step("the transport industry page shows live demand and the fee calculation", async () => {
  await sup.goto(`${B}/business`); await settle(sup); const idx = await body(sup);
  await sup.goto(`${B}/business/transport?amount=1000&currency=USD`); await sup.getByRole("heading", { level: 1 }).waitFor(); await settle(sup);
  const t = await body(sup);
  check("the transport industry page shows live demand and the fee calculation", idx.includes("Transport") && /\d+ open needs? from \d+ clubs?/.test(t) && t.includes("$1,000.00") && t.includes("GSN fee") && t.includes("To the other side"), t.slice(0, 300));
});

await step("an admin edits an industry template and the page changes", async () => {
  const admin = await page();
  await admin.goto(`${B}/signup?next=/admin/industries`);
  const s = formWith(admin, "[name=password]"); await s.locator("[name=email]").fill(process.env.E2E_ADMIN_EMAIL); await s.locator("[name=password]").fill("password123"); await s.locator("button[type=submit]").click();
  await admin.waitForURL((u) => !u.pathname.startsWith("/signup"), { timeout: 30000 });
  await admin.goto(`${B}/admin/industries`); await settle(admin);
  const f = admin.locator("form").filter({ has: admin.locator("input[name=name][value^='Transport']") }).first();
  const offer = `Move teams safely ${tag}.`;
  await f.locator("[name=offer]").fill(offer); await f.locator("button[type=submit]").click(); await f.getByText("Saved.").waitFor({ timeout: 15000 });
  await sup.goto(`${B}/business/transport`); await settle(sup);
  check("an admin edits an industry template and the page changes", (await body(sup)).includes(offer));
});

await step("375 px: demand and business pages do not overflow", async () => {
  const p = await page(375); const w = [];
  for (const u of ["/demand", `/demand/transport?country=${encodeURIComponent(country)}`, "/business", "/business/transport?amount=1000&currency=USD"]) { await p.goto(B + u); await settle(p); w.push(await p.evaluate(() => document.documentElement.scrollWidth)); }
  check("375 px: demand and business pages do not overflow", w.every((x) => x <= 375), w.join(","));
});

await browser.close();
console.log(failures ? `${failures} FAILED` : "ALL PASSED");
process.exit(failures ? 1 : 0);
