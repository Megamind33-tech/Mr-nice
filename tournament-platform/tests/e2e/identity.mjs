/** Player identity: one document, one profile; invites only the invited email can accept; agents add adult free agents; search by ID for the professional side only. */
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


const ID1 = `${Date.now() % 1e8}`.padStart(8, "1") + "71"; // unique per run
const ID2 = `${(Date.now() + 7) % 1e8}`.padStart(8, "2") + "93";
const club = await phone(); const clubName = `Ident FC ${tag}`;
await club.goto(`${B}/register`);
await club.fill("[name=clubName]", clubName); await club.fill("[name=email]", `identfc-${tag}@example.test`); await club.fill("[name=password]", "password123");
await formWith(club, "[name=clubName]").locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard/, { timeout: 20000 });

async function addPlayer(name, dob, id, email) {
  await club.goto(`${B}/dashboard/squad`); const f = formWith(club, "[name=dateOfBirth]");
  await f.locator("[name=name]").fill(name); await f.locator("[name=position]").selectOption("MID"); await f.locator("[name=dateOfBirth]").fill(dob);
  if (id) { await f.locator("[name=idCountry]").fill("ZM"); await f.locator("[name=idNumber]").fill(id); }
  if (email) await f.locator("[name=inviteEmail]").fill(email);
  await f.evaluate((form) => form.requestSubmit());
  const panel = club.locator("form").filter({ has: club.locator("[name=idNumber]") });
  await panel.locator("[role=status], [role=alert]").first().waitFor({ timeout: 15000 });
  return body(club);
}

let invite;
await step("a club adds a player with a document and an email: the invite goes to that email", async () => {
  const t = await addPlayer(`Ann ${tag}`, "1998-04-05", ID1.replace(/(\d{6})(\d{2})(\d+)/, "$1/$2/$3"), `ann-${tag}@example.test`);
  invite = (await club.getByLabel("Invite link").inputValue()).replace(/^https?:\/\/[^/]+/, B);
  check("a club adds a player with a document and an email: the invite goes to that email", t.includes(`We emailed their invite to ann-${tag}@example.test`) && invite.includes("/claim/"), t.match(/Added.{0,160}/)?.[0]);
});

await step("the same document typed differently is refused as a duplicate", async () => {
  const t = await addPlayer(`Ann Again ${tag}`, "1998-04-05", ID1.replace(/(\d{4})/, "$1 "));
  check("the same document typed differently is refused as a duplicate", t.includes(`Ann ${tag} is already on GSN with this document, at ${clubName}`), t.match(/.{0,80}already.{0,120}/)?.[0] ?? t.slice(0, 300));
});

await step("someone else holding the link cannot claim the profile", async () => {
  at = "other signup"; const other = await phone(); await signup(other, `notann-${tag}@example.test`, "/me");
  await other.goto(invite); await settle(other); const t = await body(other);
  check("someone else holding the link cannot claim the profile", t.includes("This invite was sent to a•••@example.test") && (await other.getByRole("button", { name: /claim my profile/ }).count()) === 0);
});

await step("the invited player claims with their own email", async () => {
  at = "ann signup"; const ann = await phone(); await signup(ann, `ann-${tag}@example.test`, "/me");
  await ann.goto(invite); await settle(ann); await ann.getByRole("button", { name: "This is me: claim my profile" }).click(); await ann.waitForURL(/\/me/, { timeout: 20000 });
  await ann.goto(`${B}/player/channel`); await settle(ann); const t = await body(ann);
  check("the invited player claims with their own email", new RegExp(`National ID from ZM, ending ${ID1.slice(-4)}`).test(t), t.match(/National ID[^.]*/)?.[0]);
});

let agent, slug, fp, freeUrl;
await step("a verified agent adds an adult free agent; a minor and a duplicate are refused", async () => {
  at = "agent signup"; agent = await phone(); await signup(agent, `agent-${tag}@example.test`, "/agencies/register");
  const f = formWith(agent, "[name=licenceNumber]");
  await f.locator("[name=name]").fill(`Ident Agency ${tag}`); await f.locator("[name=licenceNumber]").fill(`LIC-${tag}`); await f.locator("[name=licenceAuthority]").fill("FAZ");
  await f.locator("[name=contactEmail]").fill(`agent-${tag}@example.test`); await f.locator("[name=country]").fill("Zambia");
  await f.locator("button[type=submit]").click(); await agent.waitForURL(/\/agency\/[^/]+$/, { timeout: 20000 }); slug = agent.url().split("/agency/")[1];
  at = "admin verify"; const admin = await phone(); await signup(admin, process.env.E2E_ADMIN_EMAIL, "/me");
  await admin.goto(`${B}/admin/agencies`); await settle(admin);
  await admin.locator("li").filter({ hasText: `Ident Agency ${tag}` }).getByRole("button", { name: "Verify licence" }).click();
  await admin.locator("li").filter({ hasText: `Ident Agency ${tag}` }).getByRole("button", { name: "Remove verification" }).waitFor({ timeout: 15000 });
  at = "add"; await agent.goto(`${B}/agency/${slug}/clients/new`); await settle(agent);
  const fill = async (dob, id) => {
    const g = formWith(agent, "[name=idNumber]");
    await g.locator("[name=name]").fill(`Free Kid ${tag}`); await g.locator("[name=position]").selectOption("FWD"); await g.locator("[name=dateOfBirth]").fill(dob);
    await g.locator("[name=email]").fill(`free-${tag}@example.test`); await g.locator("[name=idCountry]").fill("ZM"); await g.locator("[name=idNumber]").fill(id);
    await g.locator("button[type=submit]").click();
  };
  await fill("2012-01-01", ID2); const minor = await agent.getByText("Players under 18 are added by their club").waitFor({ timeout: 10000 }).then(() => true, () => false);
  await fill("1999-01-01", ID1); const dup = await agent.getByText(`Ann ${tag} is already on GSN`).waitFor({ timeout: 10000 }).then(() => true, () => false);
  await fill("1999-01-01", ID2); await agent.getByLabel("Invite link").waitFor({ timeout: 15000 });
  invite = (await agent.getByLabel("Invite link").inputValue()).replace(/^https?:\/\/[^/]+/, B);
  check("a verified agent adds an adult free agent; a minor and a duplicate are refused", minor && dup && invite.includes("/claim/"), `minor ${minor} dup ${dup}`);
});

await step("the free agent accepts: their account is made and the agency becomes their agent", async () => {
  at = "free signup"; fp = await phone(); await signup(fp, `free-${tag}@example.test`, "/me");
  await fp.goto(invite); await settle(fp); const inv = await body(fp);
  await fp.getByRole("button", { name: "This is me: claim my profile" }).click(); await fp.waitForURL(/\/me/, { timeout: 20000 });
  await fp.goto(`${B}/player/channel`); await settle(fp); const ch = await body(fp);
  await agent.goto(`${B}/agency/${slug}/clients`); await settle(agent); const cl = await body(agent);
  check("the free agent accepts: their account is made and the agency becomes their agent", inv.includes(`confirms Ident Agency ${tag} as your agent`) && ch.includes("You are a free agent on GSN") && new RegExp(`Free Kid ${tag}.{0,60}Free agent.{0,10}Client since`).test(cl), cl.match(/Free Kid.{0,90}/)?.[0]);
});

await step("the professional side can search by ID; a fan cannot", async () => {
  await agent.goto(`${B}/transfers/find`); await settle(agent);
  await agent.locator("#s-country").fill("ZM"); await agent.locator("#s-number").fill(ID1); await agent.getByRole("button", { name: "Search" }).click();
  await agent.getByText(`Ann ${tag}`).waitFor({ timeout: 15000 }); const found = await body(agent);
  await agent.locator("#s-number").fill("99999999"); await agent.getByRole("button", { name: "Search" }).click();
  const none = await agent.getByText("No player on GSN has this document").waitFor({ timeout: 15000 }).then(() => true, () => false);
  const fan = await phone(); await signup(fan, `fan-${tag}@example.test`, "/me");
  await fan.goto(`${B}/transfers/find`); await settle(fan); await fan.locator("#s-country").fill("ZM"); await fan.locator("#s-number").fill(ID1); await fan.getByRole("button", { name: "Search" }).click();
  const refused = await fan.getByText("Searching by ID is for clubs, agents and associations").waitFor({ timeout: 15000 }).then(() => true, () => false);
  check("the professional side can search by ID; a fan cannot", found.includes(clubName) && found.includes(`ending ${ID1.slice(-4)}`) && none && refused, `none ${none} refused ${refused}`);
});

await step("a free agent is listed in the transfer market and has a public profile", async () => {
  await club.goto(`${B}/transfers?free=1&q=${encodeURIComponent(`Free Kid ${tag}`)}`); await settle(club);
  const listed = await body(club);
  await club.getByRole("link", { name: `Free Kid ${tag}` }).first().click(); await club.waitForURL(/\/players\/[0-9a-f-]{36}/, { timeout: 15000 }); freeUrl = club.url(); await settle(club); await club.locator("#ap-message").waitFor({ timeout: 15000 }).catch(() => {});
  const t = await body(club);
  check("a free agent is listed in the transfer market and has a public profile", new RegExp(`Free Kid ${tag}.{0,80}Free agent`).test(listed) && t.includes("Free agent") && t.includes("no club, no transfer fee") === false && (await club.locator("#ap-message").count()) === 1, listed.match(/Free Kid.{0,80}/)?.[0]);
});

await step("a transfer offer for a free agent is sent to the approach form instead", async () => {
  const id = freeUrl.split("/players/")[1].split(/[?#]/)[0];
  await club.goto(`${B}/transfers/offers/new?player=${id}`); await club.waitForURL(/\/players\/[0-9a-f-]{36}/, { timeout: 15000 });
  check("a transfer offer for a free agent is sent to the approach form instead", (await club.locator("#ap-message").count()) === 1);
});

await step("the club approaches the free agent; a second approach waits for the first", async () => {
  await club.locator("#ap-kind").selectOption("contract"); await club.locator("#ap-message").fill("We would like you to join our first team squad for the new season.");
  await club.locator("#ap-wage").fill("1500"); await club.getByRole("button", { name: "Send approach" }).click();
  at = "sent"; await club.getByText("Sent. Free answers from their GSN account").or(club.locator("[role=alert]")).first().waitFor({ timeout: 15000 });
  const err = await club.locator("#approach [role=alert]").count() ? await club.locator("#approach [role=alert]").innerText() : ""; if (err) throw new Error(err);
  await club.reload(); await settle(club); const t = await body(club);
  check("the club approaches the free agent; a second approach waits for the first", t.includes("Offer a contract") && t.includes("Waiting for the player") && (await club.locator("#ap-message").count()) === 0);
});

await step("the free agent accepts and joins the club's squad; other ways in close", async () => {
  await fp.goto(`${B}/player/transfers`); await settle(fp); const inbox = await body(fp);
  await fp.getByRole("button", { name: `Accept and join ${clubName}` }).click();
  await fp.getByText("Accepted").first().waitFor({ timeout: 15000 });
  await club.goto(`${B}/dashboard/squad`); await settle(club); const squad = await body(club);
  await club.goto(freeUrl); await settle(club); const prof = await body(club);
  check("the free agent accepts and joins the club's squad; other ways in close", /1,?500\.00 a month/.test(inbox) && squad.includes(`Free Kid ${tag}`) && prof.includes(clubName) && (await club.locator("#ap-message").count()) === 0, inbox.match(/Approaches from clubs.{0,200}/)?.[0]);
});

await step("phone width: squad, add-a-player and claim pages have no sideways scroll", async () => {
  const over = [];
  for (const [p, u] of [[club, "/dashboard/squad"], [agent, `/agency/${slug}/clients/new`], [agent, `/agency/${slug}/clients`], [club, "/transfers?free=1"], [fp, "/player/transfers"]]) {
    await p.goto(`${B}${u}`); await settle(p);
    const d = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); if (d > 0) over.push(`${u} +${d}px`);
  }
  check("phone width: squad, add-a-player and claim pages have no sideways scroll", !over.length, over.join(", "));
});

await browser.close();
console.log(failures ? `${failures} FAILED` : "ALL PASSED");
process.exit(failures ? 1 : 0);
