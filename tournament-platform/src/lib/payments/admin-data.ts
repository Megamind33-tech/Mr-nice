import "server-only";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { ADAPTERS } from "@/lib/billing/providers";
import { canEncrypt } from "./secrets";

/** Each adapter with its stored settings (never the credentials themselves). */
export async function providerSettings() {
  const rows = await (await getDb()).select().from(S.paymentProviders);
  return ADAPTERS.map((a) => {
    const r = rows.find((x) => x.id === a.id);
    return { adapter: { id: a.id, name: a.name, docs: a.docs, credentials: a.credentials, supports: a.supports, unconfirmed: a.unconfirmed },
      row: r ? { enabled: r.enabled, mode: r.mode, currencies: r.currencies, countries: r.countries, methods: r.methods, hasCredentials: Boolean(r.credentialsEnc), credentialsHint: r.credentialsHint, checkStatus: r.checkStatus, checkMessage: r.checkMessage, checkedAt: r.checkedAt } : null };
  });
}
export const encryptionReady = canEncrypt;

/** Per provider, mode and currency: what was confirmed, what it splits into, what was refunded, and what is still open. */
export async function reconciliation() {
  const res = await (await getDb()).execute(sql`select p.provider, coalesce(p.provider_mode, '-') as mode, p.currency,
      count(*) filter (where p.status in ('succeeded','refunded','partially_refunded'))::int as paid,
      coalesce(sum(p.amount_minor) filter (where p.status in ('succeeded','refunded','partially_refunded')), 0)::bigint as gross,
      coalesce(sum(p.provider_fee_minor) filter (where p.status in ('succeeded','refunded','partially_refunded')), 0)::bigint as fees,
      coalesce(sum(p.commission_minor) filter (where p.status in ('succeeded','refunded','partially_refunded')), 0)::bigint as commission,
      coalesce(sum(p.beneficiary_minor) filter (where p.status in ('succeeded','refunded','partially_refunded')), 0)::bigint as beneficiary,
      coalesce((select sum(r.amount_minor) from billing_refunds r join billing_payments q on q.id = r.payment_id where r.status = 'completed' and q.provider = p.provider and q.currency = p.currency and coalesce(q.provider_mode,'-') = coalesce(p.provider_mode,'-')), 0)::bigint as refunds,
      count(*) filter (where p.status = 'initiated')::int as open,
      count(*) filter (where p.status = 'failed')::int as failed,
      count(*) filter (where p.status = 'abandoned')::int as abandoned,
      count(*) filter (where p.payout_status = 'held_by_provider')::int as held,
      (select coalesce(sum(l.amount_minor), 0) from billing_ledger l join billing_payments q on q.id = l.payment_id where q.provider = p.provider and q.currency = p.currency and coalesce(q.provider_mode,'-') = coalesce(p.provider_mode,'-'))::bigint as ledger_balance
    from billing_payments p where p.provider <> 'voucher' group by p.provider, coalesce(p.provider_mode, '-'), p.currency order by 1, 2, 3`);
  const rows = ((res as unknown as { rows?: unknown[] }).rows ?? res) as Record<string, string | number>[];
  return rows.map((r) => ({ provider: String(r.provider), mode: String(r.mode), currency: String(r.currency), paid: Number(r.paid), gross: Number(r.gross), fees: Number(r.fees), commission: Number(r.commission),
    beneficiary: Number(r.beneficiary), refunds: Number(r.refunds), open: Number(r.open), failed: Number(r.failed), abandoned: Number(r.abandoned), held: Number(r.held), ledgerBalance: Number(r.ledger_balance) }));
}

export async function paymentsIn(statuses: string[], limit = 30) {
  return (await getDb()).select({ p: S.billingPayments, email: S.users.email }).from(S.billingPayments).leftJoin(S.users, eq(S.users.id, S.billingPayments.userId))
    .where(inArray(S.billingPayments.status, statuses)).orderBy(desc(S.billingPayments.createdAt)).limit(limit);
}
export async function heldByProvider(limit = 30) {
  return (await getDb()).select().from(S.billingPayments).where(eq(S.billingPayments.payoutStatus, "held_by_provider")).orderBy(desc(S.billingPayments.confirmedAt)).limit(limit);
}
export async function webhookDeliveries(limit = 30) {
  return (await getDb()).select().from(S.billingWebhookEvents).orderBy(desc(S.billingWebhookEvents.receivedAt)).limit(limit);
}
export async function paymentProblems(limit = 20) {
  return (await getDb()).select().from(S.auditLog).where(inArray(S.auditLog.action, ["payment.mismatch", "payment.verify_error", "payment.start_failed"])).orderBy(desc(S.auditLog.createdAt)).limit(limit);
}
export async function currentFees() {
  const rows = await (await getDb()).select().from(S.feeRules).where(sql`${S.feeRules.activeFrom} <= now()`).orderBy(desc(S.feeRules.activeFrom));
  const out = new Map<string, number>();
  for (const r of rows) if (!out.has(r.kind)) out.set(r.kind, r.basisPoints);
  return out;
}
