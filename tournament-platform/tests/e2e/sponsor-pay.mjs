/** Commercial Exchange phase 2: one commitment across clubs, accepted or declined, paid in instalments through GSN, renewed; a product contribution delivered and confirmed. Run with run-sponsor-pay.sh. */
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

async function commit(title, kind, picks, total) {
  await biz.goto(`${home}/commitments`); await settle(biz);
  const f = formWith(biz, "[name=brief]");
  await f.locator("[name=title]").fill(title); await f.locator("[name=kind]").selectOption(kind); await f.locator("[name=currency]").selectOption("USD");
  await f.locator("[name=split]").selectOption("equal"); await f.locator("[name=total]").fill(total);
  await f.locator("[name=startsOn]").fill(today); await f.locator("[name=endsOn]").fill(later);
  await f.locator("[name=brief]").fill("Season support for grassroots football: kit, travel and pitch hire.");
  for (const n of picks) await f.locator("label").filter({ hasText: n }).locator("input[name=b]").check();
  await f.getByRole("button", { name: "Send offers to all" }).click(); await biz.getByText(title, { exact: true }).first().waitFor({ timeout: 20000 }).catch(() => {}); await biz.locator("li p.font-semibold").filter({ hasText: title }).waitFor({ timeout: 20000 }); await settle(biz);
}
async function open(p, title) {
  await p.goto(`${B}/offers`); await settle(p);
  await p.locator(`a[href^="/offers/"]`).filter({ hasText: title }).first().click(); await p.waitForURL(/\/offers\/[0-9a-f-]{36}$/); await settle(p);
}
async function payNow(amount) {
  const f = formWith(biz, "[name=amount]");
  await f.locator("[name=amount]").fill(amount); await f.locator('[name=provider][value="test"]').check();
  await f.getByRole("button", { name: "Continue to payment" }).click();
  await biz.waitForURL(/\/pay\/test\//, { timeout: 15000 }); await biz.getByRole("button", { name: "Approve with mobile money" }).click(); await biz.waitForURL(/\/billing\/return\//, { timeout: 15000 });
}

const T = `Season support ${tag}`;
let offerUrl = "";
await step("a business commits 200.00 across two shortlisted clubs; each gets its own 100.00 offer", async () => {
  at = "shortlist";
  await biz.goto(`${home}/clubs?q=${tag}`); await settle(biz);
  for (const n of [`Alpha ${tag}`, `Beta ${tag}`]) { await biz.getByRole("button", { name: `Add ${n} to shortlist` }).click(); await biz.getByRole("button", { name: `Remove ${n} from shortlist` }).waitFor({ timeout: 15000 }); }
  at = "commit"; await commit(T, "cash", [`Alpha ${tag}`, `Beta ${tag}`], "200");
  const t = await body(biz);
    check("commitment listed: 200.00 committed, two offers of 100.00 waiting", t.includes(T) && /Committed \$200\.00/.test(t) && (t.match(/\$100\.00 · Waiting for answer/g) ?? []).length === 2);
});

await step("Alpha accepts, Beta declines; the commitment shows only Alpha's part as accepted", async () => {
  await open(alpha, T); offerUrl = alpha.url().replace(B, "");
  await alpha.getByRole("button", { name: "Accept offer" }).click(); await alpha.getByText("Left to pay").waitFor({ timeout: 15000 });
  await open(beta, T); await beta.getByRole("button", { name: "Decline" }).click();
  await beta.getByText("Declined").first().waitFor({ timeout: 15000 });
  await biz.goto(`${home}/commitments`); await settle(biz);
  check("accepted by beneficiaries 100.00, paid 0.00", /accepted by beneficiaries \$100\.00 · paid \(confirmed\) \$0\.00/.test(await body(biz)));
});

await step("the business pays 40.00 then the remaining 60.00; only confirmed payments count", async () => {
  const id = offerUrl.split("/").pop();
  await biz.goto(`${home}/offers/${id}`); await settle(biz);
  at = "first"; await payNow("40");
  await biz.goto(`${home}/offers/${id}`); await settle(biz); let t = await body(biz);
  const after1 = /Paid \(confirmed\) \$40\.00/.test(t) && /Left to pay \$60\.00/.test(t);
  at = "too much"; const f = formWith(biz, "[name=amount]"); await f.locator("[name=amount]").fill("61"); await f.locator('[name=provider][value="test"]').check();
  await f.getByRole("button", { name: "Continue to payment" }).click(); const refused = await biz.getByText("more than is left").waitFor({ timeout: 10000 }).then(() => true, () => false);
  at = "rest"; await payNow("60");
  await biz.goto(`${home}/offers/${id}`); await settle(biz); t = await body(biz);
  const done = /Paid \(confirmed\) \$100\.00/.test(t) && /Left to pay \$0\.00/.test(t) && (await biz.locator("[name=amount]").count()) === 0;
  await alpha.goto(`${B}${offerUrl}`); await settle(alpha); const a = await body(alpha);
  check("40 then 60 confirmed; 61 refused; club sees 100.00 paid; no pay form left", after1 && refused && done && /Paid \(confirmed\) \$100\.00/.test(a), `after1 ${after1} refused ${refused} done ${done}`);
});

await step("the business offers a renewal for the next period", async () => {
  await biz.getByRole("button", { name: "Offer a renewal" }).click();
  await biz.waitForURL((u) => !u.href.endsWith(offerUrl.split("/").pop()), { timeout: 15000 }); await settle(biz);
  const next = new Date(Date.parse(later) + 864e5).toISOString().slice(0, 10);
  check("a new offer starting the day after the deal ends", (await body(biz)).includes(next), next + " " + biz.url());
});

await step("a product contribution: Alpha accepts, the business marks it delivered, Alpha confirms", async () => {
  const P = `Kit drop ${tag}`;
  await commit(P, "product", [`Alpha ${tag}`], "500");
  await open(alpha, P); await alpha.getByRole("button", { name: "Accept offer" }).click(); await alpha.getByText("Not delivered yet").waitFor({ timeout: 15000 });
  const id = alpha.url().split("/").pop();
  await biz.goto(`${home}/offers/${id}`); await settle(biz);
  const noPay = (await biz.locator("[name=amount]").count()) === 0;
  await biz.getByRole("button", { name: "Mark delivered" }).click();
  await biz.getByText("Delivered: waiting for confirmation").waitFor({ timeout: 15000 });
  await alpha.reload(); await settle(alpha);
  await alpha.getByRole("button", { name: "Confirm received" }).click();
  await alpha.getByText("Received and confirmed").waitFor({ timeout: 15000 });
  await biz.goto(`${home}/commitments`); await settle(biz);
  check("no payment form for products; delivered then confirmed; commitment shows 1 of 1 confirmed", noPay && /1 of 1 confirmed received/.test(await body(biz)));
});

await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
