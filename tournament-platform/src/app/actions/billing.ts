"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { tooMany } from "@/lib/rate";
import { isAdminEmail } from "@/lib/admin";
import { setCanceled, requestRefund as requestRefundFor, startCheckout } from "@/lib/billing/server";
import { sign } from "@/lib/billing/providers/test";
import type { FormState } from "./auth";

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

const checkoutSchema = z.object({
  plan: z.string().min(1).max(60), price: z.string().uuid("Choose how often you want to pay."),
  provider: z.string().max(40).default(""), voucher: z.string().trim().max(40).default(""), country: z.string().regex(/^([A-Z]{2})?$/).default(""), adult: z.string().optional(),
});

export async function checkout(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) redirect("/login?next=/pricing");
  if (await tooMany(`checkout:${user.id}`, 20, 36e5)) return { error: "Too many attempts. Please wait a few minutes." };
  const values = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));
  const d = checkoutSchema.safeParse(values);
  if (!d.success) return { error: d.error.issues[0].message, values };
  const r = await startCheckout({ userId: user.id, email: user.email, planCode: d.data.plan, priceId: d.data.price, country: d.data.country || null, voucher: d.data.voucher, providerId: d.data.provider, baseUrl: await origin(), includeSandbox: isAdminEmail(user.email), adult: d.data.adult === "on" });
  if ("error" in r) return { error: r.error, values };
  redirect(r.redirect);
}

export async function cancelSubscription(id: string, cancel: boolean) {
  const user = await getUser();
  if (!user) redirect("/login?next=/billing");
  await setCanceled(user.id, id, cancel);
  revalidatePath("/billing");
}

export async function requestRefund(paymentId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) redirect("/login?next=/billing");
  const reason = String(fd.get("reason") ?? "").trim();
  if (reason.length < 5) return { error: "Tell us briefly why you want a refund.", values: { reason } };
  const err = await requestRefundFor(user.id, paymentId, reason.slice(0, 500));
  if (err) return { error: err };
  revalidatePath("/billing");
  return { values: { saved: String(Date.now()) } };
}

/**
 * The test provider's "approve" or "decline" button. It plays the provider: records the outcome on the
 * provider's side, then sends a signed webhook to our own endpoint over HTTP, exactly as a real provider would.
 */
export async function testProviderDecide(ref: string, outcome: "succeeded" | "failed", method: string) {
  if (process.env.NODE_ENV === "production" && process.env.PAYMENTS_TEST_MODE !== "1") return;
  const db = await getDb();
  const [t] = await db.update(S.billingTestTransactions).set({ status: outcome, method }).where(eq(S.billingTestTransactions.ref, ref)).returning();
  if (!t) return;
  const body = JSON.stringify({ id: `evt_${ref}_${outcome}`, ref, status: outcome });
  const base = await origin();
  await fetch(`${base}/api/payments/test/webhook`, { method: "POST", headers: { "content-type": "application/json", "x-test-signature": sign(body) }, body }).catch(() => null);
  redirect(`/billing/return/${t.paymentId}`);
}
