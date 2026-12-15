import "server-only";
import { timingSafeEqual } from "node:crypto";
import type { AdapterDef, PaymentProvider } from "./types";

/**
 * Flutterwave (v3) adapter.
 *
 * Confirmed from Flutterwave's official Node SDK (github.com/Flutterwave/Node-v3, lib/rave.base.js and
 * services/transactions/*), read 2026-12-12:
 *  - base URL https://api.flutterwave.com/, the secret key as a Bearer token, test and live chosen by the key used;
 *  - GET  v3/transactions/{id}/verify and GET v3/transactions/verify_by_reference?tx_ref=…;
 *  - POST v3/transactions/{id}/refund with { amount };
 *  - verify response fields: id, tx_ref, amount, currency, status ("successful"), app_fee, amount_settled, payment_type.
 *
 * NOT confirmed from a source that loaded (developer.flutterwave.com returned 404 during the build), so listed in
 * `unconfirmed` and the provider cannot be switched on until a sandbox payment has gone through end to end:
 *  - hosted checkout ("Flutterwave Standard"): POST v3/payments returning data.link;
 *  - webhook authentication: the "verif-hash" header equal to the secret hash set in the Flutterwave dashboard.
 * Checked 2026-12-15 against search results quoting Flutterwave's v3 webhook and Zambia payout pages (the docs site itself
 * returned 404 to our fetch, so this is second-hand and still needs the sandbox run):
 *  - v3 webhooks send the secret hash you set, as is, in the "verif-hash" header (v4 uses a different HMAC "flutterwave-signature"; not used here);
 *  - a failed payment is also delivered as "charge.completed", so only the verify call decides success (this adapter already does that);
 *  - Zambia mobile-money payouts put the operator in account_bank (MTN, AIRTEL or ZAMTEL), the phone number with country code in
 *    account_number, and need merchant KYC, an approved account, whitelisted server IPs and enough ZMW balance.
 * Still NOT confirmed anywhere we could read: the POST v3/payments body and its data.link response. Run
 * scripts/flutterwave-sandbox-check.mjs with a sandbox key to settle it before relying on checkout.
 *
 * A webhook is only ever a prompt: the payment's state always comes from the verify call, never from the webhook body.
 */
const BASE = "https://api.flutterwave.com/";
const METHOD_OPTIONS: Record<string, string> = { card: "card", mobile_money: "mobilemoneyzambia" };

// Zero-decimal currencies are rare in this market; every currency GSN prices in has two decimals.
const toMajor = (minor: number) => (minor / 100).toFixed(2);
const toMinor = (major: number) => Math.round(Number(major) * 100);

async function call(secret: string, path: string, init?: { method?: string; body?: unknown }) {
  const res = await fetch(BASE + path, {
    method: init?.method ?? "GET",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(20_000),
  });
  const json = await res.json().catch(() => ({})) as { status?: string; message?: string; data?: Record<string, unknown> };
  return { http: res.status, ...json };
}

export const flutterwave: AdapterDef = {
  id: "flutterwave",
  name: "Flutterwave",
  docs: "https://github.com/Flutterwave/Node-v3",
  credentials: [
    { key: "secretKey", label: "Secret key", hint: "From Settings → API keys. Test keys for sandbox, live keys for live." },
    { key: "webhookHash", label: "Webhook secret hash", hint: "The secret hash you set under Settings → Webhooks." },
  ],
  supports: { currencies: ["ZMW", "USD", "NGN", "GHS", "KES", "UGX", "TZS", "ZAR", "EUR", "GBP"], countries: ["ZM", "NG", "GH", "KE", "UG", "TZ", "ZA"], methods: ["card", "mobile_money"] },
  unconfirmed: [
    "Hosted checkout: POST v3/payments returning data.link (Flutterwave Standard).",
    "Webhook authentication: the verif-hash header matching the dashboard's secret hash.",
    "Payouts: POST v3/transfers and GET v3/transfers/{id}, read from the Node SDK (services/transfers, documentation/transfers.md). The bank or mobile-money network code (account_bank) for Zambia is not in the SDK docs: the account must carry the code Flutterwave gives. Payouts through Flutterwave always need an admin until a sandbox payout has gone through.",
  ],

  build(creds, mode, allowed): PaymentProvider {
    const secret = creds.secretKey;
    return {
      id: "flutterwave", name: "Flutterwave", testMode: mode === "sandbox", methods: allowed.methods, countries: allowed.countries, currencies: allowed.currencies,

      async startCheckout(p) {
        const ref = p.reference ?? p.paymentId;
        const options = (p.methods?.length ? p.methods : allowed.methods).map((m) => METHOD_OPTIONS[m]).filter(Boolean).join(",");
        const r = await call(secret, "v3/payments", { method: "POST", body: {
          tx_ref: ref, amount: toMajor(p.amountMinor), currency: p.currency, redirect_url: p.returnUrl,
          customer: { email: p.email }, payment_options: options, customizations: { title: "GSN", description: p.description.slice(0, 100) },
        } });
        const link = typeof r.data?.link === "string" ? r.data.link : null;
        if (r.http >= 300 || !link) throw new Error(`Flutterwave did not start the payment (${r.http}): ${r.message ?? "no link"}`);
        return { redirectUrl: link, providerRef: ref }; // we track by our own tx_ref and verify by reference
      },

      async parseWebhook(headers, body) {
        const want = creds.webhookHash ?? "";
        const got = headers.get("verif-hash") ?? "";
        if (!want || got.length !== want.length || !timingSafeEqual(Buffer.from(got), Buffer.from(want))) return null;
        try {
          const e = JSON.parse(body) as { event?: string; data?: { id?: number | string; tx_ref?: string; status?: string } };
          const ref = e.data?.tx_ref;
          if (typeof ref !== "string") return null;
          return { eventId: `${e.event ?? "event"}:${e.data?.id ?? ref}:${e.data?.status ?? ""}`, providerRef: ref };
        } catch { return null; }
      },

      async verify(ref) {
        const r = await call(secret, `v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(ref)}`);
        const d = r.data;
        if (r.http === 404 || (r.status === "error" && !d)) return { status: "pending", amountMinor: 0, currency: "" }; // not paid yet (or abandoned): keep asking
        if (r.http >= 500 || !d) throw new Error(`Flutterwave verify failed (${r.http})`);
        const st = String(d.status ?? "");
        const fee = typeof d.app_fee === "number" ? toMinor(d.app_fee) : undefined;
        const base = { amountMinor: toMinor(Number(d.amount ?? 0)), currency: String(d.currency ?? ""), providerFeeMinor: fee, method: typeof d.payment_type === "string" ? d.payment_type : undefined };
        if (st === "successful") return { status: "succeeded", ...base };
        if (st === "failed" || st === "cancelled") return { status: "failed", ...base, failureReason: "The payment was declined or cancelled." };
        return { status: "pending", ...base };
      },

      payoutsConfirmed: false,
      async payout(p) {
        if (!p.bankCode) throw new Error("Flutterwave needs the bank or mobile-money network code (account_bank) for this account.");
        const r = await call(secret, "v3/transfers", { method: "POST", body: {
          account_bank: p.bankCode, account_number: p.accountNumber.replace(/\D/g, "") || p.accountNumber, amount: Number(toMajor(p.amountMinor)),
          currency: p.currency, debit_currency: p.currency, narration: p.narration.slice(0, 100), reference: p.reference, beneficiary_name: p.accountName,
        } });
        const id = r.data?.id;
        if (r.http >= 300 || r.status !== "success" || (typeof id !== "number" && typeof id !== "string")) throw new Error(`Flutterwave did not accept the payout (${r.http}): ${r.message ?? "no transfer id"}`);
        return { providerRef: String(id) };
      },
      async payoutStatus(id) {
        const r = await call(secret, `v3/transfers/${encodeURIComponent(id)}`);
        const d = r.data;
        if (r.http >= 500 || !d) throw new Error(`Flutterwave transfer check failed (${r.http})`);
        const st = String(d.status ?? "").toUpperCase();
        const fee = typeof d.fee === "number" ? toMinor(d.fee) : undefined;
        if (st === "SUCCESSFUL") return { status: "succeeded", feeMinor: fee };
        if (st === "FAILED") return { status: "failed", failureReason: String(d.complete_message ?? "The provider could not complete the transfer.") };
        return { status: "pending" };
      },

      async refund(ref, amountMinor) {
        const v = await call(secret, `v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(ref)}`);
        const id = v.data?.id;
        if (typeof id !== "number") throw new Error("Flutterwave could not find this payment to refund.");
        const r = await call(secret, `v3/transactions/${id}/refund`, { method: "POST", body: { amount: toMajor(amountMinor) } });
        if (r.http >= 300 || r.status !== "success") throw new Error(r.message ?? `refund refused (${r.http})`);
      },
    };
  },

  async check(creds, mode) {
    if (!creds.secretKey) return { ok: false, message: "Enter the secret key." };
    if (!creds.webhookHash) return { ok: false, message: "Enter the webhook secret hash." };
    // Test keys are reported to start FLWSECK_TEST- (seen in Flutterwave's PHP SDK sample); a mismatch is a warning only.
    const looksTest = /_TEST-/.test(creds.secretKey);
    const warn = mode === "sandbox" && !looksTest ? " Warning: this does not look like a test key." : mode === "live" && looksTest ? " Warning: this looks like a test key." : "";
    try {
      // A reference that cannot exist: a valid key gets "not found", a bad key gets 401. No money moves.
      const r = await call(creds.secretKey, `v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(`GSN-CONNECTION-CHECK-${Date.now()}`)}`);
      if (r.http === 401 || r.http === 403) return { ok: false, message: `Flutterwave refused the key (${r.http}).` };
      if (r.http >= 500) return { ok: false, message: `Flutterwave is not answering properly (${r.http}). Try again later.` };
      return { ok: true, message: `Flutterwave accepted the key (${r.http}: ${r.message ?? "ok"}).${warn}` };
    } catch (e) {
      return { ok: false, message: `Could not reach Flutterwave: ${(e as Error).message}` };
    }
  },
};
