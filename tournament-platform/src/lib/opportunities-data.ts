import "server-only";
import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import type { Facts, OpportunityKind } from "./activation";

/** Everything the activation checklist reads, in one round trip. */
export async function activationFacts(clubId: string): Promise<Facts> {
  const db = await getDb();
  const n = (q: ReturnType<typeof sql>) => sql<number>`(${q})::int`;
  const [r] = await db.select({
    players: n(sql`select count(*) from players where club_id = ${clubId}`),
    competitions: n(sql`select count(*) from competition_entries e join teams t on t.id = e.team_id where t.club_id = ${clubId} and e.status in ('pending','accepted')`),
    payoutAccount: n(sql`select count(*) from payout_accounts where party_type = 'club' and party_id = ${clubId} and active`),
    packages: n(sql`select count(*) from sponsorship_packages where club_id = ${clubId} and active`),
    needs: n(sql`select count(*) from club_needs where club_id = ${clubId}`),
    sellable: n(sql`select (select count(*) from products where club_id = ${clubId} and active) + (select count(*) from ticket_events where club_id = ${clubId} and active)`),
    followers: n(sql`select count(*) from club_subscriptions where club_id = ${clubId}`),
    media: n(sql`select (select count(*) from clips where club_id = ${clubId}) + (select count(*) from match_videos v join matches m on m.id = v.match_id where m.club_id = ${clubId})`),
    fundraising: n(sql`select count(*) from campaigns where club_id = ${clubId}`),
    offersReceived: n(sql`select count(*) from sponsorship_offers where club_id = ${clubId} and origin = 'brand'`),
    quotesReceived: n(sql`select count(*) from quote_requests q join club_needs c on c.id = q.need_id where c.club_id = ${clubId} and q.price_minor is not null`),
    campaignInvites: n(sql`select count(*) from ad_placements where club_id = ${clubId}`),
    invitesWaiting: n(sql`select count(*) from ad_placements where club_id = ${clubId} and status = 'invited'`),
    paidByFans: n(sql`select count(*) from billing_payments where beneficiary_type = 'club' and beneficiary_id = ${clubId} and status in ('succeeded','partially_refunded','refunded')`),
    dealsAccepted: n(sql`select (select count(*) from sponsorship_offers where club_id = ${clubId} and status in ('accepted','completed')) + (select count(*) from purchase_orders where club_id = ${clubId} and status <> 'cancelled')`),
  }).from(sql`(select 1) as one`);
  return { ...r, payoutAccount: r.payoutAccount > 0 };
}

export type Opportunity = { kind: OpportunityKind; id: string; title: string; from: string; amountMinor: number | null; currency: string | null; at: Date; href: string; waiting: boolean };

/** One list of every business that wants to deal with the club, newest first. `waiting` means the club must answer. */
export async function opportunityInbox(clubId: string): Promise<Opportunity[]> {
  const db = await getDb();
  const [offers, invites, quotes, transfers, agents] = await Promise.all([
    db.select({ o: S.sponsorshipOffers, brand: S.brands.name }).from(S.sponsorshipOffers).innerJoin(S.brands, eq(S.brands.id, S.sponsorshipOffers.brandId))
      .where(and(eq(S.sponsorshipOffers.origin, "brand"), or(eq(S.sponsorshipOffers.clubId, clubId), inArray(S.sponsorshipOffers.playerId, db.select({ id: S.players.id }).from(S.players).where(and(eq(S.players.clubId, clubId), isNull(S.players.userId)))))))
      .orderBy(desc(S.sponsorshipOffers.createdAt)).limit(50),
    db.select({ p: S.adPlacements, c: S.adCampaigns, brand: S.brands.name }).from(S.adPlacements).innerJoin(S.adCampaigns, eq(S.adCampaigns.id, S.adPlacements.campaignId)).innerJoin(S.brands, eq(S.brands.id, S.adCampaigns.brandId))
      .where(eq(S.adPlacements.clubId, clubId)).orderBy(desc(S.adPlacements.createdAt)).limit(50),
    db.select({ q: S.quoteRequests, need: S.clubNeeds.title, listing: S.marketListings.title }).from(S.quoteRequests).innerJoin(S.clubNeeds, eq(S.clubNeeds.id, S.quoteRequests.needId))
      .leftJoin(S.marketListings, eq(S.marketListings.id, S.quoteRequests.listingId)).where(and(eq(S.clubNeeds.clubId, clubId), sql`${S.quoteRequests.priceMinor} is not null`)).orderBy(desc(S.quoteRequests.createdAt)).limit(50),
    db.select({ t: S.transferOffers, player: S.players.name }).from(S.transferOffers).innerJoin(S.players, eq(S.players.id, S.transferOffers.playerId))
      .where(or(eq(S.transferOffers.sellerClubId, clubId), eq(S.transferOffers.buyerClubId, clubId))).orderBy(desc(S.transferOffers.createdAt)).limit(50),
    db.select({ r: S.representations, player: S.players.name }).from(S.representations).innerJoin(S.players, eq(S.players.id, S.representations.playerId))
      .where(eq(S.players.clubId, clubId)).orderBy(desc(S.representations.createdAt)).limit(50),
  ]);
  const list: Opportunity[] = [
    ...offers.map(({ o, brand }) => ({ kind: "sponsorship" as const, id: o.id, title: o.title, from: brand, amountMinor: o.amountCents, currency: o.currency, at: o.createdAt, href: `/offers/${o.id}`, waiting: o.status === "sent" })),
    ...invites.map(({ p, c, brand }) => ({ kind: "campaign" as const, id: p.id, title: c.title, from: brand, amountMinor: null, currency: null, at: p.createdAt, href: "/dashboard/ads", waiting: p.status === "invited" })),
    ...quotes.map(({ q, need, listing }) => ({ kind: "supplier" as const, id: q.id, title: `${need}${listing ? ` · ${listing}` : ""}`, from: "Supplier", amountMinor: q.priceMinor, currency: q.currency, at: q.respondedAt ?? q.createdAt, href: `/dashboard/needs/${q.needId}`, waiting: q.status === "quoted" })),
    ...transfers.map(({ t, player }) => ({ kind: "transfer" as const, id: t.id, title: `Transfer: ${player}`, from: t.sellerClubId === clubId ? "Buying club" : "Selling club", amountMinor: null, currency: t.currency, at: t.createdAt, href: `/transfers/offers/${t.id}`,
      waiting: t.status === "negotiating" && ((t.turn === "seller" && t.sellerClubId === clubId) || (t.turn === "buyer" && t.buyerClubId === clubId)) })),
    ...agents.map(({ r, player }) => ({ kind: "agent" as const, id: r.id, title: `Agent request for ${player}`, from: "Agency", amountMinor: null, currency: null, at: r.createdAt, href: "/dashboard/agents", waiting: r.status === "requested" })),
  ];
  return list.sort((a, b) => Number(b.waiting) - Number(a.waiting) || b.at.getTime() - a.at.getTime());
}
