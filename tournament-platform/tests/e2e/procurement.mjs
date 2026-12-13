/** Commercial Exchange phase 3: accepted quote -> purchase order, paid in parts through GSN, delivered, disputed, confirmed, rated; supply agreement. */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require(process.env.PLAYWRIGHT_PATH ?? "/opt/node-tools/node_modules/playwright"); }

const B = process.env.BASE_URL ?? "http://localhost:3311";
const tag = Date.now().toString(36);
const browser = await pw.chromium.launch();
let failures = 0, at = "";
const check = (name, ok, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? `  (${extra})` : ""}`); if (!ok) failures++; };
const step = async (name, fn) => { at = ""; try { await fn(); } catch (e) { check(name, false, `${at ? `at ${at}: ` : ""}${String(e.message).split("\n")[0]}`); } };
const page = async (w = 1280) => (await browser.newContext({ viewport: { width: w, height: 900 } })).newPage();
const settle = (p) => p.waitForLoadState("networkidle");
const formWith = (p, sel) => p.locator("form").filter({ has: p.locator(sel) }).first();
const text = async (p) => p.locator("main").first().innerText();
const ok = (p) => { p.on("dialog", (d) => d.accept()); return p; };

const club = ok(await page());
await club.goto(`${B}/register`);
await club.fill("[name=clubName]", `Supply FC ${tag}`); await club.fill("[name=email]", `supfc-${tag}@example.test`); await club.fill("[name=password]", "password123");
await formWith(club, "[name=clubName]").locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard/, { timeout: 20000 });

const sup = ok(await page());
await sup.goto(`${B}/signup?next=/market/new`);
{ const f = formWith(sup, "[name=password]"); await f.locator("[name=email]").fill(`bus-${tag}@example.test`); await f.locator("[name=password]").fill("password123"); await f.locator("button[type=submit]").click(); await sup.waitForURL((u) => !u.pathname.startsWith("/signup"), { timeout: 20000 }); await sup.goto(`${B}/market/new`); await settle(sup); }

let listingUrl = "", needUrl = "";
const title = `Team bus hire ${tag}`;
await step("a supplier lists team transport with a club discount", async () => {
  const f = formWith(sup, "[name=title]");
  await f.locator("[name=category]").selectOption("travel");
  await f.locator("[name=title]").fill(title);
  await f.locator("[name=description]").fill("Two 60-seat coaches with drivers, for match days and tournaments.");
  await f.locator("[name=priceUnit]").selectOption("day"); await f.locator("[name=price]").fill("2000"); await f.locator("[name=currency]").fill("USD");
  await f.locator("[name=country]").fill("Zambia"); await f.locator("[name=clubDiscount]").fill("10"); await f.locator("[name=adult]").check();
  await f.locator("button[type=submit]").click(); await sup.waitForURL(/\/market\/[0-9a-f-]{36}$/, { timeout: 15000 }); await settle(sup);
  listingUrl = sup.url();
  await sup.getByText("off for clubs on GSN").waitFor({ timeout: 10000 }).catch(() => {});
  const t = await text(sup);
  check("a supplier lists team transport with a club discount", t.includes("10% off for clubs on GSN") && t.includes("1,800"), t.match(/.*off for clubs.*/)?.[0] ?? t.slice(0, 300).replace(/\n/g, " | "));
});

await step("the club posts a need and sees the matching supplier, discount first", async () => {
  await club.goto(`${B}/dashboard/needs`); await settle(club);
  const f = formWith(club, "[name=detail]");
  await f.locator("[name=kind]").selectOption("transport");
  await f.locator("[name=title]").fill(`Away trip to Ndola ${tag}`);
  await f.locator("[name=detail]").fill("Transport for 25 players and staff, Lusaka to Ndola and back, one day.");
  await f.locator("[name=budget]").fill("5000"); await f.locator("[name=currency]").fill("USD"); await f.locator("[name=country]").fill("Zambia");
  await f.locator("button[type=submit]").click(); await club.waitForURL(/\/dashboard\/needs\/[0-9a-f-]{36}$/, { timeout: 15000 }); await settle(club);
  needUrl = club.url();
  const t = await text(club);
  check("the club posts a need and sees the matching supplier, discount first", t.includes(title) && t.includes("10% off for clubs"), "");
});

await step("the club asks the supplier for a quote; the supplier leaves the list", async () => {
  const card = club.locator("li").filter({ hasText: title }).first();
  await card.locator("[name=message]").fill("Can you do Saturday 7am?");
  await card.locator("button[type=submit]").click(); await club.getByText("Waiting for the supplier").waitFor({ timeout: 10000 });
  await club.reload(); await settle(club);
  const t = await text(club);
  check("the club asks the supplier for a quote; the supplier leaves the list", t.includes("Waiting for the supplier") && !t.includes("Ask for a quote"), "");
});

await step("the supplier is notified and sends a price", async () => {
  await sup.goto(`${B}/me/quotes`); await settle(sup);
  const t0 = await text(sup);
  const f = formWith(sup, "[name=validDays]");
  await f.locator("[name=price]").fill("3600"); await f.locator("[name=note]").fill("Two days of coach hire with the 10% club discount applied.");
  await f.locator("button[type=submit]").click(); await sup.getByText("Your price:").waitFor({ timeout: 10000 });
  await sup.reload(); await settle(sup);
  check("the supplier is notified and sends a price", t0.includes("Can you do Saturday 7am?") && (await text(sup)).includes("Price received"), "");
});


let poUrl = "";
async function pay(amount) {
  const f = formWith(club, "[name=amount]");
  await f.locator("[name=amount]").fill(amount); await f.locator('[name=provider][value="test"]').check();
  await f.getByRole("button", { name: "Continue to payment" }).click();
  await club.waitForURL(/\/pay\/test\//, { timeout: 15000 }); await club.getByRole("button", { name: "Approve with mobile money" }).click(); await club.waitForURL(/\/billing\/return\//, { timeout: 15000 });
  await club.goto(poUrl); await settle(club);
}

await step("accepting the price creates a purchase order the supplier can see", async () => {
  await club.goto(needUrl); await settle(club);
  await club.getByRole("button", { name: "Accept price" }).click(); await club.waitForURL(/\/po\/[0-9a-f-]{36}$/, { timeout: 15000 }); await settle(club);
  poUrl = club.url(); await club.getByText("Left to pay").waitFor({ timeout: 15000 });
  const t = await club.locator("body").innerText();
  await sup.goto(`${B}/me/purchase-orders`); await settle(sup); const s = await text(sup);
  check("accepting the price creates a purchase order the supplier can see", t.includes("Ordered") && /Total\s+\$3,600\.00/.test(t) && t.includes("Left to pay") && s.includes(`Supply FC ${tag}`) && s.includes("$3,600.00"), JSON.stringify([t.includes("Ordered"), /Total\s+\$3,600\.00/.test(t), t.includes("Left to pay"), s.includes(`Supply FC ${tag}`), s.includes("$3,600.00"), t.slice(0, 200)]));
});

await step("an outsider cannot open the order", async () => {
  const o = await page(); await o.goto(`${B}/signup`);
  { const f = formWith(o, "[name=password]"); await f.locator("[name=email]").fill(`nosy-${tag}@example.test`); await f.locator("[name=password]").fill("password123"); await f.locator("button[type=submit]").click(); await o.waitForURL((u) => !u.pathname.startsWith("/signup"), { timeout: 20000 }); }
  await o.goto(poUrl); await settle(o);
  const body = await o.locator("body").innerText();
  check("an outsider cannot open the order", !body.includes("Left to pay") && !body.includes(`bus-${tag}`), "");
});

await step("the supplier ships; the club pays 1,000 then the remaining 2,600 through GSN", async () => {
  await sup.goto(poUrl); await settle(sup);
  await sup.getByRole("button", { name: "Mark on its way" }).click(); await sup.getByText("On its way").first().waitFor({ timeout: 15000 });
  at = "first"; await club.goto(poUrl); await settle(club); await pay("1000");
  let t = await text(club); const part = /Paid \(confirmed\)\s+\$1,000\.00/.test(t) && /Left to pay\s+\$2,600\.00/.test(t) && !t.includes("Cancel order");
  at = "rest"; await pay("2600"); t = await text(club);
  const full = /Paid \(confirmed\)\s+\$3,600\.00/.test(t) && (await club.locator("[name=amount]").count()) === 0;
  await sup.reload(); await settle(sup); const s = await text(sup);
  check("the supplier ships; the club pays 1,000 then the remaining 2,600 through GSN", part && full && /Paid \(confirmed\)\s+\$3,600\.00/.test(s) && !s.includes("Club paid me directly"), `part ${part} full ${full}`);
});

await step("delivered, problem reported, delivered again, confirmed received", async () => {
  await sup.getByRole("button", { name: "Mark delivered" }).click(); await sup.getByText("Delivered: waiting for the club").first().waitFor({ timeout: 15000 });
  await club.reload(); await settle(club);
  const f = formWith(club, "[name=note]"); await f.locator("[name=note]").fill("Only one coach arrived."); await f.getByRole("button", { name: "Report a problem" }).click();
  await club.getByText("Problem reported").first().waitFor({ timeout: 15000 });
  await sup.reload(); await settle(sup); const s = await text(sup);
  await sup.getByRole("button", { name: "Mark delivered" }).click(); await sup.getByText("Delivered: waiting for the club").first().waitFor({ timeout: 15000 });
  await club.reload(); await settle(club);
  await club.getByRole("button", { name: "Confirm received" }).click(); await club.getByText("Received and confirmed").first().waitFor({ timeout: 15000 });
  check("delivered, problem reported, delivered again, confirmed received", s.includes("Only one coach arrived."), "");
});

await step("the club rates the supplier; the rating shows on the listing", async () => {
  const f = formWith(club, "[name=rating]"); await f.locator("[name=rating]").selectOption("4"); await f.locator("[name=ratingNote]").fill("Second coach came an hour late.");
  await f.getByRole("button", { name: "Save rating" }).click(); await club.getByText("You rated this supplier").waitFor({ timeout: 15000 });
  await club.goto(listingUrl); await settle(club);
  check("the club rates the supplier; the rating shows on the listing", (await text(club)).includes("Rated 4 of 5 by clubs after 1 confirmed order"), "");
});

await step("a supply agreement: exclusivity needs a scope; both sides accept", async () => {
  await club.goto(poUrl); await settle(club);
  let f = formWith(club, "[name=scope]");
  await f.locator("[name=exclusive]").check(); await f.getByRole("button", { name: "Propose agreement" }).click();
  const refused = await club.getByText("Say what the exclusivity covers").waitFor({ timeout: 10000 }).then(() => true, () => false);
  f = formWith(club, "[name=scope]"); await f.locator("[name=exclusive]").check(); await f.locator("[name=scope]").fill("Away-match coach hire");
  await f.getByRole("button", { name: "Propose agreement" }).click(); await club.waitForURL(/\/agreements\/[0-9a-f-]{36}$/, { timeout: 15000 }); await settle(club);
  const agUrl = club.url(); await club.getByText("Supply agreement between").first().waitFor({ timeout: 15000 }); const terms = await club.locator("body").innerText();
  for (const [p, name] of [[club, "Club Secretary"], [sup, "Bus Owner"]]) {
    await p.goto(agUrl); await settle(p);
    const a = formWith(p, "[name=signerName]"); await a.locator("[name=signerName]").fill(name); await a.locator("[name=agree]").check();
    await a.locator("button[type=submit]").click(); await p.locator("[name=signerName]").waitFor({ state: "detached", timeout: 15000 }).catch(() => {}); await p.reload(); await settle(p);
  }
  check("a supply agreement: exclusivity needs a scope; both sides accept", refused && terms.includes("for Away-match coach hire only") && (await sup.locator("body").innerText()).includes("Accepted by all parties"), `refused ${refused} terms ${terms.includes("for Away-match coach hire only")} ${(await sup.locator("body").innerText()).replace(/\s+/g, " ").match(/Waiting for acceptance|Accepted by all parties|Declined/)?.[0]} ${(await sup.locator("body").innerText()).includes("already accepted")}`);
});

await step("375 px: the order page does not overflow", async () => {
  await club.setViewportSize({ width: 375, height: 800 }); await club.goto(poUrl); await settle(club);
  const w = await club.evaluate(() => document.documentElement.scrollWidth);
  check("375 px: the order page does not overflow", w <= 375, String(w));
});

await browser.close();
console.log(failures ? `${failures} FAILED` : "ALL PASSED");
process.exit(failures ? 1 : 0);
