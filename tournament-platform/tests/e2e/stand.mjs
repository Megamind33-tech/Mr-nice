/** The Stand: fans join a club, get permanent member numbers, founders are listed, members vote; paid membership counts only once the provider confirms. */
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
async function signup(p, email, next) {
  await p.goto(`${B}/signup?next=${encodeURIComponent(next)}`);
  const f = formWith(p, "[name=password]"); await f.locator("[name=email]").fill(email); await f.locator("[name=password]").fill("password123"); await f.locator("button[type=submit]").click();
  await p.waitForURL((u) => new URL(u).pathname === next, { timeout: 40000 });
}

const club = await desk(); club.on("dialog", (d) => d.accept());
let page = "", f1, f2;

await step("a club opens its Stand: free by default, with a public members page", async () => {
  await club.goto(`${B}/register`);
  await club.fill("[name=clubName]", `Stand FC ${tag}`); await club.fill("[name=email]", `standfc-${tag}@example.test`); await club.fill("[name=password]", "password123");
  await formWith(club, "[name=clubName]").locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard/, { timeout: 20000 });
  await club.goto(`${B}/dashboard/members`); await settle(club);
  page = B + await club.getByRole("link", { name: "Open the public members page" }).getAttribute("href");
  const t = await body(club);
  check("a club opens its Stand: free by default, with a public members page", /0 members/.test(t) && /\/clubs\/.+\/members$/.test(page), page);
});

await step("the first fan joins free and becomes founder member #00001", async () => {
  f1 = await phone(); await signup(f1, `stand1-${tag}@example.test`, "/me");
  await f1.goto(page); await settle(f1); const before = await body(f1);
  await formWith(f1, "button:has-text('Join for free')").getByRole("button", { name: "Join for free" }).click();
  await f1.getByTestId("member-card").waitFor({ timeout: 15000 }); const t = await body(f1);
  check("the first fan joins free and becomes founder member #00001", /Free to join/.test(before) && /#00001/.test(t) && /Founder member since/.test(t) && (await f1.getByTestId("member-count").innerText()) === "1");
});

await step("a vote on team selection is refused; a kit vote opens", async () => {
  await club.goto(`${B}/dashboard/members`); await settle(club);
  const f = formWith(club, "[name=question]");
  await f.locator("[name=question]").fill("Who should start in the line-up on Saturday?"); await f.locator("[name=options]").fill("Ann\nBob");
  await f.getByRole("button", { name: "Open the vote" }).click(); await f.getByText(/can't vote on team selection/).waitFor({ timeout: 15000 });
  await f.locator("[name=question]").fill("Which design should be our third kit?"); await f.locator("[name=options]").fill("Green hoops\nGold sash");
  await f.getByRole("button", { name: "Open the vote" }).click(); await f.getByText("The vote is open to members.").waitFor({ timeout: 15000 });
  check("a vote on team selection is refused; a kit vote opens", (await body(club)).includes("Which design should be our third kit?"));
});

await step("only members vote, once; results show after voting", async () => {
  f2 = await phone(); await signup(f2, `stand2-${tag}@example.test`, "/me");
  await f2.goto(page); await settle(f2); const outsider = await body(f2);
  const radios = await f2.locator("[name=option]").count();
  await f1.goto(page); await settle(f1);
  const v = formWith(f1, "[name=option]"); await v.getByLabel("Gold sash").check(); await v.getByRole("button", { name: "Cast my vote" }).click();
  await f1.getByText("(your vote)").waitFor({ timeout: 15000 }); const t = await body(f1);
  check("only members vote, once; results show after voting", radios === 0 && /Join the Stand to vote/.test(outsider) && /Gold sash \(your vote\) 100%/.test(t) && /1 vote/.test(t)
    && (await f1.locator("[name=option]").count()) === 0, `radios ${radios}`);
});

await step("the club charges a yearly fee; the next fan's number comes only after the provider confirms", async () => {
  await club.goto(`${B}/dashboard/members`); await settle(club);
  const s = formWith(club, "[name=fee]"); await s.locator("[name=fee]").fill("20"); await s.locator("[name=founders]").fill("1");
  await s.locator("[name=perks]").fill("Priority for away tickets"); await s.getByRole("button", { name: "Save membership" }).click(); await s.getByText("Saved.").waitFor({ timeout: 15000 });
  await f2.goto(page); await settle(f2);
  const pf = formWith(f2, "[name=provider]"); await pf.locator('[name=provider][value="test"]').check(); await pf.getByRole("button", { name: /Join for/ }).click();
  await f2.waitForURL(/\/pay\/test\//, { timeout: 15000 }); await f2.getByRole("button", { name: "Approve with mobile money" }).waitFor({ timeout: 15000 });
  const peek = await f2.context().newPage(); await peek.goto(page); await settle(peek); const pending = (await peek.getByTestId("member-card").count()) === 0; await peek.close();
  await f2.getByRole("button", { name: "Approve with mobile money" }).click(); await f2.waitForURL(/\/billing\/return\//, { timeout: 15000 });
  await f2.goto(page); await settle(f2); const t = await body(f2);
  check("the club charges a yearly fee; the next fan's number comes only after the provider confirms", pending && /#00002/.test(t) && /Member since/.test(t) && !/#00002 Founder/.test(t) && /Paid until/.test(t) && /Priority for away tickets/.test(t),
    `pending ${pending} ${t.match(/Your membership.{0,80}/)?.[0]}`);
});

await step("the wall lists founders apart, and a member can hide their name", async () => {
  const founders = await f2.getByTestId("founders").locator("li").count();
  const before = await body(f2);
  await f2.getByRole("button", { name: "Hide my name from the wall" }).click(); await f2.getByRole("button", { name: "Show my name on the wall" }).waitFor({ timeout: 15000 });
  await f2.reload(); await settle(f2); const after = await body(f2);
  check("the wall lists founders apart, and a member can hide their name", founders === 1 && /#00001/.test(before) && /members #00002/i.test(before) && !/members #00002/i.test(after), `founders ${founders} ${before.match(/The wall.{0,160}/i)?.[0]}`);
});

await step("closing a vote publishes the result; the fan's memberships page shows the card", async () => {
  await club.goto(`${B}/dashboard/members`); await settle(club);
  await club.getByRole("button", { name: "Close the vote now" }).click(); await club.getByRole("button", { name: "Close the vote now" }).waitFor({ state: "detached", timeout: 15000 });
  await f2.goto(page); await settle(f2); const t = await body(f2);
  await f2.goto(`${B}/me/memberships`); await settle(f2); const m = await body(f2);
  check("closing a vote publishes the result; the fan's memberships page shows the card", /closed/i.test(t) && /Result: Gold sash/i.test(t) && /#00002/.test(m) && /Paid until/.test(m));
});

await step("phone width: the members page has no sideways scroll", async () => {
  await f1.goto(page); await settle(f1);
  const d = await f1.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check("phone width: the members page has no sideways scroll", d <= 0, `+${d}px`);
});

await browser.close();
console.log(failures ? `${failures} FAILED` : "ALL PASSED");
process.exit(failures ? 1 : 0);
