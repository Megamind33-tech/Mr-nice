/** GSN Awards: fans nominate, the panel shortlists from nominations, fans vote once with tallies hidden, the jury adds its share, winners are announced. */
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
const formWith = (p, sel) => p.locator("form").filter({ has: p.locator(sel) }).first();
const phone = async () => (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
const desk = async () => (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
const body = async (p) => (await p.locator("body").innerText()).replace(/\s+/g, " ");
async function topUp(p, back) {
  await p.goto(`${B}/me/wallet`); await settle(p);
  const f = formWith(p, "[name=grands]");
  await f.locator('[name=grands][value="100"]').check({ force: true }); await f.locator('[name=provider][value="test"]').check(); await f.locator("[name=adult]").check();
  await f.getByRole("button", { name: "Continue to payment" }).click();
  await p.waitForURL(/\/pay\/test\//, { timeout: 15000 }); await p.getByRole("button", { name: "Approve with mobile money" }).click(); await p.waitForURL(/\/billing\/return\//, { timeout: 15000 });
  await p.goto(`${B}${back}`); await settle(p);
}

async function signup(p, email, next) {
  await p.goto(`${B}/signup?next=${encodeURIComponent(next)}`);
  const f = formWith(p, "[name=password]"); await f.locator("[name=email]").fill(email); await f.locator("[name=password]").fill("password123"); await f.locator("button[type=submit]").click();
  await p.waitForURL((u) => !new URL(u).pathname.startsWith("/signup"), { timeout: 40000 });
}

const NAME = `GSN Awards T${tag}`;
const admin = await desk(); admin.on("dialog", (d) => d.accept());
const ed = admin.getByTestId("edition-admin").filter({ hasText: NAME });
const advance = async (label) => { await ed.getByRole("button", { name: label }).click(); await ed.getByRole("button", { name: label }).waitFor({ state: "detached", timeout: 15000 }); };
let cat = "", fans = [];

await step("the panel creates an edition and an award, then opens nominations", async () => {
  await signup(admin, process.env.E2E_ADMIN_EMAIL, "/admin/awards");
  await admin.goto(`${B}/admin/awards`); await settle(admin);
  const f = formWith(admin, "[name=jury]"); await f.locator("[name=name]").fill(NAME); await f.locator("[name=jury]").fill("50"); await f.locator("[name=intro]").fill("The players, clubs and moments of the year, chosen by fans.");
  await f.getByRole("button", { name: "Create edition" }).click(); await ed.waitFor({ timeout: 15000 });
  const before = await (await admin.request.get(`${B}/awards`)).text();
  const c = ed.locator("form").filter({ has: admin.locator("[name=kind]") }); await c.locator("[name=name]").fill("Player of the Year"); await c.locator("[name=kind]").selectOption("player");
  await c.getByRole("button", { name: "Add award" }).click(); await ed.getByText(/Player of the Year · Player/).waitFor({ timeout: 15000 });
  await advance("Open nominations");
  const pub = await phone(); await pub.goto(`${B}/awards`); await settle(pub); const t = await body(pub);
  cat = await pub.getByRole("link", { name: "Nominate now" }).getAttribute("href"); await pub.close();
  check("the panel creates an edition and an award, then opens nominations", /Coming soon/.test(before) && t.includes(NAME) && /Nominations open/.test(t) && /Nominate · 0 so far/.test(t) && /\/awards\/.+\/player-of-the-year$/.test(cat), `${cat} nom ${/Nominations open/.test(t)} zero ${/Nominate · 0 so far/.test(t)} ${t.slice(0, 300)}`);
});

await step("fans nominate with reasons; a thin reason is refused; the same person groups together", async () => {
  const reason = "Captained the side through every round and scored in the final.";
  for (const [i, name] of [["1", "Ann Banda"], ["2", "ann  banda"], ["3", "Joe Phiri"]]) {
    const p = await phone(); await signup(p, `aw${i}-${tag}@example.test`, cat); await settle(p); fans.push(p);
    if (i === "1") { const t0 = await body(p); check("a new account without Grands is asked to top up before nominating", /members who hold Grands/.test(t0) && (await p.locator("[name=reason]").count()) === 0, t0.slice(0, 200)); }
    await topUp(p, cat);
    const f = formWith(p, "[name=reason]");
    if (i === "1") { await f.locator("[name=name]").fill(name); await f.locator("[name=reason]").fill("great"); await f.getByRole("button", { name: "Send nomination" }).click(); await f.getByText(/at least 20 characters/).waitFor({ timeout: 15000 }); }
    await f.locator("[name=name]").fill(name); await f.locator("[name=reason]").fill(reason); await f.getByRole("button", { name: "Send nomination" }).click();
    await f.getByText("Nomination received. Thank you.").waitFor({ timeout: 15000 });
  }
  await admin.reload(); await settle(admin); const t = await body(admin);
  check("fans nominate with reasons; a thin reason is refused; the same person groups together", /Ann Banda 2 nominations/.test(t) && /Joe Phiri 1 nomination/.test(t), t.match(/What fans nominated.{0,120}/)?.[0]);
});

await step("voting can't open without two finalists; the panel shortlists from nominations", async () => {
  await advance("Close nominations and shortlist");
  await ed.getByRole("button", { name: "Open voting" }).click(); await ed.getByText(/needs at least two finalists/).waitFor({ timeout: 15000 });
  for (const n of ["Ann Banda", "Joe Phiri"]) { const li = ed.locator("li").filter({ hasText: n }).filter({ has: admin.getByRole("button", { name: "Make finalist" }) }).first(); await li.getByRole("button", { name: "Make finalist" }).click(); await admin.waitForTimeout(400); await settle(admin); }
  await admin.reload(); await settle(admin);
  check("voting can't open without two finalists; the panel shortlists from nominations", /Finalists \(2\)/.test(await body(admin)));
  await advance("Open voting");
});

await step("fans vote once; tallies stay hidden while voting is open", async () => {
  for (const [p, who] of [[fans[0], "Ann Banda"], [fans[1], "Ann Banda"], [fans[2], "Joe Phiri"]]) {
    await p.goto(B + cat); await settle(p); const f = formWith(p, "[name=finalist]");
    await f.getByLabel(who).check({ force: true }); await f.getByRole("button", { name: "Cast my vote" }).click(); await p.getByText("Your vote").first().waitFor({ timeout: 15000 });
  }
  await fans[0].reload(); await settle(fans[0]); const t = await body(fans[0]);
  check("fans vote once; tallies stay hidden while voting is open", (await fans[0].locator("[name=finalist]").count()) === 0 && /3 votes cast/.test(t) && /Ann Banda\s*Your vote/.test(t) && !/%/.test(t.split("Vote")[1] ?? ""), t.match(/votes cast.{0,80}/)?.[0]);
});

await step("the jury adds its share: fans 2-1 for Ann, jury 1-3 for Joe, Joe wins on the combined score", async () => {
  await advance("Close voting and count");
  for (const [n, pts] of [["Ann Banda", "10"], ["Joe Phiri", "30"]]) {
    const li = ed.locator("li").filter({ hasText: n }).filter({ has: admin.locator("[name=points]") }).first();
    await li.locator("[name=points]").fill(pts); await li.getByRole("button", { name: "Save points" }).click(); await li.getByText("Saved.").waitFor({ timeout: 15000 });
  }
  await admin.reload(); await settle(admin);
  await advance("Announce the winners");
  const p = await phone(); await p.goto(B + cat); await settle(p); const t = await body(p);
  const w = (await p.getByTestId("winner").innerText()).replace(/\s+/g, " ");
  await p.goto(`${B}/awards/winners`); await settle(p); const past = await body(p);
  check("the jury adds its share: fans 2-1 for Ann, jury 1-3 for Joe, Joe wins on the combined score", /Joe Phiri 54\.1%|Joe Phiri 54\.2%/.test(w) && /Fans 33\.3% \(1 vote\) · Jury 75%/.test(w) && /Ann Banda 45\.8%/.test(t) && past.includes(NAME) && /Player of the Year Joe Phiri/.test(past), w);
});

await step("phone width: the awards pages have no sideways scroll", async () => {
  let worst = 0;
  for (const u of ["/awards", cat, "/awards/winners"]) { await fans[0].goto(B + u); await settle(fans[0]); worst = Math.max(worst, await fans[0].evaluate(() => document.documentElement.scrollWidth - window.innerWidth)); }
  check("phone width: the awards pages have no sideways scroll", worst <= 0, `+${worst}px`);
});

await browser.close();
console.log(failures ? `${failures} FAILED` : "ALL PASSED");
process.exit(failures ? 1 : 0);
