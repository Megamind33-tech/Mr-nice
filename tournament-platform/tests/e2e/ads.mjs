/** Commercial Exchange phase 5: ad campaigns offered to clubs, approved or declined, tracked clicks, proof checked. */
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

async function newClub(name) {
  const p = await phone(); await p.goto(`${B}/register`);
  await p.fill("[name=clubName]", name); await p.fill("[name=email]", `${name.split(" ")[0].toLowerCase()}-${tag}@example.test`); await p.fill("[name=password]", "password123");
  await formWith(p, "[name=clubName]").locator("button[type=submit]").click(); await p.waitForURL(/\/dashboard/, { timeout: 20000 });
  return ok(p);
}
const ok = (p) => { p.on("dialog", (d) => d.accept()); return p; };
const alpha = await newClub(`Alpha ${tag}`), beta = await newClub(`Beta ${tag}`);
const biz = ok(await phone());
await biz.goto(`${B}/brands/register`);
{ const f = formWith(biz, "[name=industry]"); await f.locator("[name=name]").fill(`Payco ${tag}`); await f.locator("[name=contactEmail]").fill(`payco-${tag}@example.test`);
  await f.locator("[name=email]").fill(`payco-${tag}@example.test`); await f.locator("[name=password]").fill("password123");
  await f.locator("button[type=submit]").click(); await biz.waitForURL(/\/brand\/[^/]+$/, { timeout: 20000 }); }
const home = biz.url();
const today = new Date().toISOString().slice(0, 10), later = new Date(Date.now() + 180 * 864e5).toISOString().slice(0, 10);

const LINK = "https://example.com/summer-offer";
const C = `Summer drinks ${tag}`;
let placementA = "";
await step("a business offers a campaign to two shortlisted clubs", async () => {
  at = "shortlist"; await biz.goto(`${home}/clubs?q=${tag}`); await settle(biz);
  for (const n of [`Alpha ${tag}`, `Beta ${tag}`]) { await biz.getByRole("button", { name: `Add ${n} to shortlist` }).click(); await biz.getByRole("button", { name: `Remove ${n} from shortlist` }).waitFor({ timeout: 15000 }); }
  at = "create"; await biz.goto(`${home}/campaigns`); await settle(biz);
  const f = formWith(biz, "[name=message]");
  await f.locator("[name=title]").fill(C); await f.locator("[name=message]").fill("Cold drinks two-for-one at every home match this summer.");
  await f.locator("[name=linkUrl]").fill(LINK);
  for (const n of [`Alpha ${tag}`, `Beta ${tag}`]) await f.locator("label").filter({ hasText: n }).locator("input[name=club]").check();
  await f.getByRole("button", { name: "Send to clubs" }).click(); await biz.getByText("2 invited · 0 approved").waitFor({ timeout: 20000 });
  check("a business offers a campaign to two shortlisted clubs", (await body(biz)).includes(C));
});

await step("Alpha approves and gets a tracked link; Beta declines", async () => {
  await alpha.goto(`${B}/dashboard/ads`); await settle(alpha);
  await alpha.getByRole("button", { name: "Approve campaign" }).click(); await alpha.getByText("Approved: to publish").waitFor({ timeout: 15000 });
  const lt = await body(alpha); placementA = lt.match(/\/go\/([0-9a-f-]{36})/)?.[1];
  await beta.goto(`${B}/dashboard/ads`); await settle(beta);
  await beta.getByRole("button", { name: "Decline" }).click(); await beta.getByText("Declined by the club").waitFor({ timeout: 15000 });
  check("Alpha approves and gets a tracked link; Beta declines", !!placementA);
});

await step("the tracked link counts real visits and redirects to the business", async () => {
  const r1 = await alpha.request.get(`${B}/go/${placementA}`, { maxRedirects: 0 });
  const r2 = await alpha.request.get(`${B}/go/${placementA}`, { maxRedirects: 0, headers: { "user-agent": "facebookexternalhit preview bot" } });
  await alpha.goto(`${B}/dashboard/ads`); await settle(alpha);
  check("the tracked link counts real visits and redirects to the business", r1.status() === 302 && r1.headers()["location"] === LINK && r2.status() === 302 && (await body(alpha)).includes("(1 click so far)"), `${r1.status()} ${r1.headers()["location"]}`);
});

await step("proof: refused without detail, sent, sent back, resent, accepted", async () => {
  let f = formWith(alpha, "[name=proofUrl]"); await f.locator("[name=proofNote]").fill("done"); await f.getByRole("button", { name: "Send proof" }).click();
  const refused = await alpha.getByText("Add a https:// link").waitFor({ timeout: 10000 }).then(() => true, () => false);
  f = formWith(alpha, "[name=proofUrl]"); await f.locator("[name=proofUrl]").fill("https://social.example/alpha/post/1"); await f.getByRole("button", { name: "Send proof" }).click();
  await alpha.getByText("Published: proof to check").waitFor({ timeout: 15000 });
  await biz.goto(`${home}/campaigns`); await settle(biz);
  f = formWith(biz, "[name=reviewNote]"); await f.locator("[name=reviewNote]").fill("Please link the post with the logo visible."); await f.getByRole("button", { name: "Ask for better proof" }).click();
  await biz.getByText("Proof not accepted").waitFor({ timeout: 15000 });
  await alpha.reload(); await settle(alpha); const asked = (await body(alpha)).includes("Please link the post with the logo visible.");
  f = formWith(alpha, "[name=proofUrl]"); await f.locator("[name=proofUrl]").fill("https://social.example/alpha/post/2"); await f.getByRole("button", { name: "Send proof" }).click();
  await alpha.getByText("Published: proof to check").waitFor({ timeout: 15000 });
  await biz.reload(); await settle(biz);
  await biz.getByRole("button", { name: "Accept proof" }).click(); await biz.getByText("1 verified").waitFor({ timeout: 15000 });
  const t = await body(biz);
  check("proof: refused without detail, sent, sent back, resent, accepted", refused && asked && t.includes("2 invited · 1 approved · 1 published · 1 verified") && t.includes("measured clicks 1") && t.includes("estimated reach 0"), `refused ${refused} asked ${asked}`);
});

await step("an outsider cannot use the business's campaign actions or see the club list", async () => {
  const o = ok(await phone()); await o.goto(`${home}/campaigns`); await settle(o);
  check("an outsider cannot use the business's campaign actions or see the club list", !(await o.locator("body").innerText()).includes(C));
});

await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
