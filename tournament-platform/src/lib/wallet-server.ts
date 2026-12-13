import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";

export async function walletRate(currency: string) {
  const [r] = await (await getDb()).select().from(S.walletRates).where(eq(S.walletRates.currency, currency));
  return r?.minorPerGrand ?? null;
}
export async function walletRates() {
  return (await getDb()).select().from(S.walletRates).orderBy(S.walletRates.currency);
}

/** What a user holds, per currency, in minor units. */
export async function walletBalances(userId: string) {
  const rows = await (await getDb()).select({ currency: S.walletLots.currency, minor: sql<number>`coalesce(sum(${S.walletLots.remainingMinor}),0)::bigint` })
    .from(S.walletLots).where(eq(S.walletLots.userId, userId)).groupBy(S.walletLots.currency);
  return rows.map((r) => ({ currency: r.currency, minor: Number(r.minor) })).filter((r) => r.minor > 0);
}
export async function walletBalance(userId: string, currency: string) {
  return (await walletBalances(userId)).find((b) => b.currency === currency)?.minor ?? 0;
}

/** The statement: every movement, newest first, one line per payment. */
export async function walletStatement(userId: string) {
  return (await getDb()).select({ paymentId: S.walletEntries.paymentId, kind: S.walletEntries.kind, currency: S.walletEntries.currency, memo: sql<string>`min(${S.walletEntries.memo})`,
    minor: sql<number>`sum(${S.walletEntries.amountMinor})::bigint`, at: sql<Date>`max(${S.walletEntries.createdAt})` })
    .from(S.walletEntries).where(eq(S.walletEntries.userId, userId))
    .groupBy(S.walletEntries.paymentId, S.walletEntries.kind, S.walletEntries.currency).orderBy(desc(sql`max(${S.walletEntries.createdAt})`)).limit(100);
}

export async function walletLimit(userId: string) {
  const [s] = await (await getDb()).select().from(S.walletSettings).where(eq(S.walletSettings.userId, userId));
  return s ?? null;
}

/** Wallet totals for GSN's books: what GSN owes fans in Grands, per currency, by its records and by its ledger. */
export async function walletLiability() {
  const db = await getDb();
  const lots = await db.select({ currency: S.walletLots.currency, minor: sql<number>`coalesce(sum(${S.walletLots.remainingMinor}),0)::bigint`, holders: sql<number>`count(distinct ${S.walletLots.userId})::int` })
    .from(S.walletLots).groupBy(S.walletLots.currency);
  const ledger = await db.select({ currency: S.billingLedger.currency, minor: sql<number>`coalesce(-sum(${S.billingLedger.amountMinor}),0)::bigint` })
    .from(S.billingLedger).where(and(eq(S.billingLedger.account, "wallet_liability"))).groupBy(S.billingLedger.currency);
  return lots.map((l) => ({ currency: l.currency, records: Number(l.minor), ledger: Number(ledger.find((x) => x.currency === l.currency)?.minor ?? 0), holders: l.holders }));
}
