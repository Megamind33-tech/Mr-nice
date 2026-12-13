/** Treasurer and player bonuses: a treasurer pays a bonus through GSN; it counts only when the provider confirms; they cannot change where the club is paid. */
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




const club = await phone();
await club.goto(`${B}/register`);
await club.fill("[name=clubName]", `Bonus FC ${tag}`); await club.fill("[name=email]", `bonusfc-${tag}@example.test`); await club.fill("[name=password]", "password123");
await formWith(club, "[name=clubName]").locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard/, { timeout: 20000 });
async function addAndClaim(name, dob) {
  await club.goto(`${B}/dashboard/squad`); const f = formWith(club, "[name=dateOfBirth]");
  await f.locator("[name=name]").fill(name); await f.locator("[name=position]").selectOption({ index: 1 }); await f.locator("[name=dateOfBirth]").fill(dob);
  await f.evaluate((form) => form.requestSubmit()); await club.locator("tr").filter({ hasText: name }).first().waitFor({ timeout: 15000 });
  at = `invite ${name}`; const row = club.locator("tr").filter({ hasText: name }).first();
  await row.getByRole("button", { name: "Invite to claim" }).click();
  const url = (await row.locator("input[readonly]").inputValue()).replace(/^https?:\/\/[^/]+/, B);
  at = `claim ${name}`; const p = await phone(); await signup(p, `${name.split(" ")[0].toLowerCase()}-${tag}@example.test`, "/me");
  await p.goto(url); await settle(p); await p.getByRole("button", { name: "This is me: claim my profile" }).click(); await p.waitForURL(/\/me/, { timeout: 20000 });
  return p;
}

let ann, treas;
await step("setup: a claimed player, an unclaimed player, a treasurer", async () => {
  ann = await addAndClaim(`Ann ${tag}`, "1999-02-03");
  at = "unclaimed"; await club.goto(`${B}/dashboard/squad`); const f = formWith(club, "[name=dateOfBirth]");
  await f.locator("[name=name]").fill(`Bob ${tag}`); await f.locator("[name=position]").selectOption({ index: 1 }); await f.locator("[name=dateOfBirth]").fill("2000-01-01");
  await f.evaluate((form) => form.requestSubmit()); await club.locator("tr").filter({ hasText: `Bob ${tag}` }).first().waitFor({ timeout: 15000 });
  at = "treasurer"; treas = await phone(); await signup(treas, `treas-${tag}@example.test`, "/me");
  await club.goto(`${B}/dashboard/staff`); const g = formWith(club, "[name=role]");
  await g.locator("[name=email]").fill(`treas-${tag}@example.test`); await g.locator("[name=role]").selectOption("finance"); await g.locator("button[type=submit]").click();
  await club.getByText(`treas-${tag}@example.test`).first().waitFor({ timeout: 15000 });
  check("setup: a claimed player, an unclaimed player, a treasurer", true);
});

await step("the treasurer lands on the money desk and cannot change payout accounts", async () => {
  await treas.goto(`${B}/dashboard`); await treas.waitForURL(/\/treasury$/, { timeout: 15000 }); await settle(treas); const t = await body(treas);
  const noForm = (await treas.locator("[name=accountNumber]").count()) === 0;
  check("the treasurer lands on the money desk and cannot change payout accounts", noForm && t.includes("Only the club's owner or an admin can add or change"), `noForm ${noForm}`);
});

await step("only players with a GSN account can be ticked; a bonus run is set", async () => {
  await treas.goto(`${B}/treasury/bonuses`); await settle(treas);
  const bob = treas.locator("label").filter({ hasText: `Bob ${tag}` }).locator("input"); const disabled = await bob.isDisabled();
  const f = formWith(treas, "[name=reason]");
  await f.locator("label").filter({ hasText: `Ann ${tag}` }).locator("input").check();
  await f.locator("[name=amount]").fill("250"); await f.locator("[name=reason]").selectOption("win"); await f.locator("[name=note]").fill("3-1 v City");
  await f.locator("button[type=submit]").click(); await treas.getByText("Win bonus: 3-1 v City").first().waitFor({ timeout: 15000 });
  check("only players with a GSN account can be ticked; a bonus run is set", disabled);
});

await step("the bonus is paid through checkout and shows paid only after confirmation", async () => {
  const row = treas.locator("li").filter({ hasText: "Win bonus: 3-1 v City" }).first();
  await row.locator("select[name=provider]").selectOption("test"); await row.getByRole("button", { name: /^Pay / }).click();
  await treas.waitForURL(/\/pay\/test\//, { timeout: 15000 }); await treas.getByRole("button", { name: "Approve with mobile money" }).click(); await treas.waitForURL(/\/billing\/return\//, { timeout: 15000 });
  await treas.goto(`${B}/treasury/bonuses`); await settle(treas); const t = await body(treas);
  check("the bonus is paid through checkout and shows paid only after confirmation", t.includes("Nothing waiting") && /Ann [^·]*· Win bonus: 3-1 v City .{0,20}250\.00 · Paid/.test(t), t.match(/History.{0,120}/)?.[0]);
});

await step("the player sees the bonus and the money in their payouts hold", async () => {
  await ann.goto(`${B}/player/earnings`); await settle(ann); const e = await body(ann);
  await ann.goto(`${B}/me/payouts?party=player`); await settle(ann); const p = await body(ann);
  check("the player sees the bonus and the money in their payouts hold", /Win bonus: 3-1 v City .{0,20}250\.00 · Paid/.test(e) && /250\.00 still in the refund hold/.test(p), p.match(/[^ ]+ still in the refund hold/)?.[0]);
});

await step("a treasurer opening the club studio's payouts page is sent to the money desk", async () => {
  await treas.goto(`${B}/dashboard/payouts`); await treas.waitForURL(/\/treasury$/, { timeout: 15000 });
  check("a treasurer opening the club studio's payouts page is sent to the money desk", (await treas.locator("[name=accountNumber]").count()) === 0);
});

let cid;
await step("two bonuses waiting are paid in one payment; each player gets their own share", async () => {
  cid = await addAndClaim(`Cid ${tag}`, "1997-05-06");
  await treas.goto(`${B}/treasury/bonuses`); await settle(treas);
  const f = formWith(treas, "[name=reason]");
  await f.locator("label").filter({ hasText: `Ann ${tag}` }).locator("input").check(); await f.locator("label").filter({ hasText: `Cid ${tag}` }).locator("input").check();
  await f.locator("[name=amount]").fill("100"); await f.locator("[name=reason]").selectOption("win"); await f.locator("[name=note]").fill("Cup final");
  await f.locator("button[type=submit]").click(); await treas.getByText("Pay all waiting bonuses at once").waitFor({ timeout: 15000 });
  at = "pay all"; await treas.locator("#prov-all").selectOption("test"); await treas.getByRole("button", { name: /in one payment$/ }).click();
  await treas.waitForURL(/\/pay\/test\//, { timeout: 15000 }); await treas.getByRole("button", { name: "Approve with mobile money" }).waitFor({ timeout: 15000 }); const amount = await body(treas);
  await treas.getByRole("button", { name: "Approve with mobile money" }).click(); await treas.waitForURL(/\/billing\/return\//, { timeout: 15000 });
  await treas.goto(`${B}/treasury/bonuses`); await settle(treas); const t = await body(treas);
  await cid.goto(`${B}/me/payouts?party=player`); await settle(cid); const c = await body(cid);
  await ann.goto(`${B}/me/payouts?party=player`); await settle(ann); const a = await body(ann);
  check("two bonuses waiting are paid in one payment; each player gets their own share", /200\.00/.test(amount) && t.includes("Nothing waiting") && (t.match(/Cup final .{0,20}100\.00 · Paid/g) ?? []).length === 2
    && /100\.00 still in the refund hold/.test(c) && /(350|100)\.00 still in the refund hold/.test(a), `amt ${/200\.00/.test(amount)} nw ${t.includes("Nothing waiting")} paid ${(t.match(/Cup final .{0,20}100\.00 · Paid/g) ?? []).length} ${t.match(/History.{0,200}/)?.[0]} cid: ${c.match(/[^ ]+ still in the refund hold/)?.[0]} ann: ${a.match(/[^ ]+ still in the refund hold/)?.[0]}`);
});

await step("after the hold, a player's share is ready to pay out on its own", async () => {
  await new Promise((r) => setTimeout(r, 6000));
  await cid.goto(`${B}/me/payouts?party=player`); await settle(cid); const c = await body(cid);
  check("after the hold, a player's share is ready to pay out on its own", /100\.00 ready to pay out/.test(c), c.match(/[^ ]+ ready to pay out|Nothing ready[^.]*/)?.[0]);
});

await step("the player's share is paid out to their own account and settles", async () => {
  const f = formWith(cid, "[name=accountName]");
  await f.locator("[name=currency]").fill("USD"); await f.locator("[name=method]").selectOption("mobile_money"); await f.locator("[name=network]").selectOption("mtn");
  await f.locator("[name=accountNumber]").fill("260971112233"); await f.locator("[name=accountName]").fill(`Cid ${tag}`); await f.locator("[name=confirm]").check();
  await f.locator("button[type=submit]").click(); await f.getByText(/Payouts to it start/).waitFor({ timeout: 15000 });
  await cid.reload(); await settle(cid);
  at = "request"; await cid.getByRole("button", { name: /^Pay out \$100\.00/ }).click(); await cid.getByText("Waiting for GSN to approve").first().waitFor({ timeout: 15000 });
  at = "admin"; const admin = await phone(); admin.on("dialog", (d) => d.accept());
  await admin.goto(`${B}/signup?next=/admin/payouts`);
  const s = formWith(admin, "[name=password]"); await s.locator("[name=email]").fill(process.env.E2E_ADMIN_EMAIL); await s.locator("[name=password]").fill("password123"); await s.locator("button[type=submit]").click();
  await admin.waitForURL((u) => !u.pathname.startsWith("/signup"), { timeout: 30000 }).catch(() => {});
  await admin.goto(`${B}/admin/payouts`); await settle(admin);
  const item = admin.locator("li").filter({ hasText: `Cid ${tag}` }).filter({ has: admin.getByRole("button", { name: "Approve and send" }) }).first();
  await item.getByRole("button", { name: "Approve and send" }).click();
  await admin.getByText("Nothing waiting").or(admin.getByText(/Recent .{0,40}Cid/)).first().waitFor({ timeout: 20000 }).catch(() => {});
  await cid.reload(); await settle(cid); const t = await body(cid);
  check("the player's share is paid out to their own account and settles", t.includes("· Paid") && !/\$100\.00 ready to pay out/.test(t), t.match(/Payout history.{0,160}|[^ ]+ ready to pay out/)?.[0]);
});

await step("phone width: the money desk and bonuses have no sideways scroll", async () => {
  const over = [];
  for (const [p, u] of [[treas, "/treasury"], [treas, "/treasury/bonuses"], [club, "/dashboard/bonuses"], [ann, "/player/earnings"]]) {
    await p.goto(`${B}${u}`); await settle(p);
    const d = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); if (d > 0) over.push(`${u} +${d}px`);
  }
  check("phone width: the money desk and bonuses have no sideways scroll", !over.length, over.join(", "));
});

await browser.close();
console.log(failures ? `${failures} FAILED` : "ALL PASSED");
process.exit(failures ? 1 : 0);
