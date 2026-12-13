/** A player's own team: hire from the professional directory (not the fans' marketplace), invite a relative, scoped access to channel and money, removal ends access. */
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
const phone = async () => { const p = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage(); p.on("dialog", (d) => d.accept()); return p; };
const body = async (p) => (await p.locator("body").innerText()).replace(/\s+/g, " ");
async function signup(p, email, next) {
  await p.goto(`${B}/signup?next=${encodeURIComponent(next)}`);
  const f = formWith(p, "[name=password]"); await f.locator("[name=email]").fill(email); await f.locator("[name=password]").fill("password123"); await f.locator("button[type=submit]").click();
  try { await p.waitForURL((u) => new URL(u).pathname === next, { timeout: 40000 }); } catch (e) { await p.screenshot({ path: "/tmp/claude-0/s/028679846854/scratchpad/signup.png" }); console.log("SIGNUP at", p.url()); throw e; }
}


const club = await phone();
await club.goto(`${B}/register`);
await club.fill("[name=clubName]", `Team FC ${tag}`); await club.fill("[name=email]", `teamfc-${tag}@example.test`); await club.fill("[name=password]", "password123");
await formWith(club, "[name=clubName]").locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard/, { timeout: 20000 });

let player, pro, rel;
await step("setup: a player with their own account, and a finance professional listed in the directory", async () => {
  at = "add player"; await club.goto(`${B}/dashboard/squad`); const f = formWith(club, "[name=dateOfBirth]");
  await f.locator("[name=name]").fill(`Tia ${tag}`); await f.locator("[name=position]").selectOption("FWD"); await f.locator("[name=dateOfBirth]").fill("2000-06-06"); await f.locator("[name=inviteEmail]").fill(`tia-${tag}@example.test`);
  await f.evaluate((form) => form.requestSubmit()); await club.getByLabel("Invite link").waitFor({ timeout: 15000 });
  const invite = (await club.getByLabel("Invite link").inputValue()).replace(/^https?:\/\/[^/]+/, B);
  at = "claim"; player = await phone(); await signup(player, `tia-${tag}@example.test`, "/me");
  await player.goto(invite); await settle(player); await player.getByRole("button", { name: "This is me: claim my profile" }).click(); await player.waitForURL(/\/me/, { timeout: 20000 });
  at = "pro"; pro = await phone(); await signup(pro, `pro-${tag}@example.test`, "/me");
  await pro.goto(`${B}/me/work`); await settle(pro); const g = formWith(pro, "[name=headline]");
  await g.locator("[name=name]").fill(`Ruth Money ${tag}`); await g.locator("[name=role]").selectOption("finance");
  await g.locator("[name=headline]").fill("Finance manager for professional footballers"); await g.locator("[name=country]").fill("ZM");
  await g.locator("[name=rateUnit]").selectOption("month"); await g.locator("[name=rate]").fill("1500"); await g.locator("[name=currency]").fill("ZMW");
  await g.locator("button[type=submit]").click(); await g.getByText("Saved.").waitFor({ timeout: 15000 });
  check("setup: a player with their own account, and a finance professional listed in the directory", true);
});

await step("the professional is in the transfer market's directory and not in the fans' marketplace", async () => {
  await player.goto(`${B}/transfers/professionals?role=finance`); await settle(player); const dir = await body(player);
  await player.goto(`${B}/market?q=${encodeURIComponent(`Ruth Money ${tag}`)}`); await settle(player); const market = await body(player);
  check("the professional is in the transfer market's directory and not in the fans' marketplace", dir.includes(`Ruth Money ${tag}`) && dir.includes("ZMW") && !market.includes(`Ruth Money ${tag}`));
});

await step("the player hires them; the professional accepts; they join the team", async () => {
  await player.goto(`${B}/transfers/professionals?role=finance`); await settle(player); await player.locator("a").filter({ hasText: `Ruth Money ${tag}` }).first().click(); await player.waitForURL(/professionals\/[0-9a-f-]{36}$/);
  const h = formWith(player, "[name=note]"); await h.locator("[name=note]").fill("Help me with my sponsorship money."); await h.locator("button[type=submit]").click(); await h.getByText("Sent.").waitFor({ timeout: 15000 });
  await pro.goto(`${B}/me/work`); await settle(pro); const req = await body(pro);
  await pro.locator("li").filter({ hasText: `Tia ${tag}` }).getByRole("button", { name: "Accept" }).click(); await pro.getByRole("heading", { name: "Players you work for" }).waitFor();
  await pro.locator("a", { hasText: "Their payouts" }).waitFor({ timeout: 15000 });
  await player.goto(`${B}/player/team`); await settle(player); const t = await body(player);
  check("the player hires them; the professional accepts; they join the team", req.includes(`Tia ${tag} asks you to be their finance manager`) && /Ruth Money .{0,80}On your team since/.test(t), t.match(/Ruth Money.{0,80}/)?.[0]);
});

await step("the finance manager sees the player's payouts but cannot change where the money goes", async () => {
  await pro.locator("a", { hasText: "Their payouts" }).click(); await pro.waitForURL(/party=player&id=/); await settle(pro); const t = await body(pro);
  check("the finance manager sees the player's payouts but cannot change where the money goes", t.includes("Only the account holder can add or change where this money is paid") && (await pro.locator("[name=accountNumber]").count()) === 0);
});

await step("a relative invited as social media manager edits the channel; removal ends access", async () => {
  const f = formWith(player, "[name=relation]");
  await f.locator("[name=name]").fill("Uncle Joe"); await f.locator("[name=email]").fill(`rel-${tag}@example.test`); await f.locator("[name=role]").selectOption("social_media"); await f.locator("[name=relation]").selectOption("relative");
  await f.locator("[name=canChannel]").check(); await f.locator("button[type=submit]").click(); await f.getByText("Invite sent").waitFor({ timeout: 15000 });
  at = "relative"; rel = await phone(); await signup(rel, `rel-${tag}@example.test`, "/me");
  await rel.goto(`${B}/me/work`); await settle(rel); await rel.locator("li").filter({ hasText: `Tia ${tag}` }).getByRole("button", { name: "Accept" }).click();
  await rel.locator("a", { hasText: "Edit their channel" }).waitFor({ timeout: 15000 }); const noMoney = (await rel.locator("a", { hasText: "Their payouts" }).count()) === 0;
  await rel.locator("a", { hasText: "Edit their channel" }).click(); await rel.waitForURL(/\/me\/work\/[0-9a-f-]{36}$/); const editUrl = rel.url();
  const c = formWith(rel, "[name=headline]"); await c.locator("[name=headline]").fill(`Fast winger ${tag}`); await c.locator("button[type=submit]").click(); at = "save channel";
  await c.getByText("Your channel is updated.").waitFor({ timeout: 15000 });
  await player.goto(`${B}/player/channel`); await settle(player); const own = await player.locator("[name=headline]").inputValue();
  at = "remove"; await player.goto(`${B}/player/team`); await settle(player);
  await player.locator("li").filter({ hasText: "Uncle Joe" }).getByRole("button", { name: "Remove" }).click(); await player.getByText("Uncle Joe").waitFor({ state: "detached", timeout: 15000 });
  // streamed pages answer 200 with the not-found screen, so check that no edit form is served
  await rel.goto(editUrl); await settle(rel); const gone = (await rel.locator("[name=headline]").count()) === 0;
  const stranger = await phone(); await signup(stranger, `str-${tag}@example.test`, "/me"); await stranger.goto(editUrl); await settle(stranger);
  const shut = (await stranger.locator("[name=headline]").count()) === 0;
  check("a relative invited as social media manager edits the channel; removal ends access", noMoney && own === `Fast winger ${tag}` && gone && shut, `noMoney ${noMoney} headline ${own} gone ${gone} stranger shut ${shut}`);
});

await step("an admin verifies the professional; the badge shows in the directory", async () => {
  const admin = await phone(); await signup(admin, process.env.E2E_ADMIN_EMAIL, "/me");
  await admin.goto(`${B}/admin/professionals`); await settle(admin);
  await admin.locator("li").filter({ hasText: `Ruth Money ${tag}` }).getByRole("button", { name: "Verify" }).click();
  await admin.locator("li").filter({ hasText: `Ruth Money ${tag}` }).getByRole("button", { name: "Remove verification" }).waitFor({ timeout: 15000 });
  await player.goto(`${B}/transfers/professionals?role=finance`); await settle(player);
  const card = await player.locator("li").filter({ hasText: `Ruth Money ${tag}` }).innerText();
  check("an admin verifies the professional; the badge shows in the directory", card.includes("Verified by GSN"), card.replace(/\s+/g, " "));
});

await step("phone width: the new pages have no sideways scroll", async () => {
  const over = [];
  for (const [p, u] of [[player, "/player/team"], [pro, "/me/work"], [player, "/transfers/professionals"], [player, "/transfers/find"], [player, "/player/channel"]]) {
    await p.goto(`${B}${u}`); await settle(p);
    const d = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); if (d > 0) over.push(`${u} +${d}px`);
  }
  check("phone width: the new pages have no sideways scroll", !over.length, over.join(", "));
});

await browser.close();
console.log(failures ? `${failures} FAILED` : "ALL PASSED");
process.exit(failures ? 1 : 0);
