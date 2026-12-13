/**
 * A payment provider adapter. Each real provider (for example Flutterwave or DPO Pay for Zambian mobile money
 * and cards) implements this, and is enabled only where it actually operates.
 *
 * The rule the whole billing module rests on: the browser is never trusted. A payment is applied only after
 * `verify` asks the provider's own servers, whether the trigger was a signed webhook or the customer returning.
 */
export type ProviderStatus = "pending" | "succeeded" | "failed";

export type PaymentProvider = {
  id: string;
  name: string;
  /** True when no real money moves. Shown to the customer on every screen of the payment. */
  testMode: boolean;
  methods: ("card" | "mobile_money")[];
  /** ISO country codes this provider can take payments from, or "*" for anywhere. */
  countries: string[] | "*";
  currencies: string[];
  /** Create the payment at the provider and return where to send the customer. */
  startCheckout(p: { paymentId: string; reference?: string; methods?: string[]; amountMinor: number; currency: string; description: string; email: string; returnUrl: string }): Promise<{ redirectUrl: string; providerRef: string }>;
  /** Check the webhook's signature and read which payment it is about. Null when the signature is wrong. */
  parseWebhook(headers: Headers, body: string): Promise<{ eventId: string; providerRef: string } | null>;
  /** Ask the provider for the true state of a payment. */
  verify(providerRef: string): Promise<{ status: ProviderStatus; amountMinor: number; currency: string; failureReason?: string; providerFeeMinor?: number; method?: string }>;
  /** Return money to the customer. Throws when the provider refuses. */
  refund(providerRef: string, amountMinor: number): Promise<void>;
  /** Send money from this provider balance to a mobile money wallet or bank account. Absent: this provider cannot pay out. */
  payout?(p: PayoutRequest): Promise<{ providerRef: string }>;
  /** Ask the provider for the true state of a payout. A thrown error means "ask again later", never paid. */
  payoutStatus?(providerRef: string): Promise<{ status: ProviderStatus; failureReason?: string; feeMinor?: number }>;
  /** False while the payout calls are written from an SDK or partial docs and no sandbox payout has gone through. */
  payoutsConfirmed?: boolean;
};

export type PayoutRequest = {
  reference: string; amountMinor: number; currency: string; narration: string;
  method: "mobile_money" | "bank"; network: string | null; accountNumber: string; accountName: string; bankCode: string | null; country: string | null;
};

/** sandbox | live for configured providers; test for the built-in test provider. */
export type ProviderMode = "sandbox" | "live" | "test";

/** A credential an administrator types in; stored encrypted. */
export type CredentialField = { key: string; label: string; hint?: string };

/**
 * What an adapter declares about itself. The adapter is code; whether it is on, in which mode and for which
 * currencies, countries and methods is an administrator's setting (payment_providers).
 */
export type AdapterDef = {
  id: string;
  name: string;
  docs: string;
  credentials: CredentialField[];
  supports: { currencies: string[]; countries: string[]; methods: PaymentProvider["methods"] };
  /** Parts of the integration not yet confirmed against the provider's documentation or sandbox. Shown to admins. */
  unconfirmed: string[];
  build(creds: Record<string, string>, mode: "sandbox" | "live", allowed: { currencies: string[]; countries: string[]; methods: PaymentProvider["methods"] }): PaymentProvider;
  /** Ask the provider's API whether these credentials work. Never moves money. */
  check(creds: Record<string, string>, mode: "sandbox" | "live"): Promise<{ ok: boolean; message: string }>;
};
