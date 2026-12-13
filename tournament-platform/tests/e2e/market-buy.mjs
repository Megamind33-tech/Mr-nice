/** Second-hand gear bought through GSN: paid, sent, received; a second purchase refunded before sending puts the item back on sale. */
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

async function signup(email) {
  const p = ok(await page()); await p.goto(`${B}/signup`);
  const f = formWith(p, "[name=password]"); await f.locator("[name=email]").fill(email); await f.locator("[name=password]").fill("password123");
  await f.locator("button[type=submit]").click(); await p.waitForURL((u) => !u.pathname.startsWith("/signup"), { timeout: 20000 }); return p;
}
async function testPay(p, form, button) {
  await form.locator('[name=provider][value="test"]').check(); await form.getByRole("button", { name: button }).click();
  await p.waitForURL(/\/pay\/test\//, { timeout: 15000 }); await p.getByRole("button", { name: "Approve with mobile money" }).click(); await p.waitForURL(/\/billing\/return\//, { timeout: 15000 });
}
async function adminApproveRefund(match) {
  const a = ok(await page()); await a.goto(`${B}/signup?next=/admin`);
  const f = formWith(a, "[name=password]"); await f.locator("[name=email]").fill(process.env.E2E_ADMIN_EMAIL); await f.locator("[name=password]").fill("password123");
  await f.locator("button[type=submit]").click(); await a.waitForURL((u) => !u.pathname.startsWith("/signup"), { timeout: 20000 }).catch(() => {});
  if (a.url().includes("/signup")) { await a.goto(`${B}/login?next=/admin`); const g = formWith(a, "[name=password]"); await g.locator("[name=email]").fill(process.env.E2E_ADMIN_EMAIL); await g.locator("[name=password]").fill("password123"); await g.locator("button[type=submit]").click(); await a.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20000 }); }
  await a.goto(`${B}/admin/billing`); await settle(a);
  const row = a.locator("#refunds li").filter({ hasText: match }).first();
  await row.getByRole("button", { name: "Approve refund" }).click(); await row.waitFor({ state: "detached", timeout: 20000 });
  await a.context().close();
}
async function askRefund(p, match) {
  await p.goto(`${B}/billing`); await settle(p);
  const row = p.locator("tr").filter({ hasText: match }).first();
  await row.getByText("Ask for a refund").click(); await row.locator("[name=reason]").fill("Ordered the wrong size, please refund.");
  await row.getByRole("button", { name: "Send request" }).click(); await p.getByText("Refund requested").first().waitFor({ timeout: 15000 });
}
const seller = await signup(`seller-${tag}@example.test`);
async function listGear(title, price) {
  await seller.goto(`${B}/market/new`); await settle(seller);
  const f = formWith(seller, "[name=title]");
  await f.locator("[name=kind]").selectOption("gear"); await f.locator("[name=category]").selectOption("boots");
  await f.locator("[name=title]").fill(title); await f.locator("[name=description]").fill("Worn twice, size 42, studs in good shape.");
  await f.locator("[name=condition]").selectOption("like_new").catch(() => {});
  await f.locator("[name=priceUnit]").selectOption("fixed").catch(() => {}); await f.locator("[name=price]").fill(price); await f.locator("[name=currency]").fill("USD");
  await f.locator("[name=country]").fill("Kenya"); await f.locator("[name=adult]").check();
  await f.locator("button[type=submit]").click(); await seller.waitForURL(/\/market\/[0-9a-f-]{36}$/, { timeout: 15000 }); return seller.url();
}
const buyer = await signup(`buyer-${tag}@example.test`);
async function buy(url, price) {
  await buyer.goto(url); await settle(buyer);
  const f = formWith(buyer, "[name=delivery]"); await f.locator("[name=delivery]").fill("Collect in Nairobi CBD, call +254 700 000 000");
  await testPay(buyer, f, `Buy for ${price}`);
}
let boots = "";
await step("a buyer pays for fixed-price boots through GSN; the listing is sold", async () => {
  boots = await listGear(`Boots ${tag}`, "20");
  await buy(boots, "$20.00");
  await buyer.goto(boots); await settle(buyer); const t = await buyer.locator("main").first().innerText();
  await buyer.goto(`${B}/me/purchases`); await settle(buyer); const p = await buyer.locator("main").first().innerText();
  check("a buyer pays for fixed-price boots through GSN; the listing is sold", t.includes("Sold") && !t.includes("Buy through GSN") && p.includes(`Boots ${tag}`) && p.includes("Paid: seller to send"), "");
});

await step("the seller sees the delivery details and marks it sent; the buyer confirms", async () => {
  await seller.goto(`${B}/me/purchases`); await settle(seller); const s = await seller.locator("main").first().innerText();
  await seller.getByRole("button", { name: "Mark sent" }).click(); await seller.getByText("Sent: waiting for the buyer").waitFor({ timeout: 15000 });
  await buyer.reload(); await settle(buyer);
  await buyer.getByRole("button", { name: "Confirm received" }).click(); await buyer.getByText("Received").first().waitFor({ timeout: 15000 });
  check("the seller sees the delivery details and marks it sent; the buyer confirms", s.includes("Nairobi CBD") && s.includes("you sold"), "");
});

await step("a seller sees no buy button on their own listing", async () => {
  const own = await listGear(`Gloves ${tag}`, "15");
  const t = await seller.locator("main").first().innerText();
  check("a seller sees no buy button on their own listing", !t.includes("Buy through GSN") && !!own, "");
  boots = own;
});

await step("refunded before sending: the order is refunded and the gloves go back on sale", async () => {
  await buy(boots, "$15.00");
  await buyer.goto(boots); await settle(buyer); const sold = (await buyer.locator("main").first().innerText()).includes("Sold");
  at = "ask"; await askRefund(buyer, "$15.00");
  at = "admin"; await adminApproveRefund("$15.00");
  await buyer.goto(`${B}/me/purchases`); await settle(buyer); const p = await buyer.locator("main").first().innerText();
  const g = ok(await page()); await g.goto(boots); await settle(g); const back = await g.locator("main").first().innerText();
  check("refunded before sending: the order is refunded and the gloves go back on sale", sold && p.includes("Refunded") && !back.includes("Sold"), `sold ${sold}`);
});

await browser.close();
console.log(failures ? `${failures} FAILED` : "ALL PASSED");
process.exit(failures ? 1 : 0);
