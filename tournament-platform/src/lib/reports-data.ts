import "server-only";
import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { CONFIRMED, summarize, type MoneyRow } from "./reports";

const P = S.billingPayments;

/** Confirmed payments in a period (by confirmation time), with what was refunded of each. */
export async function confirmedPayments(where: { start: Date; endExclusive: Date; beneficiary?: { type: string; id: string }; owner?: { type: string; id: string } }) {
  const db = await getDb();
  const conds = [inArray(P.status, [...CONFIRMED]), gte(P.confirmedAt, where.start), lt(P.confirmedAt, where.endExclusive)];
  if (where.beneficiary) conds.push(eq(P.beneficiaryType, where.beneficiary.type), eq(P.beneficiaryId, where.beneficiary.id));
  if (where.owner) conds.push(eq(P.ownerType, where.owner.type), eq(P.ownerId, where.owner.id));
  const refunded = db.select({ paymentId: S.billingRefunds.paymentId, n: sql<number>`coalesce(sum(${S.billingRefunds.amountMinor}),0)::int`.as("n") })
    .from(S.billingRefunds).where(eq(S.billingRefunds.status, "completed")).groupBy(S.billingRefunds.paymentId).as("r");
  const rows = await db.select({ p: P, refundedMinor: sql<number>`coalesce(${refunded.n},0)::int` }).from(P).leftJoin(refunded, eq(refunded.paymentId, P.id)).where(and(...conds)).orderBy(desc(P.confirmedAt));
  return rows.map(({ p, refundedMinor }) => ({ p, row: { purpose: p.purpose, currency: p.currency, amountMinor: p.amountMinor, providerFeeMinor: p.providerFeeMinor, commissionMinor: p.commissionMinor, beneficiaryType: p.beneficiaryType, beneficiaryMinor: p.beneficiaryMinor, refundedMinor: Number(refundedMinor) } satisfies MoneyRow }));
}

export async function moneySummary(where: Parameters<typeof confirmedPayments>[0]) {
  return summarize((await confirmedPayments(where)).map((x) => x.row));
}

/** Money for a party that providers still hold or have settled, per currency. Never called withdrawable. */
export async function payoutState(type: string, id: string) {
  const db = await getDb();
  return db.select({ currency: P.currency, status: P.payoutStatus, n: sql<number>`coalesce(sum(${P.beneficiaryMinor}),0)::int` }).from(P)
    .where(and(eq(P.beneficiaryType, type), eq(P.beneficiaryId, id), eq(P.status, "succeeded"))).groupBy(P.currency, P.payoutStatus);
}

/** Everything waiting on an admin decision about a dispute or a refund. */
export async function disputeQueue() {
  const db = await getDb();
  const pos = await db.select({ po: S.purchaseOrders, club: S.clubs.name, supplier: S.users.email }).from(S.purchaseOrders)
    .innerJoin(S.clubs, eq(S.clubs.id, S.purchaseOrders.clubId)).innerJoin(S.users, eq(S.users.id, S.purchaseOrders.supplierId))
    .where(eq(S.purchaseOrders.status, "disputed")).orderBy(S.purchaseOrders.createdAt);
  const ids = pos.map((x) => x.po.id);
  const [notes, paid] = ids.length ? await Promise.all([
    db.select().from(S.poEvents).where(and(inArray(S.poEvents.poId, ids), eq(S.poEvents.kind, "disputed"))).orderBy(desc(S.poEvents.createdAt)),
    db.select({ id: P.sourceId, n: sql<number>`coalesce(sum(${P.amountMinor}),0)::int` }).from(P).where(and(eq(P.sourceType, "purchase_order"), inArray(P.sourceId, ids), eq(P.status, "succeeded"))).groupBy(P.sourceId),
  ]) : [[], []];
  const refunds = await db.select({ r: S.billingRefunds, p: P }).from(S.billingRefunds).innerJoin(P, eq(P.id, S.billingRefunds.paymentId))
    .where(inArray(S.billingRefunds.status, ["requested", "approved"])).orderBy(S.billingRefunds.createdAt);
  const stuck = await db.select({ o: S.marketOrders }).from(S.marketOrders)
    .where(and(eq(S.marketOrders.status, "shipped"), lt(S.marketOrders.shippedAt, new Date(Date.now() - 14 * 864e5)))).orderBy(S.marketOrders.shippedAt);
  return {
    pos: pos.map((x) => ({ ...x, note: notes.find((n) => n.poId === x.po.id)?.note ?? null, paidMinor: Number(paid.find((p) => p.id === x.po.id)?.n ?? 0) })),
    refunds, stuck: stuck.map((x) => x.o),
  };
}

export async function brandSpendAndReach(brandId: string, start: Date, endExclusive: Date) {
  const db = await getDb();
  const lines = await moneySummary({ start, endExclusive, owner: { type: "brand", id: brandId } });
  const placements = await db.select({ p: S.adPlacements }).from(S.adPlacements).innerJoin(S.adCampaigns, eq(S.adCampaigns.id, S.adPlacements.campaignId)).where(eq(S.adCampaigns.brandId, brandId));
  return { lines, placements: placements.map((x) => x.p) };
}
