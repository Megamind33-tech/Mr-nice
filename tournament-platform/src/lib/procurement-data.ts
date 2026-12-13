import "server-only";
import { and, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { offerMoney } from "@/lib/sponsorship-money";
import { ratingSummary } from "@/lib/procurement";

/** The order and which side the signed-in user is on: the club (owner or admin) or the supplier. */
export async function poFor(poId: string) {
  if (!/^[0-9a-f-]{36}$/.test(poId)) return null;
  const user = await getUser(); if (!user) return null;
  const db = await getDb();
  const [r] = await db.select({ po: S.purchaseOrders, clubName: S.clubs.name, clubSlug: S.clubs.slug, supplierEmail: S.users.email })
    .from(S.purchaseOrders).innerJoin(S.clubs, eq(S.clubs.id, S.purchaseOrders.clubId)).innerJoin(S.users, eq(S.users.id, S.purchaseOrders.supplierId))
    .where(eq(S.purchaseOrders.id, poId));
  if (!r) return null;
  if (r.po.supplierId === user.id) return { ...r, user, side: "supplier" as const };
  const c = await clubForUser(user.id);
  if (c?.club.id === r.po.clubId) return { ...r, user, side: "club" as const };
  return null;
}

export async function poPayments(poId: string) {
  return (await getDb()).select({
    id: S.billingPayments.id, status: S.billingPayments.status, amountMinor: S.billingPayments.amountMinor, createdAt: S.billingPayments.createdAt, reference: S.billingPayments.reference,
    refundedMinor: sql<number>`coalesce((select sum(r.amount_minor) from billing_refunds r where r.payment_id = ${S.billingPayments.id} and r.status = 'completed'), 0)::int`,
  }).from(S.billingPayments).where(and(eq(S.billingPayments.sourceType, "purchase_order"), eq(S.billingPayments.sourceId, poId))).orderBy(desc(S.billingPayments.createdAt));
}

export async function poMoneyOf(po: { id: string; totalMinor: number }) {
  const pays = await poPayments(po.id);
  return { ...offerMoney(po.totalMinor, pays), pays };
}

export const poLinesOf = async (poId: string) => (await getDb()).select().from(S.poLines).where(eq(S.poLines.poId, poId));
export const poEventsOf = async (poId: string) => (await getDb()).select({ e: S.poEvents, email: S.users.email }).from(S.poEvents).leftJoin(S.users, eq(S.users.id, S.poEvents.actorId)).where(eq(S.poEvents.poId, poId)).orderBy(S.poEvents.createdAt);

export async function posForClub(clubId: string) {
  return (await getDb()).select({ po: S.purchaseOrders, supplierEmail: S.users.email }).from(S.purchaseOrders).innerJoin(S.users, eq(S.users.id, S.purchaseOrders.supplierId))
    .where(eq(S.purchaseOrders.clubId, clubId)).orderBy(desc(S.purchaseOrders.createdAt));
}
export async function posForSupplier(userId: string) {
  return (await getDb()).select({ po: S.purchaseOrders, clubName: S.clubs.name }).from(S.purchaseOrders).innerJoin(S.clubs, eq(S.clubs.id, S.purchaseOrders.clubId))
    .where(eq(S.purchaseOrders.supplierId, userId)).orderBy(desc(S.purchaseOrders.createdAt));
}

/** Rating per supplier from confirmed orders only, for listing pages and supplier suggestions. */
export async function supplierRatings(supplierIds: string[]) {
  const out = new Map<string, { avg: number; count: number }>();
  if (!supplierIds.length) return out;
  const rows = await (await getDb()).select({ s: S.purchaseOrders.supplierId, r: S.purchaseOrders.rating }).from(S.purchaseOrders)
    .where(and(inArray(S.purchaseOrders.supplierId, [...new Set(supplierIds)]), eq(S.purchaseOrders.status, "received"), isNotNull(S.purchaseOrders.rating)));
  const by = new Map<string, number[]>();
  for (const x of rows) by.set(x.s, [...(by.get(x.s) ?? []), x.r!]);
  for (const [k, v] of by) out.set(k, ratingSummary(v)!);
  return out;
}

export async function poByQuote(quoteIds: string[]) {
  if (!quoteIds.length) return new Map<string, string>();
  const rows = await (await getDb()).select({ id: S.purchaseOrders.id, q: S.purchaseOrders.quoteRequestId }).from(S.purchaseOrders).where(inArray(S.purchaseOrders.quoteRequestId, quoteIds));
  return new Map(rows.map((r) => [r.q, r.id]));
}
