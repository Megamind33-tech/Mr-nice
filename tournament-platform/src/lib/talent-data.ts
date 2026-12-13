import "server-only";
import { and, desc, eq, gte, ilike, inArray, isNotNull, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { ageOn } from "@/lib/slug";
import { seasonTotals, weeklyCumulative, weeklySums, type PhysicalTest } from "@/lib/talent";

const UUID = /^[0-9a-f-]{36}$/;

/* ------------------------------------------------------------------ agencies */

/** The signed-in user's agency by slug, or null if they are not a member (or it is suspended). */
export async function agencyFor(slug: string) {
  const user = await getUser();
  if (!user) return null;
  const db = await getDb();
  const [row] = await db.select({ agency: S.agencies, role: S.agencyMembers.role }).from(S.agencies)
    .innerJoin(S.agencyMembers, and(eq(S.agencyMembers.agencyId, S.agencies.id), eq(S.agencyMembers.userId, user.id)))
    .where(eq(S.agencies.slug, slug));
  if (!row || row.agency.suspended) return null;
  return { user, agency: row.agency, role: row.role as "admin" | "member" };
}

export async function agencyStats(agencyId: string) {
  const db = await getDb();
  const [r] = await db.select({
    clients: sql<number>`(select count(*)::int from representations r where r.agency_id = ${agencyId} and r.status = 'active')`,
    pending: sql<number>`(select count(*)::int from representations r where r.agency_id = ${agencyId} and r.status = 'requested')`,
    shortlist: sql<number>`(select count(*)::int from agency_shortlist s where s.agency_id = ${agencyId})`,
    reports: sql<number>`(select count(*)::int from scout_reports s where s.agency_id = ${agencyId})`,
    deals: sql<number>`(select count(*)::int from transfer_offers t where t.agency_id = ${agencyId} and t.status in ('negotiating','agreed'))`,
  }).from(sql`(select 1) x`);
  return r;
}

/** The active agency representing a player, if any (public: shown on the profile). */
export async function playerAgency(playerId: string) {
  const db = await getDb();
  const [r] = await db.select({ id: S.agencies.id, name: S.agencies.name, slug: S.agencies.slug, verified: sql<boolean>`${S.agencies.verifiedAt} is not null` })
    .from(S.representations).innerJoin(S.agencies, eq(S.agencies.id, S.representations.agencyId))
    .where(and(eq(S.representations.playerId, playerId), eq(S.representations.status, "active"), eq(S.agencies.suspended, false)));
  return r ?? null;
}

export async function agencyClients(agencyId: string) {
  const db = await getDb();
  const rows = await db.select({ r: S.representations, player: { id: S.players.id, name: S.players.name, position: S.players.position, dateOfBirth: S.players.dateOfBirth, photoKey: S.players.photoKey, userId: S.players.userId, inviteEmail: S.players.inviteEmail }, club: S.clubs.name })
    .from(S.representations).innerJoin(S.players, eq(S.players.id, S.representations.playerId)).leftJoin(S.clubs, eq(S.clubs.id, S.players.clubId))
    .where(and(eq(S.representations.agencyId, agencyId), inArray(S.representations.status, ["requested", "active"])))
    .orderBy(desc(S.representations.createdAt));
  // a free agent the agency added has no club yet
  return rows.map((r) => ({ ...r, club: r.club ?? "Free agent", freeAgent: r.club === null }));
}

export async function playerRepresentations(playerId: string) {
  const db = await getDb();
  return db.select({ r: S.representations, agency: { name: S.agencies.name, slug: S.agencies.slug, kind: S.agencies.kind, verifiedAt: S.agencies.verifiedAt, licenceNumber: S.agencies.licenceNumber, licenceAuthority: S.agencies.licenceAuthority, contactEmail: S.agencies.contactEmail } })
    .from(S.representations).innerJoin(S.agencies, eq(S.agencies.id, S.representations.agencyId))
    .where(eq(S.representations.playerId, playerId)).orderBy(desc(S.representations.createdAt)).limit(20);
}

/* ------------------------------------------------------------------ who may see a player's private growth data */

/**
 * Tests and coach reports are private: the player, their club (owner or staff) and the agency that represents them.
 * Scouts see them only once they represent the player; a scout's own reports stay with the scout's agency.
 */
export async function growthViewer(playerId: string): Promise<"player" | "club" | "agency" | null> {
  const user = await getUser();
  if (!user || !UUID.test(playerId)) return null;
  const db = await getDb();
  const [p] = await db.select({ userId: S.players.userId, clubId: S.players.clubId, ownerId: S.clubs.ownerId }).from(S.players).innerJoin(S.clubs, eq(S.clubs.id, S.players.clubId)).where(eq(S.players.id, playerId));
  if (!p) return null;
  if (p.userId === user.id) return "player";
  if (p.ownerId === user.id) return "club";
  const [staff] = await db.select({ u: S.clubStaff.userId }).from(S.clubStaff).where(and(eq(S.clubStaff.clubId, p.clubId!), eq(S.clubStaff.userId, user.id))).limit(1);
  if (staff) return "club";
  const [rep] = await db.select({ a: S.representations.id }).from(S.representations)
    .innerJoin(S.agencyMembers, and(eq(S.agencyMembers.agencyId, S.representations.agencyId), eq(S.agencyMembers.userId, user.id)))
    .where(and(eq(S.representations.playerId, playerId), eq(S.representations.status, "active"))).limit(1);
  return rep ? "agency" : null;
}

/* ------------------------------------------------------------------ growth */

/** Match lines from results that were not disputed. Public: they are already counted on the profile. */
export async function matchLines(playerId: string) {
  const db = await getDb();
  return db.select({ playedOn: S.matches.playedOn, goals: S.matchPlayers.goals, assists: S.matchPlayers.assists, minutes: S.matchPlayers.minutes, rating: S.matchPlayers.rating, opponent: sql<string>`case when ${S.matches.opponentClubId} = (select club_id from players where id = ${playerId}) then (select name from clubs where id = ${S.matches.clubId}) else ${S.matches.opponentName} end`, matchId: S.matches.id })
    .from(S.matchPlayers).innerJoin(S.matches, eq(S.matches.id, S.matchPlayers.matchId))
    .where(and(eq(S.matchPlayers.playerId, playerId), ne(S.matches.status, "disputed"))).orderBy(S.matches.playedOn);
}

export async function seasonStats(playerId: string) {
  return seasonTotals(await matchLines(playerId));
}

export async function playerTests(playerId: string) {
  const db = await getDb();
  const rows = await db.select().from(S.playerTests).where(eq(S.playerTests.playerId, playerId)).orderBy(S.playerTests.testedOn, S.playerTests.createdAt);
  const by = new Map<PhysicalTest, { id: string; value: number; testedOn: string }[]>();
  for (const r of rows) {
    const k = r.test as PhysicalTest;
    by.set(k, [...(by.get(k) ?? []), { id: r.id, value: r.value, testedOn: r.testedOn }]);
  }
  return by;
}

export async function playerAssessments(playerId: string) {
  const db = await getDb();
  return db.select().from(S.playerAssessments).where(eq(S.playerAssessments.playerId, playerId)).orderBy(desc(S.playerAssessments.assessedOn)).limit(24);
}

/** Followers, clip likes and clip plays per week over the last `weeks` weeks. */
export async function audienceGrowth(playerId: string, weeks = 12) {
  const db = await getDb();
  const since = new Date(Date.now() - weeks * 7 * 864e5).toISOString().slice(0, 10);
  const [follows, likes, views] = await Promise.all([
    db.select({ at: S.playerFollows.createdAt }).from(S.playerFollows).where(eq(S.playerFollows.playerId, playerId)),
    db.select({ at: S.clipLikes.createdAt }).from(S.clipLikes).innerJoin(S.clipPlayers, eq(S.clipPlayers.clipId, S.clipLikes.clipId)).where(eq(S.clipPlayers.playerId, playerId)),
    db.select({ day: S.clipViewDays.day, n: sql<number>`sum(${S.clipViewDays.views})::int` }).from(S.clipViewDays)
      .innerJoin(S.clipPlayers, eq(S.clipPlayers.clipId, S.clipViewDays.clipId))
      .where(and(eq(S.clipPlayers.playerId, playerId), gte(S.clipViewDays.day, since))).groupBy(S.clipViewDays.day),
  ]);
  return {
    followers: weeklyCumulative(follows.map((f) => f.at), weeks),
    likes: weeklyCumulative(likes.map((l) => l.at), weeks),
    plays: weeklySums(views, weeks),
    totals: { followers: follows.length, likes: likes.length },
  };
}

/* ------------------------------------------------------------------ scouting */

export async function agencyReports(agencyId: string, playerId?: string) {
  const db = await getDb();
  const where: SQL[] = [eq(S.scoutReports.agencyId, agencyId)];
  if (playerId) where.push(eq(S.scoutReports.playerId, playerId));
  return db.select({ r: S.scoutReports, player: S.players.name, playerId: S.players.id, author: S.users.email })
    .from(S.scoutReports).innerJoin(S.players, eq(S.players.id, S.scoutReports.playerId)).leftJoin(S.users, eq(S.users.id, S.scoutReports.authorId))
    .where(and(...where)).orderBy(desc(S.scoutReports.watchedOn), desc(S.scoutReports.createdAt)).limit(100);
}

/** Reports scouts chose to share with the player's club. */
export async function sharedReports(clubId: string) {
  const db = await getDb();
  return db.select({ r: S.scoutReports, player: S.players.name, agency: S.agencies.name })
    .from(S.scoutReports).innerJoin(S.players, eq(S.players.id, S.scoutReports.playerId)).innerJoin(S.agencies, eq(S.agencies.id, S.scoutReports.agencyId))
    .where(and(eq(S.players.clubId, clubId), eq(S.scoutReports.sharedWithClub, true))).orderBy(desc(S.scoutReports.createdAt)).limit(50);
}

export async function agencyShortlist(agencyId: string) {
  const db = await getDb();
  return db.select({ s: S.agencyShortlist, player: { id: S.players.id, name: S.players.name, position: S.players.position, dateOfBirth: S.players.dateOfBirth, photoKey: S.players.photoKey, openToOffers: S.players.openToOffers }, club: S.clubs.name,
    reports: sql<number>`(select count(*)::int from scout_reports r where r.agency_id = ${agencyId} and r.player_id = ${S.players.id})` })
    .from(S.agencyShortlist).innerJoin(S.players, eq(S.players.id, S.agencyShortlist.playerId)).innerJoin(S.clubs, eq(S.clubs.id, S.players.clubId))
    .where(eq(S.agencyShortlist.agencyId, agencyId)).orderBy(desc(S.agencyShortlist.createdAt));
}

/* ------------------------------------------------------------------ transfer market */

export type MarketFilter = { q?: string; position?: string; maxAge?: number; minAge?: number; country?: string; open?: boolean; free?: boolean };

/** Public-eligible players (adult or with guardian consent, not hidden), with the fields a scout filters on. */
export async function findPlayers(f: MarketFilter, limit = 60) {
  const db = await getDb();
  const where: SQL[] = [eq(S.players.hidden, false),
    or(and(isNull(S.clubs.id), isNotNull(S.players.userId)), eq(S.clubs.suspended, false))!, sql`(${S.players.dateOfBirth} <= (current_date - interval '18 years') or ${S.players.guardianConsent})`];
  // a free agent has no club to close the door: they are on the market until they join one
  if (f.open) where.push(or(eq(S.players.openToOffers, true), isNull(S.players.clubId))!);
  if (f.free) where.push(isNull(S.players.clubId));
  if (f.q) where.push(or(ilike(S.players.name, `%${f.q}%`), ilike(S.clubs.name, `%${f.q}%`))!);
  if (f.position) where.push(eq(S.players.position, f.position));
  if (f.country) where.push(ilike(S.clubs.country, f.country));
  if (f.maxAge) where.push(sql`${S.players.dateOfBirth} > (current_date - make_interval(years => ${f.maxAge + 1}))`);
  if (f.minAge) where.push(sql`${S.players.dateOfBirth} <= (current_date - make_interval(years => ${f.minAge}))`);
  const rows = await db.select({
    id: S.players.id, name: S.players.name, position: S.players.position, dateOfBirth: S.players.dateOfBirth, photoKey: S.players.photoKey, openToOffers: S.players.openToOffers, headline: S.players.headline,
    clubId: S.clubs.id, clubName: S.clubs.name, clubSlug: S.clubs.slug, country: S.clubs.country, accent: S.clubs.accent,
    goals: sql<number>`(select coalesce(sum(mp.goals),0)::int from match_players mp join matches m on m.id = mp.match_id where mp.player_id = ${S.players.id} and m.status <> 'disputed')`,
    assists: sql<number>`(select coalesce(sum(mp.assists),0)::int from match_players mp join matches m on m.id = mp.match_id where mp.player_id = ${S.players.id} and m.status <> 'disputed')`,
    apps: sql<number>`(select count(*)::int from match_players mp join matches m on m.id = mp.match_id where mp.player_id = ${S.players.id} and m.status <> 'disputed')`,
    followers: sql<number>`(select count(*)::int from player_follows f where f.player_id = ${S.players.id})`,
    agency: sql<string | null>`(select a.name from representations r join agencies a on a.id = r.agency_id where r.player_id = ${S.players.id} and r.status = 'active' limit 1)`,
  }).from(S.players).leftJoin(S.clubs, eq(S.clubs.id, S.players.clubId)).where(and(...where))
    .orderBy(desc(S.players.openToOffers), S.players.name).limit(limit);
  return rows.map((r) => ({ ...r, freeAgent: !r.clubId, clubName: r.clubName ?? "Free agent", clubSlug: r.clubSlug ?? "", accent: r.accent ?? "#3a4030", age: ageOn(r.dateOfBirth) }));
}

const offerCols = {
  o: S.transferOffers,
  player: { id: S.players.id, name: S.players.name, dateOfBirth: S.players.dateOfBirth, userId: S.players.userId, position: S.players.position },
  seller: sql<string>`(select name from clubs where id = ${S.transferOffers.sellerClubId})`,
  buyer: sql<string>`(select name from clubs where id = ${S.transferOffers.buyerClubId})`,
};

export async function clubTransfers(clubId: string) {
  const db = await getDb();
  return db.select(offerCols).from(S.transferOffers).innerJoin(S.players, eq(S.players.id, S.transferOffers.playerId))
    .where(or(eq(S.transferOffers.sellerClubId, clubId), eq(S.transferOffers.buyerClubId, clubId))).orderBy(desc(S.transferOffers.updatedAt)).limit(100);
}

export async function playerTransfers(playerId: string) {
  const db = await getDb();
  return db.select(offerCols).from(S.transferOffers).innerJoin(S.players, eq(S.players.id, S.transferOffers.playerId))
    .where(and(eq(S.transferOffers.playerId, playerId), inArray(S.transferOffers.status, ["agreed", "completed", "player_declined"]))).orderBy(desc(S.transferOffers.updatedAt)).limit(30);
}

export async function agencyTransfers(agencyId: string) {
  const db = await getDb();
  return db.select(offerCols).from(S.transferOffers).innerJoin(S.players, eq(S.players.id, S.transferOffers.playerId))
    .where(eq(S.transferOffers.agencyId, agencyId)).orderBy(desc(S.transferOffers.updatedAt)).limit(100);
}

export async function transferById(id: string) {
  if (!UUID.test(id)) return null;
  const db = await getDb();
  const [row] = await db.select(offerCols).from(S.transferOffers).innerJoin(S.players, eq(S.players.id, S.transferOffers.playerId)).where(eq(S.transferOffers.id, id));
  if (!row) return null;
  const events = await db.select({ e: S.transferEvents, email: S.users.email }).from(S.transferEvents).leftJoin(S.users, eq(S.users.id, S.transferEvents.userId))
    .where(eq(S.transferEvents.offerId, id)).orderBy(S.transferEvents.createdAt);
  return { ...row, events, minor: ageOn(row.player.dateOfBirth) < 18 };
}

/** Recent completed transfers, public (only players who are public). */
export async function recentTransfers(limit = 12) {
  const db = await getDb();
  return db.select({ id: S.transferOffers.id, kind: S.transferOffers.kind, completedAt: S.transferOffers.completedAt, player: S.players.name, playerId: S.players.id,
    seller: sql<string>`(select name from clubs where id = ${S.transferOffers.sellerClubId})`, buyer: sql<string>`(select name from clubs where id = ${S.transferOffers.buyerClubId})` })
    .from(S.transferOffers).innerJoin(S.players, eq(S.players.id, S.transferOffers.playerId))
    .where(and(eq(S.transferOffers.status, "completed"), eq(S.players.hidden, false), sql`(${S.players.dateOfBirth} <= (current_date - interval '18 years') or ${S.players.guardianConsent})`))
    .orderBy(desc(S.transferOffers.completedAt)).limit(limit);
}

/* ------------------------------------------------------------------ marketplace */

export type ListingFilter = { kind: "service" | "gear"; q?: string; category?: string; country?: string };

export async function listings(f: ListingFilter, limit = 60) {
  const db = await getDb();
  const where: SQL[] = [eq(S.marketListings.kind, f.kind), eq(S.marketListings.status, "active"), eq(S.marketListings.hidden, false)];
  if (f.q) where.push(or(ilike(S.marketListings.title, `%${f.q}%`), ilike(S.marketListings.description, `%${f.q}%`), ilike(S.marketListings.city, `%${f.q}%`))!);
  if (f.category) where.push(eq(S.marketListings.category, f.category));
  if (f.country) where.push(ilike(S.marketListings.country, f.country));
  return db.select().from(S.marketListings).where(and(...where)).orderBy(desc(S.marketListings.createdAt)).limit(limit);
}

export async function listingById(id: string) {
  if (!UUID.test(id)) return null;
  const db = await getDb();
  const [l] = await db.select().from(S.marketListings).where(eq(S.marketListings.id, id));
  return l ?? null;
}

export async function myListings(userId: string) {
  const db = await getDb();
  return db.select({ l: S.marketListings, enquiries: sql<number>`(select count(*)::int from market_enquiries e where e.listing_id = ${S.marketListings.id})` })
    .from(S.marketListings).where(eq(S.marketListings.sellerId, userId)).orderBy(desc(S.marketListings.createdAt));
}

export async function listingEnquiries(listingId: string) {
  const db = await getDb();
  return db.select({ e: S.marketEnquiries, email: S.users.email }).from(S.marketEnquiries).innerJoin(S.users, eq(S.users.id, S.marketEnquiries.fromUserId))
    .where(eq(S.marketEnquiries.listingId, listingId)).orderBy(desc(S.marketEnquiries.createdAt));
}

/** Club shop products and player merch from every club that is not suspended: the merch side of the marketplace. */
export async function merch(q?: string, limit = 60) {
  const db = await getDb();
  const where: SQL[] = [eq(S.products.active, true), eq(S.clubs.suspended, false)];
  if (q) where.push(or(ilike(S.products.name, `%${q}%`), ilike(S.clubs.name, `%${q}%`))!);
  return db.select({ id: S.products.id, name: S.products.name, priceCents: S.products.priceCents, imageKey: S.products.imageKey, clubName: S.clubs.name, clubSlug: S.clubs.slug, currency: S.clubs.currency,
    player: sql<string | null>`(select p.name from players p where p.id = ${S.products.playerId} and not p.hidden and (p.date_of_birth <= (current_date - interval '18 years') or p.guardian_consent))` })
    .from(S.products).innerJoin(S.clubs, eq(S.clubs.id, S.products.clubId)).where(and(...where)).orderBy(desc(S.products.createdAt)).limit(limit);
}
