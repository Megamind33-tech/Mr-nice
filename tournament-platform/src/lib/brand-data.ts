import "server-only";
import { and, desc, eq, ilike, inArray, isNotNull, or, sql, type SQL } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { sponsorCanSeePlayer, type OfferSide } from "@/lib/sponsor";

/** The signed-in user's brand by slug, or null if they are not a member. */
export async function brandFor(slug: string) {
  const user = await getUser();
  if (!user) return null;
  const db = await getDb();
  const [row] = await db.select({ brand: S.brands, role: S.brandMembers.role }).from(S.brands)
    .innerJoin(S.brandMembers, and(eq(S.brandMembers.brandId, S.brands.id), eq(S.brandMembers.userId, user.id)))
    .where(eq(S.brands.slug, slug));
  if (!row || row.brand.suspended) return null;
  return { user, brand: row.brand, role: row.role as "admin" | "manager" };
}

export type Workspace = { kind: "agency" | "brand" | "org" | "club" | "player" | "fan" | "admin"; name: string; href: string; sub: string };

/** Every place the user can work from, for the workspace switcher. Fan home is always there. */
export async function myWorkspaces(userId: string): Promise<Workspace[]> {
  const db = await getDb();
  const [agencies, brands, orgs, owned, staffed, player] = await Promise.all([
    db.select({ name: S.agencies.name, slug: S.agencies.slug, kind: S.agencies.kind }).from(S.agencies).innerJoin(S.agencyMembers, eq(S.agencyMembers.agencyId, S.agencies.id)).where(eq(S.agencyMembers.userId, userId)),
    db.select({ name: S.brands.name, slug: S.brands.slug }).from(S.brands).innerJoin(S.brandMembers, eq(S.brandMembers.brandId, S.brands.id)).where(eq(S.brandMembers.userId, userId)),
    db.selectDistinct({ name: S.organizations.name, slug: S.organizations.slug }).from(S.organizations).innerJoin(S.organizationMembers, eq(S.organizationMembers.organizationId, S.organizations.id)).where(eq(S.organizationMembers.userId, userId)),
    db.select({ name: S.clubs.name, slug: S.clubs.slug }).from(S.clubs).where(eq(S.clubs.ownerId, userId)),
    db.selectDistinct({ name: S.clubs.name, slug: S.clubs.slug }).from(S.clubs).innerJoin(S.clubStaff, eq(S.clubStaff.clubId, S.clubs.id)).where(eq(S.clubStaff.userId, userId)),
    db.select({ name: S.players.name, id: S.players.id }).from(S.players).where(eq(S.players.userId, userId)),
  ]);
  const clubs = [...new Map([...owned, ...staffed].map((c) => [c.slug, c])).values()];
  return [
    ...agencies.map((a) => ({ kind: "agency" as const, name: a.name, href: `/agency/${a.slug}`, sub: a.kind === "scout" ? "Scouting" : a.kind === "agent" ? "Agent" : "Agent and scout" })),
    ...brands.map((b) => ({ kind: "brand" as const, name: b.name, href: `/brand/${b.slug}`, sub: "Sponsor" })),
    ...orgs.map((o) => ({ kind: "org" as const, name: o.name, href: `/org/${o.slug}`, sub: "Association" })),
    ...clubs.map((c) => ({ kind: "club" as const, name: c.name, href: "/dashboard", sub: "Club" })),
    ...player.map((p) => ({ kind: "player" as const, name: p.name, href: "/player", sub: "Player" })),
    { kind: "fan", name: "My home", href: "/me", sub: "Fan" },
  ];
}

/* ------------------------------------------------------------------ discovery */

export type DiscoverQuery = { type: "clubs" | "players"; q?: string; country?: string; position?: string; team?: string; sort?: "followers" | "views" | "newest" };

const clubFollowers = sql<number>`(select count(*)::int from club_subscriptions s where s.club_id = clubs.id)`;
const clubViews = sql<number>`((select coalesce(sum(v.views),0) from match_videos v join matches m on m.id = v.match_id where m.club_id = clubs.id and not v.hidden)
  + (select coalesce(sum(c.views),0) from clips c where c.club_id = clubs.id and not c.hidden))::int`;
const clubPlayers = sql<number>`(select count(*)::int from players p where p.club_id = clubs.id and not p.hidden)`;
const playerFollowers = sql<number>`(select count(*)::int from player_follows f where f.player_id = players.id)`;
const playerViews = sql<number>`(select coalesce(sum(c.views),0)::int from clips c join clip_players cp on cp.clip_id = c.id where cp.player_id = players.id and not c.hidden)`;
const playerClips = sql<number>`(select count(*)::int from clip_players cp join clips c on c.id = cp.clip_id where cp.player_id = players.id and not c.hidden)`;

export async function discoverClubs(brandId: string, f: DiscoverQuery, limit = 60) {
  const db = await getDb();
  const where: SQL[] = [eq(S.clubs.suspended, false)];
  if (f.q) where.push(or(ilike(S.clubs.name, `%${f.q}%`), ilike(S.clubs.city, `%${f.q}%`))!);
  if (f.country) where.push(ilike(S.clubs.country, f.country));
  const order = f.sort === "views" ? desc(clubViews) : f.sort === "newest" ? desc(S.clubs.createdAt) : desc(clubFollowers);
  return db.select({
    id: S.clubs.id, name: S.clubs.name, slug: S.clubs.slug, city: S.clubs.city, country: S.clubs.country, logoKey: S.clubs.logoKey, accent: S.clubs.accent, heroKey: S.clubs.heroKey,
    followers: clubFollowers, views: clubViews, players: clubPlayers,
    shortlisted: sql<boolean>`exists(select 1 from brand_shortlist b where b.brand_id = ${brandId} and b.club_id = clubs.id)`,
  }).from(S.clubs).where(and(...where)).orderBy(order, S.clubs.name).limit(limit);
}

export async function discoverPlayers(brandId: string, f: DiscoverQuery, limit = 60) {
  const db = await getDb();
  const where: SQL[] = [eq(S.players.hidden, false), eq(S.clubs.suspended, false), sql`${S.players.dateOfBirth} <= (current_date - interval '18 years')`];
  if (f.q) where.push(or(ilike(S.players.name, `%${f.q}%`), ilike(S.clubs.name, `%${f.q}%`))!);
  if (f.country) where.push(ilike(S.clubs.country, f.country));
  if (f.position) where.push(ilike(S.players.position, f.position));
  if (f.team) where.push(eq(S.players.team, f.team));
  const order = f.sort === "views" ? desc(playerViews) : f.sort === "newest" ? desc(S.players.createdAt) : desc(playerFollowers);
  const rows = await db.select({
    id: S.players.id, name: S.players.name, position: S.players.position, team: S.players.team, photoKey: S.players.photoKey, dateOfBirth: S.players.dateOfBirth,
    hidden: S.players.hidden, clubSuspended: S.clubs.suspended, claimed: isNotNull(S.players.userId),
    club: S.clubs.name, clubSlug: S.clubs.slug, country: S.clubs.country,
    followers: playerFollowers, views: playerViews, clips: playerClips,
    shortlisted: sql<boolean>`exists(select 1 from brand_shortlist b where b.brand_id = ${brandId} and b.player_id = players.id)`,
  }).from(S.players).innerJoin(S.clubs, eq(S.clubs.id, S.players.clubId)).where(and(...where)).orderBy(order, S.players.name).limit(limit);
  return rows.filter((p) => sponsorCanSeePlayer(p)); // belt and braces on top of the SQL age filter
}

export async function getShortlist(brandId: string) {
  const db = await getDb();
  return db.select({
    id: S.brandShortlist.id, note: S.brandShortlist.note, createdAt: S.brandShortlist.createdAt,
    clubId: S.brandShortlist.clubId, playerId: S.brandShortlist.playerId,
    clubName: S.clubs.name, clubSlug: S.clubs.slug, city: S.clubs.city, country: S.clubs.country, logoKey: S.clubs.logoKey,
    playerName: S.players.name, position: S.players.position, photoKey: S.players.photoKey,
    followers: sql<number>`coalesce((select count(*)::int from club_subscriptions s where s.club_id = ${S.brandShortlist.clubId}), 0)
      + coalesce((select count(*)::int from player_follows f where f.player_id = ${S.brandShortlist.playerId}), 0)`,
  }).from(S.brandShortlist)
    .leftJoin(S.players, eq(S.players.id, S.brandShortlist.playerId))
    .leftJoin(S.clubs, eq(S.clubs.id, sql`coalesce(${S.brandShortlist.clubId}, ${S.players.clubId})`))
    .where(eq(S.brandShortlist.brandId, brandId)).orderBy(desc(S.brandShortlist.createdAt));
}

/** A club or adult player a brand may send an offer to, with display details. */
export async function offerTarget(kind: "club" | "player", id: string) {
  const db = await getDb();
  if (kind === "club") {
    const [c] = await db.select({ id: S.clubs.id, name: S.clubs.name, sub: S.clubs.city, currency: S.clubs.currency, suspended: S.clubs.suspended }).from(S.clubs).where(eq(S.clubs.id, id));
    return c && !c.suspended ? { kind, ...c } : null;
  }
  const [p] = await db.select({ id: S.players.id, name: S.players.name, sub: S.clubs.name, currency: S.clubs.currency, dateOfBirth: S.players.dateOfBirth, hidden: S.players.hidden, clubSuspended: S.clubs.suspended })
    .from(S.players).innerJoin(S.clubs, eq(S.clubs.id, S.players.clubId)).where(eq(S.players.id, id));
  return p && sponsorCanSeePlayer(p) ? { kind, ...p } : null;
}

/* ------------------------------------------------------------------ offers */

const offerCols = {
  o: S.sponsorshipOffers, brandName: S.brands.name, brandSlug: S.brands.slug, brandIndustry: S.brands.industry, brandEmail: S.brands.contactEmail, brandLogo: S.brands.logoKey,
  clubName: sql<string | null>`(select name from clubs where id = ${S.sponsorshipOffers.clubId})`,
  playerName: sql<string | null>`(select name from players where id = ${S.sponsorshipOffers.playerId})`,
  playerClub: sql<string | null>`(select c.name from players p join clubs c on c.id = p.club_id where p.id = ${S.sponsorshipOffers.playerId})`,
  messages: sql<number>`(select count(*)::int from offer_messages m where m.offer_id = ${S.sponsorshipOffers.id})`,
};

export async function brandOffers(brandId: string, status?: string) {
  const db = await getDb();
  const where = [eq(S.sponsorshipOffers.brandId, brandId), ...(status ? [eq(S.sponsorshipOffers.status, status)] : [])];
  return db.select(offerCols).from(S.sponsorshipOffers).innerJoin(S.brands, eq(S.brands.id, S.sponsorshipOffers.brandId))
    .where(and(...where)).orderBy(desc(S.sponsorshipOffers.createdAt));
}

/** Clubs (owner, admin or finance staff) and the player profile this user may answer offers for. */
export async function recipientScope(userId: string) {
  const db = await getDb();
  const [owned, staffed, players] = await Promise.all([
    db.select({ id: S.clubs.id }).from(S.clubs).where(eq(S.clubs.ownerId, userId)),
    db.select({ id: S.clubStaff.clubId }).from(S.clubStaff).where(and(eq(S.clubStaff.userId, userId), inArray(S.clubStaff.role, ["admin", "finance"]))),
    db.select({ id: S.players.id }).from(S.players).where(eq(S.players.userId, userId)),
  ]);
  const clubIds = [...new Set([...owned, ...staffed].map((c) => c.id))];
  // A player who has not claimed their profile is represented by their club.
  const unclaimed = clubIds.length ? await db.select({ id: S.players.id }).from(S.players).where(and(inArray(S.players.clubId, clubIds), sql`${S.players.userId} is null`)) : [];
  return { clubIds, playerIds: [...players, ...unclaimed].map((p) => p.id) };
}

export async function receivedOffers(userId: string) {
  const { clubIds, playerIds } = await recipientScope(userId);
  if (!clubIds.length && !playerIds.length) return [];
  const db = await getDb();
  const to = or(...(clubIds.length ? [inArray(S.sponsorshipOffers.clubId, clubIds)] : []), ...(playerIds.length ? [inArray(S.sponsorshipOffers.playerId, playerIds)] : []));
  return db.select(offerCols).from(S.sponsorshipOffers).innerJoin(S.brands, eq(S.brands.id, S.sponsorshipOffers.brandId))
    .where(to).orderBy(desc(S.sponsorshipOffers.createdAt));
}

/** One offer and which side the signed-in user is on, or null if they are on neither. */
export async function offerFor(id: string): Promise<{ offer: Awaited<ReturnType<typeof brandOffers>>[number]; side: OfferSide; userId: string } | null> {
  const user = await getUser();
  if (!user || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await getDb();
  const [offer] = await db.select(offerCols).from(S.sponsorshipOffers).innerJoin(S.brands, eq(S.brands.id, S.sponsorshipOffers.brandId)).where(eq(S.sponsorshipOffers.id, id));
  if (!offer) return null;
  const [member] = await db.select({ r: S.brandMembers.role }).from(S.brandMembers).where(and(eq(S.brandMembers.brandId, offer.o.brandId), eq(S.brandMembers.userId, user.id)));
  if (member) return { offer, side: "brand", userId: user.id };
  const { clubIds, playerIds } = await recipientScope(user.id);
  if ((offer.o.clubId && clubIds.includes(offer.o.clubId)) || (offer.o.playerId && playerIds.includes(offer.o.playerId))) return { offer, side: "recipient", userId: user.id };
  return null;
}

export async function offerMessages(offerId: string) {
  const db = await getDb();
  return db.select({ id: S.offerMessages.id, side: S.offerMessages.side, body: S.offerMessages.body, createdAt: S.offerMessages.createdAt, email: S.users.email })
    .from(S.offerMessages).leftJoin(S.users, eq(S.users.id, S.offerMessages.userId)).where(eq(S.offerMessages.offerId, offerId)).orderBy(S.offerMessages.createdAt);
}

export async function brandStats(brandId: string) {
  const db = await getDb();
  const [r] = await db.select({
    sent: sql<number>`count(*) filter (where status = 'sent')::int`,
    live: sql<number>`count(*) filter (where status = 'accepted')::int`,
    done: sql<number>`count(*) filter (where status = 'completed')::int`,
    declined: sql<number>`count(*) filter (where status = 'declined')::int`,
    total: sql<number>`count(*)::int`,
  }).from(S.sponsorshipOffers).where(eq(S.sponsorshipOffers.brandId, brandId));
  const committed = await db.select({ currency: S.sponsorshipOffers.currency, cents: sql<number>`sum(amount_cents)::bigint` }).from(S.sponsorshipOffers)
    .where(and(eq(S.sponsorshipOffers.brandId, brandId), inArray(S.sponsorshipOffers.status, ["accepted", "completed"]))).groupBy(S.sponsorshipOffers.currency);
  const [s] = await db.select({ n: sql<number>`count(*)::int` }).from(S.brandShortlist).where(eq(S.brandShortlist.brandId, brandId));
  return { ...r, committed: committed.map((c) => ({ currency: c.currency, cents: Number(c.cents) })), shortlist: s.n };
}

export async function brandMembers(brandId: string) {
  const db = await getDb();
  return db.select({ userId: S.users.id, email: S.users.email, role: S.brandMembers.role, since: S.brandMembers.createdAt })
    .from(S.brandMembers).innerJoin(S.users, eq(S.users.id, S.brandMembers.userId)).where(eq(S.brandMembers.brandId, brandId)).orderBy(S.brandMembers.createdAt);
}
