import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { appUrl } from "@/lib/email";
import type { PaymentProvider } from "./types";

/**
 * The built-in test provider. It behaves like a hosted checkout: the customer is sent to /pay/test/<ref>,
 * chooses to approve or decline, and the "provider" then sends a signed webhook to /api/payments/test/webhook.
 * Its state lives in billing_test_transactions. No money moves, and it is off in production unless
 * PAYMENTS_TEST_MODE=1 is set on purpose.
 */
export const testSecret = () => process.env.PAYMENTS_TEST_SECRET || "dev-test-secret-change-me";
export const sign = (body: string) => createHmac("sha256", testSecret()).update(body).digest("hex");

export const testProvider: PaymentProvider = {
  id: "test", name: "Test payments", testMode: true, methods: ["card", "mobile_money"], countries: "*",
  currencies: ["ZMW", "USD", "EUR", "GBP", "ZAR", "KES", "NGN", "GHS", "TZS", "UGX", "MWK", "BWP"],
  async startCheckout(p) {
    const ref = `test_${randomUUID()}`;
    const db = await getDb();
    await db.insert(S.billingTestTransactions).values({ ref, paymentId: p.paymentId, status: "pending", amountMinor: p.amountMinor, currency: p.currency });
    return { redirectUrl: `${appUrl()}/pay/test/${ref}`, providerRef: ref };
  },
  async parseWebhook(headers, body) {
    const got = headers.get("x-test-signature") ?? "";
    const want = sign(body);
    if (got.length !== want.length || !timingSafeEqual(Buffer.from(got), Buffer.from(want))) return null;
    try {
      const e = JSON.parse(body) as { id?: unknown; ref?: unknown };
      return typeof e.id === "string" && typeof e.ref === "string" ? { eventId: e.id, providerRef: e.ref } : null;
    } catch { return null; }
  },
  async verify(ref) {
    const db = await getDb();
    const [t] = await db.select().from(S.billingTestTransactions).where(eq(S.billingTestTransactions.ref, ref));
    if (!t) return { status: "failed", amountMinor: 0, currency: "", failureReason: "Unknown payment." };
    return { status: t.status === "succeeded" || t.status === "refunded" ? "succeeded" : t.status === "failed" ? "failed" : "pending", amountMinor: t.amountMinor, currency: t.currency, failureReason: t.status === "failed" ? "Declined in test mode." : undefined };
  },
  payoutsConfirmed: true,
  // Test payouts: an account number ending in 000 fails, anything else is paid on the first status check. No money moves.
  async payout(p) { return { providerRef: `testpo_${p.accountNumber.endsWith("000") ? "fail" : "ok"}_${p.reference}` }; },
  async payoutStatus(ref) {
    if (ref.startsWith("testpo_fail_")) return { status: "failed", failureReason: "The test provider declined this account." };
    if (ref.startsWith("testpo_ok_")) return { status: "succeeded", feeMinor: 0 };
    return { status: "failed", failureReason: "Unknown test payout." };
  },
  async refund(ref, amountMinor) {
    const db = await getDb();
    const [t] = await db.select().from(S.billingTestTransactions).where(eq(S.billingTestTransactions.ref, ref));
    if (!t || (t.status !== "succeeded" && t.status !== "refunded")) throw new Error("Only a completed payment can be refunded.");
    if (t.refundedMinor + amountMinor > t.amountMinor) throw new Error("That is more than is left to refund.");
    await db.update(S.billingTestTransactions).set({ refundedMinor: t.refundedMinor + amountMinor, status: "refunded" }).where(eq(S.billingTestTransactions.ref, ref));
  },
};
