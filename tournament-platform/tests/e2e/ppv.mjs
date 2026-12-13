/** Pay-per-view: a club prices a match video; the file is locked until the provider confirms a fan's payment. Run with run-ppv.sh. */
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
const body = async (p) => (await p.locator("body").innerText()).replace(/\s+/g, " ");
async function signup(p, email, next) {
  await p.goto(`${B}/signup?next=${encodeURIComponent(next)}`);
  const f = formWith(p, "[name=password]"); await f.locator("[name=email]").fill(email); await f.locator("[name=password]").fill("password123"); await f.locator("button[type=submit]").click();
  try { await p.waitForURL((u) => new URL(u).pathname === next, { timeout: 40000 }); } catch (e) { await p.screenshot({ path: "/tmp/claude-0/s/028679846854/scratchpad/signup.png" }); console.log("SIGNUP at", p.url()); throw e; }
}

const VIDEO = process.env.E2E_VIDEO_ID, OWNER = process.env.E2E_VIDEO_OWNER;
const login = async (p, email, next) => {
  await p.goto(`${B}/login?next=${encodeURIComponent(next)}`);
  const f = formWith(p, "[name=password]"); await f.locator("[name=email]").fill(email); await f.locator("[name=password]").fill("password123"); await f.locator("button[type=submit]").click();
  await p.waitForURL((u) => new URL(u).pathname === next, { timeout: 30000, waitUntil: "commit" }); await settle(p);
};
const fileStatus = (p, key) => p.evaluate(async (u) => (await fetch(u, { headers: { Range: "bytes=0-99" } })).status, `${B}/media/${key}`);

const owner = await phone(), fan = await phone();
let key = "";
await step("the club sets a price of 3.00 on its video", async () => {
  await login(owner, OWNER, `/watch/${VIDEO}`);
  key = await owner.evaluate(() => [...document.querySelectorAll("video[src], video source[src]")].map((e) => e.getAttribute("src")).find((s) => s?.startsWith("/media/"))?.replace(/^\/media\//, "").replace(/#.*$/, "") ?? "");
  await owner.goto(`${B}/dashboard/videos`); await settle(owner);
  const li = owner.locator("li").filter({ has: owner.locator(`a[href="/watch/${VIDEO}"]`) }).first();
  await li.locator("summary").click(); await li.locator("[name=price]").fill("3");
  await li.getByRole("button", { name: "Save price" }).click(); await li.getByText("Price saved.").waitFor({ timeout: 15000 });
  await owner.reload(); await settle(owner);
  check("the price shows on the club's video list and the owner still plays the file", /Pay to watch: \$?3\.00 · 0 sold/.test(await body(owner)) && !!key && [200, 206].includes(await fileStatus(owner, key)), `key ${key}`);
});

await step("a fan sees the paywall and the file is refused, even by direct link", async () => {
  await signup(fan, `ppvfan-${tag}@example.test`, "/me");
  await fan.goto(`${B}/watch/${VIDEO}`); await settle(fan);
  const t = await body(fan), players = await fan.locator("video").count();
  const anon = await (await fetch(`${B}/media/${key}`)).status;
  check("paywall shown, no player, file 403 for the fan and for a signed-out visitor", /Pay \$?3\.00 to watch/.test(t) && players === 0 && (await fileStatus(fan, key)) === 403 && anon === 403, `players ${players} anon ${anon}`);
});

await step("the fan pays; the provider confirms; the video plays and the club is owed 2.70", async () => {
  const f = formWith(fan, "[name=adult]");
  await f.locator('[name=provider][value="test"]').check(); await f.locator("[name=adult]").check();
  await f.getByRole("button", { name: /^Pay / }).click();
  await fan.waitForURL(/\/pay\/test\//, { timeout: 15000 }); await fan.getByRole("button", { name: "Approve with mobile money" }).click(); await fan.waitForURL(/\/billing\/return\//, { timeout: 15000 });
  await fan.goto(`${B}/watch/${VIDEO}`); await settle(fan);
  const t = await body(fan), players = await fan.locator("video").count(), st = await fileStatus(fan, key);
  await owner.goto(`${B}/dashboard/earnings`); await settle(owner); const e = await body(owner);
  check("player shown, file plays for the buyer, earnings 3.00 given, 0.30 GSN, 2.70 owed", players > 0 && [200, 206].includes(st) && /You paid \$?3\.00/.test(t) && /\$?3\.00/.test(e) && /Owed to you \$?2\.70/.test(e), `players ${players} status ${st}`);
});

await step("the club sells a 30-day season pass; a second fan buys it and can watch", async () => {
  await owner.goto(`${B}/dashboard/videos`); await settle(owner);
  const f = formWith(owner, "[name=days]");
  await f.locator("[name=price]").fill("20"); await f.locator("[name=days]").selectOption("30");
  await f.getByRole("button", { name: "Save season pass" }).click(); await f.getByText("Season pass saved.").waitFor({ timeout: 15000 });
  const fan2 = await phone(); await signup(fan2, `passfan-${tag}@example.test`, "/me");
  await fan2.goto(`${B}/watch/${VIDEO}`); await settle(fan2);
  const offered = /season pass: \$?20\.00 for 30 days/i.test(await body(fan2));
  const pf = formWith(fan2, "button:has-text('Buy season pass')");
  await pf.locator('[name=provider][value="test"]').check(); await pf.locator("[name=adult]").check();
  await pf.getByRole("button", { name: /Buy season pass/ }).click();
  await fan2.waitForURL(/\/pay\/test\//, { timeout: 15000 }); await fan2.getByRole("button", { name: "Approve with mobile money" }).click(); await fan2.waitForURL(/\/billing\/return\//, { timeout: 15000 });
  await fan2.goto(`${B}/watch/${VIDEO}`); await settle(fan2);
  const t = await body(fan2), st = await fileStatus(fan2, key);
  await owner.goto(`${B}/dashboard/videos`); await settle(owner); const d = await body(owner);
  await owner.goto(`${B}/dashboard/earnings`); await settle(owner); const e = await body(owner);
  // 3.00 + 20.00 = 23.00 given; 10% to GSN; 20.70 owed.
  check("pass offered, file plays, 'season pass runs until' shown, 1 running pass, club owed 20.70 of 23.00", offered && [200, 206].includes(st) && /season pass runs until/.test(t) && /1 fan has a running pass/.test(d) && /Owed to you \$?20\.70/.test(e), `offered ${offered} status ${st}`);
  await fan2.context().close();
});

let wf;
await step("GSN Wallet: a fan tops up G100 for 10.00; Grands arrive only after the provider confirms", async () => {
  wf = await phone(); wf.on("dialog", (d) => d.accept()); await signup(wf, `walletfan-${tag}@example.test`, "/me");
  await wf.goto(`${B}/me/wallet`); await settle(wf);
  const before = await body(wf);
  const f = formWith(wf, "[name=grands]");
  await f.locator('[name=grands][value="100"]').check({ force: true }); await f.locator('[name=provider][value="test"]').check(); await f.locator("[name=adult]").check();
  await f.getByRole("button", { name: "Continue to payment" }).click();
  await wf.waitForURL(/\/pay\/test\//, { timeout: 15000 }); await wf.getByRole("button", { name: "Approve with mobile money" }).waitFor({ timeout: 15000 }); const pay = await body(wf);
  const peek = await wf.context().newPage(); await peek.goto(`${B}/me/wallet`); await settle(peek); const pending = await body(peek); await peek.close();
  await wf.getByRole("button", { name: "Approve with mobile money" }).click(); await wf.waitForURL(/\/billing\/return\//, { timeout: 15000 });
  await wf.goto(`${B}/me/wallet`); await settle(wf); const t = await body(wf);
  check("GSN Wallet: a fan tops up G100 for 10.00; Grands arrive only after the provider confirms", before.includes("G0") && /\$10\.00/.test(pay) && /Balance G0/.test(pending)
    && /Balance in USD G100 Worth \$10\.00/.test(t) && /Top-up · G100 for your GSN Wallet/.test(t), `before ${before.includes("G0")} pay ${/\$10\.00/.test(pay)} pending ${/Balance G0/.test(pending)} ${pending.match(/Balance.{0,30}/)?.[0]} stmt ${t.match(/Statement.{0,80}/)?.[0]}`);
});

await step("the fan pays for the video with Grands: 5% off, no provider, the video plays, the club still gets its full share", async () => {
  await wf.goto(`${B}/watch/${VIDEO}`); await settle(wf);
  const offer = await body(wf);
  const f = formWith(wf, "[name=adult]");
  await f.locator('[name=provider][value="gsn_wallet"]').check(); await f.locator("[name=adult]").check();
  await f.getByRole("button", { name: /^Pay / }).click(); await wf.waitForURL(/\/billing\/return\//, { timeout: 15000 }); await settle(wf);
  await wf.goto(`${B}/watch/${VIDEO}`); await settle(wf);
  const players = await wf.locator("video").count(), st = await fileStatus(wf, key);
  await wf.goto(`${B}/me/wallet`); await settle(wf); const w = await body(wf);
  await owner.goto(`${B}/dashboard/earnings`); await settle(owner); const e = await body(owner);
  // 3.00 bought earlier, 20.00 pass, 3.00 now in Grands: 26.00 given, club owed 23.40 (GSN pays the discount from its 10%).
  check("the fan pays for the video with Grands: 5% off, no provider, the video plays, the club still gets its full share", /GSN Grands: G28\.5/.test(offer) && /Balance G100/.test(offer)
    && players > 0 && [200, 206].includes(st) && /Balance in USD G71\.5/.test(w) && /Paid · Watch/.test(w) && /Owed to you \$?23\.40/.test(e), `${offer.match(/GSN Grands[^·]*/)?.[0]} | ${w.match(/Balance in USD.{0,20}/)?.[0]} | ${e.match(/Owed to you[^A-Z]{0,20}/)?.[0]}`);
});

await step("not enough Grands is refused with the reason, and a monthly limit is kept", async () => {
  const tryPass = async () => {
    await wf.goto(`${B}/watch/${VIDEO}`); await settle(wf);
    const pf = formWith(wf, "button:has-text('Send support')"); // the video is bought, so support is what is left to pay for
    await pf.locator('[name=amount][value="10"]').check({ force: true }); await pf.locator('[name=provider][value="gsn_wallet"]').check(); await pf.locator("[name=adult]").check();
    await pf.getByRole("button", { name: "Send support" }).click(); await pf.locator("[role=alert]").first().waitFor({ timeout: 15000 });
    return (await pf.locator("[role=alert]").first().innerText()).replace(/\s+/g, " ");
  };
  const short = await tryPass();
  await wf.goto(`${B}/me/wallet`); await settle(wf);
  const lf = formWith(wf, "[name=limit]"); await lf.locator("[name=limit]").fill("50"); await lf.getByRole("button", { name: "Save limit" }).click(); await lf.getByText("Saved.").waitFor({ timeout: 15000 });
  const limited = await tryPass();
  await wf.goto(`${B}/me/wallet`); await settle(wf); const w = await body(wf);
  check("not enough Grands is refused with the reason, and a monthly limit is kept", /You need G95 and have G71\.5/.test(short) && /monthly limit of G50 \(G21\.5 left\)/.test(limited) && /Balance in USD G71\.5/.test(w), `${short} | ${limited}`);
});

await step("phone width: the wallet has no sideways scroll", async () => {
  await wf.goto(`${B}/me/wallet`); await settle(wf);
  const d = await wf.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check("phone width: the wallet has no sideways scroll", d <= 0, `+${d}px`);
});

await step("under 18: the child asks for G500, a guardian pays, the child gets G500 plus G25 bonus", async () => {
  await wf.goto(`${B}/me/wallet`); await settle(wf);
  const gf = formWith(wf, "[name=note]"); await gf.locator("[name=grands]").fill("500"); await gf.locator("[name=note]").fill("Season pass");
  await gf.getByRole("button", { name: "Create a link for my guardian" }).click();
  const linkEl = wf.getByTestId("guardian-link"); await linkEl.waitFor({ timeout: 15000 }); const link = (await linkEl.innerText()).trim();
  const own = await wf.context().newPage(); await own.goto(link); await settle(own); const ownT = await body(own); await own.close();
  const g = await phone(); await signup(g, `guardian-${tag}@example.test`, "/me");
  await g.goto(link); await settle(g); const ask = await body(g);
  const pf = formWith(g, "[name=token]"); await pf.locator('[name=provider][value="test"]').check(); await pf.locator("[name=adult]").check();
  await pf.getByRole("button", { name: "Pay and add the Grands" }).click();
  await g.waitForURL(/\/pay\/test\//, { timeout: 15000 }); await g.getByRole("button", { name: "Approve with mobile money" }).click(); await g.waitForURL(/\/billing\/return\//, { timeout: 15000 });
  await g.goto(link); await settle(g); const after = await body(g);
  await wf.goto(`${B}/me/wallet`); await settle(wf); const w = await body(wf);
  check("under 18: the child asks for G500, a guardian pays, the child gets G500 plus G25 bonus", /asks for G500 \+G25 bonus/.test(ask) && /\$50\.00/.test(ask) && /Season pass/.test(ask)
    && /Sign in to pay|Pay and add/.test(ownT) && /no longer open/.test(after) && /Balance in USD G596\.5/.test(w) && /Bonus Grands/.test(w) && /paid/.test(w),
    `ask ${ask.match(/asks for.{0,40}/)?.[0]} after ${/no longer open/.test(after)} bal ${w.match(/Balance in USD.{0,20}/)?.[0]}`);
  await g.close();
});

await step("clearing the price makes it free again", async () => {
  await owner.goto(`${B}/dashboard/videos`); await settle(owner);
  const li = owner.locator("li").filter({ has: owner.locator(`a[href="/watch/${VIDEO}"]`) }).first();
  await li.locator("summary").click(); await li.locator("[name=price]").fill("");
  await li.getByRole("button", { name: "Save price" }).click(); await li.getByText("Price saved.").waitFor({ timeout: 15000 });
  check("a signed-out visitor can play it", [200, 206].includes((await fetch(`${B}/media/${key}`, { headers: { Range: "bytes=0-99" } })).status));
});

await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
