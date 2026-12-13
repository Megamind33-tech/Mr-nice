import "server-only";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { offerMoney } from "@/lib/sponsorship-money";

/** Payments for one sponsorship offer, newest first, with what was refunded on each. */
export async function offerPayments(offerId: string) {
  return (await getDb()).select({
    id: S.billingPayments.id, status: S.billingPayments.status, amountMinor: S.billingPayments.amountMinor, currency: S.billingPayments.currency, createdAt: S.billingPayments.createdAt,
    reference: S.billingPayments.reference, receiptNo: S.billingPayments.receiptNo, commissionBp: S.billingPayments.commissionBp,
    refundedMinor: sql<number>`coalesce((select sum(r.amount_minor) from billing_refunds r where r.payment_id = ${S.billingPayments.id} and r.status = 'completed'), 0)::int`,
  }).from(S.billingPayments).where(and(eq(S.billingPayments.sourceType, "sponsorship_offer"), eq(S.billingPayments.sourceId, offerId))).orderBy(desc(S.billingPayments.createdAt));
}

export async function offerMoneyOf(o: { id: string; amountCents: number }) {
  const pays = await offerPayments(o.id);
  return { ...offerMoney(o.amountCents, pays), pays };
}

/** Who receives a sponsorship payment: the club, the player, a tournament's organising club or a competition's association. */
export async function sponsorshipBeneficiary(o: { clubId: string | null; playerId: string | null; tournamentId: string | null; competitionSeasonId: string | null }) {
  const db = await getDb();
  if (o.clubId) return { type: "club" as const, id: o.clubId };
  if (o.playerId) return { type: "player" as const, id: o.playerId };
  if (o.tournamentId) { const [t] = await db.select({ c: S.tournaments.organiserId }).from(S.tournaments).where(eq(S.tournaments.id, o.tournamentId)); return t ? { type: "club" as const, id: t.c } : null; }
  if (o.competitionSeasonId) {
    const [e] = await db.select({ org: S.competitions.organizationId }).from(S.competitionSeasons).innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId)).where(eq(S.competitionSeasons.id, o.competitionSeasonId));
    return e ? { type: "organization" as const, id: e.org } : null;
  }
  return null;
}

/** A brand's commitments with, for each, its offers' answers and confirmed payments. */
export async function commitmentsOf(brandId: string) {
  const db = await getDb();
  const cs = await db.select().from(S.sponsorshipCommitments).where(eq(S.sponsorshipCommitments.brandId, brandId)).orderBy(desc(S.sponsorshipCommitments.createdAt));
  if (!cs.length) return [];
  const offers = await db.select({ id: S.sponsorshipOffers.id, commitmentId: S.sponsorshipOffers.commitmentId, status: S.sponsorshipOffers.status, amountCents: S.sponsorshipOffers.amountCents,
    deliveryStatus: S.sponsorshipOffers.deliveryStatus,
    name: sql<string>`coalesce((select name from clubs where id = ${S.sponsorshipOffers.clubId}), (select name from players where id = ${S.sponsorshipOffers.playerId}), '')`,
    paid: sql<number>`coalesce((select sum(p.amount_minor - coalesce((select sum(r.amount_minor) from billing_refunds r where r.payment_id = p.id and r.status = 'completed'), 0)) from billing_payments p where p.source_type = 'sponsorship_offer' and p.source_id = ${S.sponsorshipOffers.id} and p.status in ('succeeded','partially_refunded')), 0)::int`,
  }).from(S.sponsorshipOffers).where(inArray(S.sponsorshipOffers.commitmentId, cs.map((c) => c.id)));
  return cs.map((c) => ({ ...c, offers: offers.filter((o) => o.commitmentId === c.id) }));
}
