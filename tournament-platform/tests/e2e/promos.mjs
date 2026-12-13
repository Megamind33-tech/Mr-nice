/** Promotions and per-country behaviour. Run with run-promos.sh (an admin email is set). Assumes today falls in the seeded Christmas window (Dec 1 to 26). */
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
const body = async (p) => (await p.locator("body").innerText()).replace(/\s+/g, " ");
const ctx = async (o = {}) => (await browser.newContext({ viewport: { width: 390, height: 844 }, ...o })).newPage();
const xmas = new Date().getUTCMonth() === 11 && new Date().getUTCDate() <= 26;

await step("a visitor with no known country gets international settings, not one country's", async () => {
  const p = await ctx(); await p.goto(`${B}/region`); await settle(p);
  const t = await body(p);
  check("international, US dollars", /International/.test(t) && /default to USD/.test(t), t.slice(0, 200));
});

await step("a Brazilian browser gets reais and Brazilian dates; the header shows it", async () => {
  const p = await ctx({ locale: "pt-BR", extraHTTPHeaders: { "accept-language": "pt-BR,pt;q=0.9" } }); await p.goto(`${B}/region`); await settle(p);
  const t = await body(p);
  check("Brazil, BRL, from browser language", /Brazil/.test(t) && /default to BRL/.test(t) && /browser language/.test(t));
});

await step("choosing Kenya sticks, shows KES, and the Christmas banner greets Kenya", async () => {
  const p = await ctx(); await p.goto(`${B}/region`); await settle(p);
  await p.locator("select[name=country]").selectOption("KE"); await p.getByRole("button", { name: "Save country" }).click(); await p.waitForURL((u) => new URL(u).pathname === "/"); await settle(p);
  await p.goto(`${B}/region`); await settle(p); const t = await body(p);
  const banner = await p.locator("aside[aria-label=Promotion]").count();
  const bt = banner ? await p.locator("aside[aria-label=Promotion]").innerText() : "";
  check("Kenya chosen, KES; Christmas banner present when in season", /Kenya/.test(t) && /you chose it/.test(t) && /default to KES/.test(t) && (!xmas || /Merry Christmas/.test(bt)), `banner ${banner} "${bt}"`);
});

await step("admin: a promotion for one country only, excluded elsewhere, previewed by country", async () => {
  const a = await ctx();
  await a.goto(`${B}/signup?next=/admin/promotions`);
  const f = a.locator("form").filter({ has: a.locator("[name=password]") }).first();
  await f.locator("[name=email]").fill(process.env.E2E_ADMIN_EMAIL); await f.locator("[name=password]").fill("password123"); await f.locator("button[type=submit]").click();
  await a.waitForURL((u) => new URL(u).pathname === "/admin/promotions", { timeout: 40000 }); await settle(a);
  at = "create";
  const n = a.locator("form").filter({ has: a.getByRole("button", { name: "Create promotion" }) });
  await n.locator("[name=theme]").selectOption("custom"); await n.locator("[name=headline]").fill(`Derby week ${tag}`);
  await n.locator("[name=startsOn]").fill("2026-01-01"); await n.locator("[name=endsOn]").fill("2026-12-31"); await n.locator("[name=yearly]").check();
  await n.locator("[name=priority]").fill("50"); await n.locator("[name=countries]").fill("GH");
  await n.getByRole("button", { name: "Create promotion" }).click(); await n.getByText("Promotion created.").waitFor({ timeout: 15000 });
  at = "bad link";
  await n.locator("[name=headline]").fill(`Bad ${tag}`); await n.locator("[name=ctaLabel]").fill("Go"); await n.locator("[name=ctaHref]").fill("https://elsewhere.example");
  await n.getByRole("button", { name: "Create promotion" }).click(); const refused = await n.getByText("must be a page on GSN").waitFor({ timeout: 10000 }).then(() => true, () => false);
  at = "preview";
  await a.goto(`${B}/admin/promotions?as=GH`); await settle(a); const gh = await body(a);
  await a.goto(`${B}/admin/promotions?as=KE`); await settle(a); const ke = await body(a);
  check("Ghana sees the Ghana-only promotion; Kenya doesn't; an outside link is refused", gh.includes(`Visitors in GH see: Derby week ${tag}`) && !ke.includes(`Visitors in KE see: Derby week`) && refused, `gh ${gh.slice(gh.indexOf("Visitors in"), gh.indexOf("Visitors in") + 80)} refused ${refused}`);
});

await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
