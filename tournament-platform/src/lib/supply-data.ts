/** Club needs and quote requests: reads for the club studio, the supplier inbox and the listing page. */
import { and, desc, eq, inArray, ne, notInArray, or, sql, type SQL } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { categoriesFor } from "@/lib/supply";

export async function needsOf(clubId: string) {
  const db = await getDb();
  return db.select({
    n: S.clubNeeds,
    asked: sql<number>`(select count(*)::int from quote_requests q where q.need_id = ${S.clubNeeds.id})`,
    priced: sql<number>`(select count(*)::int from quote_requests q where q.need_id = ${S.clubNeeds.id} and q.status = 'quoted')`,
  }).from(S.clubNeeds).where(eq(S.clubNeeds.clubId, clubId)).orderBy(sql`case ${S.clubNeeds.status} when 'open' then 0 else 1 end`, desc(S.clubNeeds.createdAt));
}

export async function needFor(clubId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [n] = await (await getDb()).select().from(S.clubNeeds).where(and(eq(S.clubNeeds.id, id), eq(S.clubNeeds.clubId, clubId)));
  return n ?? null;
}

export async function quotesForNeed(needId: string) {
  return (await getDb()).select({ q: S.quoteRequests, listingTitle: S.marketListings.title, contactEmail: S.marketListings.contactEmail, supplierEmail: S.users.email })
    .from(S.quoteRequests).innerJoin(S.users, eq(S.users.id, S.quoteRequests.supplierId))
    .leftJoin(S.marketListings, eq(S.marketListings.id, S.quoteRequests.listingId))
    .where(eq(S.quoteRequests.needId, needId)).orderBy(desc(S.quoteRequests.createdAt));
}

/**
 * Active listings that can answer a need: matching categories, not yet asked, never the club's own people.
 * Same country first, then a club discount, then the newest. Nothing is ranked by payment.
 */
export async function suppliersFor(need: { id: string; kind: string; country: string | null; clubId: string }, limit = 20) {
  const db = await getDb();
  const { service, gear } = categoriesFor(need.kind);
  const match: SQL[] = [];
  if (service.length) match.push(and(eq(S.marketListings.kind, "service"), inArray(S.marketListings.category, service))!);
  if (gear.length) match.push(and(eq(S.marketListings.kind, "gear"), inArray(S.marketListings.category, gear))!);
  if (!match.length) return [];
  const asked = db.select({ id: S.quoteRequests.supplierId }).from(S.quoteRequests).where(eq(S.quoteRequests.needId, need.id));
  const staff = db.select({ id: S.clubStaff.userId }).from(S.clubStaff).where(eq(S.clubStaff.clubId, need.clubId));
  const [owner] = await db.select({ id: S.clubs.ownerId }).from(S.clubs).where(eq(S.clubs.id, need.clubId));
  const rows = await db.select().from(S.marketListings).where(and(
    eq(S.marketListings.status, "active"), eq(S.marketListings.hidden, false), or(...match),
    notInArray(S.marketListings.sellerId, asked), notInArray(S.marketListings.sellerId, staff), ne(S.marketListings.sellerId, owner.id),
  )).orderBy(
    need.country ? sql`case when lower(${S.marketListings.country}) = lower(${need.country}) then 0 else 1 end` : sql`0`,
    sql`coalesce(${S.marketListings.clubDiscountPct}, 0) desc`, desc(S.marketListings.createdAt),
  ).limit(limit * 3);
  const seen = new Set<string>(); // one listing per supplier: a quote request goes to a person
  return rows.filter((l) => !seen.has(l.sellerId) && seen.add(l.sellerId)).slice(0, limit);
}

/** Quote requests sent to a supplier, newest first, with the club and the need. */
export async function requestsForSupplier(userId: string) {
  return (await getDb()).select({ q: S.quoteRequests, need: S.clubNeeds, clubName: S.clubs.name, clubSlug: S.clubs.slug, listingTitle: S.marketListings.title, requesterEmail: S.users.email })
    .from(S.quoteRequests).innerJoin(S.clubNeeds, eq(S.clubNeeds.id, S.quoteRequests.needId)).innerJoin(S.clubs, eq(S.clubs.id, S.clubNeeds.clubId))
    .leftJoin(S.marketListings, eq(S.marketListings.id, S.quoteRequests.listingId)).leftJoin(S.users, eq(S.users.id, S.quoteRequests.requestedBy))
    .where(eq(S.quoteRequests.supplierId, userId)).orderBy(sql`case ${S.quoteRequests.status} when 'sent' then 0 when 'accepted' then 1 else 2 end`, desc(S.quoteRequests.createdAt));
}

/** The club's open needs, for "Ask for a quote" on a listing page. */
export async function openNeeds(clubId: string) {
  return (await getDb()).select({ id: S.clubNeeds.id, title: S.clubNeeds.title, kind: S.clubNeeds.kind }).from(S.clubNeeds)
    .where(and(eq(S.clubNeeds.clubId, clubId), eq(S.clubNeeds.status, "open"))).orderBy(desc(S.clubNeeds.createdAt));
}

/** Quote requests a club already sent to one supplier, so the listing page can say so. */
export async function askedSupplier(clubId: string, supplierId: string) {
  return (await getDb()).select({ needId: S.quoteRequests.needId, status: S.quoteRequests.status }).from(S.quoteRequests)
    .innerJoin(S.clubNeeds, eq(S.clubNeeds.id, S.quoteRequests.needId))
    .where(and(eq(S.clubNeeds.clubId, clubId), eq(S.quoteRequests.supplierId, supplierId)));
}
