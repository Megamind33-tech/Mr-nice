import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { AdapterDef, PaymentProvider } from "./types";

/**
 * Lenco adapter: ready for the API key, not yet able to take payments.
 *
 * Confirmed from Lenco's public API docs (lenco-api.readme.io, "Get started" and "Webhooks"), read 2026-12-12:
 *  - auth: "Authorization: Bearer API_TOKEN"; tokens are issued by Lenco support;
 *  - webhooks: header X-Lenco-Signature = HMAC-SHA512 of the event payload, keyed with webhook_hash_key, which is the
 *    SHA-256 hex of the API token; events look like { event: "transaction.successful", data: { ... } }.
 *
 *  - live base URL https://api.lenco.co/access/v1 and GET /transaction-by-reference/:clientReference, which answers
 *    401 for a refused token and 400 "Transaction was not found" for an unknown reference (used by the connection check).
 *
 * The full API reference (lenco-api.readme.io/llms.txt, read again 2026-12-12 from the link the user sent) covers
 * accounts, transfers, virtual accounts, bill payments and POS. It does NOT document starting a card or mobile-money
 * collection, a hosted checkout, refunds, a sandbox URL, or the currency of a transaction. So startCheckout, verify
 * and refund still refuse and the provider cannot be switched on: verify needs a payment GSN started and a currency to
 * compare, and neither exists yet. When Lenco shares its collection API, those three functions are the code to fill in.
 *
 * Payouts (read 2026-12-13): POST /transfer and GET /transfer/by-reference/:reference exist, but the docs describe a
 * 10-digit NUBAN account, a bank code like "000014" and "Amount of NGN": Nigerian bank transfers. Nothing covers
 * Zambian mobile money or Zambian banks, so this adapter has no payout() and Lenco cannot pay anyone out yet.
 */
const NOT_YET = "Lenco's public API has no card or mobile-money collection endpoint yet, so GSN cannot start a Lenco payment. The token is stored and will be used once Lenco provides one.";
const BASE = "https://api.lenco.co/access/v1/";

export const lenco: AdapterDef = {
  id: "lenco",
  name: "Lenco",
  docs: "https://lenco-api.readme.io",
  credentials: [{ key: "apiToken", label: "API token", hint: "Issued by Lenco support. The webhook key is derived from it." }],
  supports: { currencies: ["ZMW"], countries: ["ZM"], methods: ["mobile_money", "card"] },
  unconfirmed: [
    "Collection (card or mobile money) and hosted checkout: not in Lenco's API reference; ask Lenco support for it.",
    "Refunds: not in Lenco's API reference. A sandbox base URL (sandbox.lenco.co/access/v1) appears on the transfer pages.",
    "Payouts: Lenco's transfer API documents Nigerian bank accounts only; no Zambian mobile money or bank payouts.",
  ],

  build(creds, mode, allowed): PaymentProvider {
    const webhookKey = createHash("sha256").update(creds.apiToken ?? "").digest("hex");
    return {
      id: "lenco", name: "Lenco", testMode: mode === "sandbox", methods: allowed.methods, countries: allowed.countries, currencies: allowed.currencies,
      async startCheckout() { throw new Error(NOT_YET); },
      async parseWebhook(headers, body) {
        const got = headers.get("x-lenco-signature") ?? "";
        const want = createHmac("sha512", webhookKey).update(body).digest("hex");
        if (!creds.apiToken || got.length !== want.length || !timingSafeEqual(Buffer.from(got), Buffer.from(want))) return null;
        try {
          const e = JSON.parse(body) as { event?: string; data?: { id?: string; clientReference?: string; status?: string } };
          const ref = e.data?.clientReference;
          return typeof ref === "string" ? { eventId: `${e.event ?? "event"}:${e.data?.id ?? ref}:${e.data?.status ?? ""}`, providerRef: ref } : null;
        } catch { return null; }
      },
      async verify() { throw new Error(NOT_YET); }, // reconcile() treats a thrown verify as "ask again later", never as paid
      async refund() { throw new Error(NOT_YET); },
    };
  },

  async check(creds) {
    if (!creds.apiToken) return { ok: false, message: "Enter the API token." };
    try { // an unknown reference: 401 means the token is refused, 400 "not found" means Lenco accepted it
      const r = await fetch(`${BASE}transaction-by-reference/GSN-CONNECTION-CHECK`, { headers: { Authorization: `Bearer ${creds.apiToken}` }, signal: AbortSignal.timeout(10_000) });
      if (r.status === 401 || r.status === 403) return { ok: false, message: "Lenco refused this token." };
      if (r.status === 400 || r.status === 404 || r.ok) return { ok: false, message: `Lenco accepted the token. ${NOT_YET}` };
      return { ok: false, message: `Lenco answered ${r.status}. Try again later.` };
    } catch { return { ok: false, message: "Could not reach Lenco. Try again later." }; }
  },
};
