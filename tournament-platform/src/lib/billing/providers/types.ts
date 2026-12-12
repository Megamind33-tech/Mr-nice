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
  startCheckout(p: { paymentId: string; amountMinor: number; currency: string; description: string; email: string; returnUrl: string }): Promise<{ redirectUrl: string; providerRef: string }>;
  /** Check the webhook's signature and read which payment it is about. Null when the signature is wrong. */
  parseWebhook(headers: Headers, body: string): Promise<{ eventId: string; providerRef: string } | null>;
  /** Ask the provider for the true state of a payment. */
  verify(providerRef: string): Promise<{ status: ProviderStatus; amountMinor: number; currency: string; failureReason?: string }>;
  /** Return money to the customer. Throws when the provider refuses. */
  refund(providerRef: string, amountMinor: number): Promise<void>;
};
