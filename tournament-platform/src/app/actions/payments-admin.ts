"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema as S } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { adapterById } from "@/lib/billing/providers";
import { audit, reconcile } from "@/lib/billing/server";
import { canEncrypt, hint, open, seal } from "@/lib/payments/secrets";
import { FEE_KINDS, type FeeKind } from "@/lib/sponsor";
import type { FormState } from "./auth";

const done = () => { revalidatePath("/admin", "layout"); return { values: { saved: String(Date.now()) } } as FormState; };

/** Save a provider's settings. New credentials replace the old ones; any change switches the provider off until checked again. */
export async function saveProvider(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Only platform admins can change payment providers." };
  const a = adapterById(id);
  if (!a) return { error: "Unknown provider." };
  const mode = fd.get("mode") === "live" ? "live" : "sandbox";
  const pick = (name: string, allowed: string[]) => fd.getAll(name).map(String).filter((v) => allowed.includes(v));
  const currencies = pick("currencies", a.supports.currencies), countries = pick("countries", a.supports.countries), methods = pick("methods", a.supports.methods);
  const typed = Object.fromEntries(a.credentials.map((c) => [c.key, String(fd.get(`cred_${c.key}`) ?? "").trim()]));
  const anyTyped = Object.values(typed).some(Boolean);
  const db = await getDb();
  const [row] = await db.select().from(S.paymentProviders).where(eq(S.paymentProviders.id, id));
  let credentialsEnc = row?.credentialsEnc ?? null, credentialsHint = row?.credentialsHint ?? null;
  if (anyTyped) {
    if (!canEncrypt()) return { error: "Set PAYMENTS_ENCRYPTION_KEY (at least 32 random characters) on the server before storing credentials." };
    const missing = a.credentials.find((c) => !typed[c.key]);
    if (missing) return { error: `Enter ${missing.label.toLowerCase()} as well. Credentials are replaced together.` };
    if (Object.values(typed).some((v) => v.length > 300)) return { error: "A credential is too long." };
    credentialsEnc = seal(typed); credentialsHint = hint(typed);
  }
  const changed = anyTyped || !row || row.mode !== mode;
  const values = { mode, currencies, countries, methods, credentialsEnc, credentialsHint, updatedBy: admin.id, updatedAt: new Date(),
    ...(changed ? { enabled: false, checkStatus: "unverified", checkMessage: null, checkedAt: null } : {}) };
  if (row) await db.update(S.paymentProviders).set(values).where(eq(S.paymentProviders.id, id));
  else await db.insert(S.paymentProviders).values({ id, ...values });
  await audit(admin.id, "provider.save", `provider:${id}`, { mode, currencies, countries, methods, newCredentials: anyTyped, switchedOff: changed && row?.enabled });
  return done();
}

/** Ask the provider's own API whether the stored credentials work. Never moves money. */
export async function checkProvider(id: string): Promise<FormState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Only platform admins can do this." };
  const a = adapterById(id);
  const db = await getDb();
  const [row] = await db.select().from(S.paymentProviders).where(eq(S.paymentProviders.id, id));
  const creds = row ? open(row.credentialsEnc) : null;
  if (!a || !row || !creds) return { error: "Save the provider's credentials first (and make sure PAYMENTS_ENCRYPTION_KEY is set)." };
  const r = await a.check(creds, row.mode as "sandbox" | "live");
  await db.update(S.paymentProviders).set({ checkStatus: r.ok ? "verified" : "failed", checkMessage: r.message.slice(0, 500), checkedAt: new Date(), ...(r.ok ? {} : { enabled: false }) }).where(eq(S.paymentProviders.id, id));
  await audit(admin.id, "provider.check", `provider:${id}`, { ok: r.ok, mode: row.mode });
  revalidatePath("/admin", "layout");
  return r.ok ? undefined : { error: r.message };
}

/**
 * Switch a provider on or off. On needs a passed connection check and at least one currency, country and method.
 * Live needs a payment that went through end to end with this provider in sandbox first, which also proves the
 * parts of an adapter marked unconfirmed (hosted checkout and webhooks).
 */
export async function setProviderEnabled(id: string, on: boolean): Promise<FormState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Only platform admins can do this." };
  const db = await getDb();
  const [row] = await db.select().from(S.paymentProviders).where(eq(S.paymentProviders.id, id));
  if (!row) return { error: "Set the provider up first." };
  if (on) {
    if (row.checkStatus !== "verified") return { error: "Run the connection check and get a pass first." };
    if (!row.currencies.length || !row.countries.length || !row.methods.length) return { error: "Choose at least one currency, country and payment method." };
    if (row.mode === "live") {
      const [proof] = await db.select({ id: S.billingPayments.id }).from(S.billingPayments)
        .where(and(eq(S.billingPayments.provider, id), eq(S.billingPayments.providerMode, "sandbox"), eq(S.billingPayments.status, "succeeded"))).limit(1);
      if (!proof) return { error: "Before going live, complete at least one sandbox payment with this provider end to end (checkout, webhook and confirmation)." };
    }
  }
  await db.update(S.paymentProviders).set({ enabled: on, updatedBy: admin.id, updatedAt: new Date() }).where(eq(S.paymentProviders.id, id));
  await audit(admin.id, on ? "provider.enable" : "provider.disable", `provider:${id}`, { mode: row.mode });
  revalidatePath("/admin", "layout");
}

/** Ask the provider again about one unconfirmed payment. */
export async function checkPaymentNow(paymentId: string): Promise<FormState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Only platform admins can do this." };
  const [p] = await (await getDb()).select().from(S.billingPayments).where(eq(S.billingPayments.id, paymentId));
  if (!p?.providerRef) return { error: "This payment has no provider reference to check." };
  const r = await reconcile(p.provider, p.providerRef, admin.id);
  revalidatePath("/admin", "layout");
  return { values: { saved: r } };
}

/** Record that the provider has settled a payment's beneficiary share to GSN's account (from the provider's settlement report). */
export async function markSettled(paymentId: string): Promise<FormState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Only platform admins can do this." };
  const done = await (await getDb()).update(S.billingPayments).set({ payoutStatus: "settled" })
    .where(and(eq(S.billingPayments.id, paymentId), eq(S.billingPayments.payoutStatus, "held_by_provider"), eq(S.billingPayments.status, "succeeded"))).returning({ id: S.billingPayments.id });
  if (!done.length) return { error: "This payment is not waiting for settlement." };
  await audit(admin.id, "payment.settled", `payment:${paymentId}`);
  revalidatePath("/admin", "layout");
}

/** A new commission rate for a kind of transaction. Rates are never edited in place: the newest row wins from now on. */
export async function setFeeRate(kind: string, _p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Only platform admins can do this." };
  if (!(kind in FEE_KINDS)) return { error: "Unknown kind." };
  const pct = String(fd.get("percent") ?? "").trim();
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(pct)) return { error: "Enter a percentage such as 10 or 7.5." };
  const [whole, frac = ""] = pct.split(".");
  const bp = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (bp > 3000) return { error: "30% is the most allowed." };
  await (await getDb()).insert(S.feeRules).values({ kind: kind as FeeKind, basisPoints: bp, createdBy: admin.id });
  await audit(admin.id, "fee.set", `fee:${kind}`, { basisPoints: bp });
  return done();
}
