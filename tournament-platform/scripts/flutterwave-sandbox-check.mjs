// Settles the one thing we could not confirm from Flutterwave's docs: does POST /v3/payments with our body return a hosted checkout link?
// Run with a SANDBOX (test) secret key. It creates one unpaid checkout and moves no money.
//   FLW_SECRET_KEY=FLWSECK_TEST-... node scripts/flutterwave-sandbox-check.mjs [ZMW]
const key = process.env.FLW_SECRET_KEY;
const currency = process.argv[2] || "ZMW";
if (!key) { console.error("Set FLW_SECRET_KEY to a Flutterwave TEST secret key."); process.exit(2); }
if (!/_TEST-/.test(key)) { console.error("Refusing: this does not look like a test key (expected FLWSECK_TEST-...)."); process.exit(2); }
const ref = `GSN-CHECK-${Date.now()}`;
const options = currency === "ZMW" ? "card,mobilemoneyzambia" : "card";
const res = await fetch("https://api.flutterwave.com/v3/payments", {
  method: "POST",
  headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
  body: JSON.stringify({ tx_ref: ref, amount: "10.00", currency, redirect_url: "https://example.com/return", customer: { email: "check@example.com" }, payment_options: options, customizations: { title: "GSN", description: "connection check" } }),
});
const json = await res.json().catch(() => ({}));
console.log("HTTP", res.status, "status:", json.status, "message:", json.message);
console.log("data.link present:", typeof json.data?.link === "string");
if (json.data?.link) console.log("Open this in a browser and pay with a Flutterwave test card/number:", json.data.link, "\nReference:", ref);
const v = await fetch(`https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(ref)}`, { headers: { Authorization: `Bearer ${key}` } });
console.log("verify_by_reference before paying:", v.status, (await v.json().catch(() => ({}))).message);
process.exit(res.ok && json.data?.link ? 0 : 1);
