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
 * NOT available in any public page that loaded: the collection (checkout or mobile money) API, its base URL, its
 * status endpoint and refunds. The user referred to the product as "Broadway by Lenco"; its documentation was behind
 * pages that refused access (lenco.co, docs.lenco.co). So startCheckout, verify and refund refuse, the connection
 * check fails with a clear message, and the provider cannot be switched on. When Lenco shares the collection API
 * docs, those three functions are the only code to fill in; the key already stored keeps working.
 */
const NOT_YET = "Lenco's collection API is not connected yet: its documentation has not been provided. The API key is stored and will be used once it is.";

export const lenco: AdapterDef = {
  id: "lenco",
  name: "Lenco",
  docs: "https://lenco-api.readme.io",
  credentials: [{ key: "apiToken", label: "API token", hint: "Issued by Lenco support. The webhook key is derived from it." }],
  supports: { currencies: ["ZMW"], countries: ["ZM"], methods: ["mobile_money", "card"] },
  unconfirmed: [
    "Collection (checkout or mobile money) API: endpoint, request and response not documented publicly; waiting for Lenco's docs.",
    "Payment status and refund endpoints for collections: not documented publicly.",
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
    return { ok: false, message: `Token stored. ${NOT_YET}` };
  },
};
