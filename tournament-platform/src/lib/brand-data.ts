import "server-only";
import { areasFor, hasStudio, seatLabel } from "@/lib/club-access";
import { and, desc, eq, ilike, inArray, isNotNull, or, sql, type SQL } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { sponsorCanSeePlayer, type OfferSide, type TargetKind } from "@/lib/sponsor";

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
    db.selectDistinct({ name: S.clubs.name, slug: S.clubs.slug, role: S.clubStaff.role }).from(S.clubs).innerJoin(S.clubStaff, eq(S.clubStaff.clubId, S.clubs.id)).where(eq(S.clubStaff.userId, userId)),
    db.select({ name: S.players.name, id: S.players.id }).from(S.players).where(eq(S.players.userId, userId)),
  ]);
  // Each club once, named by the seat the person holds there. A treasurer (finance role, and nothing more) works from
  // the treasurer's desk and a gate steward from the gate screen, not from the club studio.
  const seats = new Map<string, { name: string; slug: string; roles: string[] }>();
  for (const c of [...owned.map((o) => ({ ...o, role: "owner" })), ...staffed]) {
    const cur = seats.get(c.slug) ?? { name: c.name, slug: c.slug, roles: [] };
    cur.roles.push(c.role); seats.set(c.slug, cur);
  }
  const clubSpaces = [...seats.values()].flatMap((c) => {
    const areas = areasFor(c.roles), full = c.roles.some((r) => r === "owner" || r === "admin");
    const out: Workspace[] = [];
    if (hasStudio(areas)) out.push({ kind: "club", name: c.name, href: "/dashboard", sub: full ? "Club" : `Club · ${seatLabel(c.roles)}` });
    if (!full && c.roles.includes("finance")) out.push({ kind: "club", name: c.name, href: "/treasury", sub: "Treasurer" });
    if (!hasStudio(areas) && areas.includes("gate")) out.push({ kind: "club", name: c.name, href: "/gate", sub: "Gate steward" });
    return out;
  });
  return [
    ...agencies.map((a) => ({ kind: "agency" as const, name: a.name, href: `/agency/${a.slug}`, sub: a.kind === "scout" ? "Scouting" : a.kind === "agent" ? "Agent" : "Agent and scout" })),
    ...brands.map((b) => ({ kind: "brand" as const, name: b.name, href: `/brand/${b.slug}`, sub: "Sponsor" })),
    ...orgs.map((o) => ({ kind: "org" as const, name: o.name, href: `/org/${o.slug}`, sub: "Association" })),
    ...clubSpaces,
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

/** The column of an offer or package that holds each kind of target. */
export const TARGET_COL = { club: "clubId", player: "playerId", tournament: "tournamentId", competition: "competitionSeasonId" } as const;
export const targetValues = (kind: TargetKind, id: string) => ({ [TARGET_COL[kind]]: id }) as { clubId?: string; playerId?: string; tournamentId?: string; competitionSeasonId?: string };
export function targetOf(o: { clubId: string | null; playerId: string | null; tournamentId: string | null; competitionSeasonId: string | null }): { kind: TargetKind; id: string } | null {
  return o.clubId ? { kind: "club", id: o.clubId } : o.playerId ? { kind: "player", id: o.playerId } : o.tournamentId ? { kind: "tournament", id: o.tournamentId }
    : o.competitionSeasonId ? { kind: "competition", id: o.competitionSeasonId } : null;
}

/** Tournaments and competition editions a brand can still sponsor: not finished or cancelled, organiser not suspended. */
const LIVE_TOURNAMENT = ["open", "running"];
const LIVE_EDITION = ["draft", "registration", "scheduled", "in_progress"];

/** A club, adult player, tournament or competition edition a brand may send an offer to, with display details. */
export async function offerTarget(kind: TargetKind, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await getDb();
  if (kind === "club") {
    const [c] = await db.select({ id: S.clubs.id, name: S.clubs.name, sub: S.clubs.city, currency: S.clubs.currency, suspended: S.clubs.suspended }).from(S.clubs).where(eq(S.clubs.id, id));
    return c && !c.suspended ? { kind, ...c } : null;
  }
  if (kind === "tournament") {
    const [t] = await db.select({ id: S.tournaments.id, name: S.tournaments.name, sub: S.clubs.name, currency: S.tournaments.currency, status: S.tournaments.status, suspended: S.clubs.suspended })
      .from(S.tournaments).innerJoin(S.clubs, eq(S.clubs.id, S.tournaments.organiserId)).where(eq(S.tournaments.id, id));
    return t && !t.suspended && LIVE_TOURNAMENT.includes(t.status) ? { kind, id: t.id, name: t.name, sub: `Tournament by ${t.sub}`, currency: t.currency } : null;
  }
  if (kind === "competition") {
    const [e] = await db.select({ id: S.competitionSeasons.id, comp: S.competitions.name, season: S.seasons.name, org: S.organizations.name, currency: S.competitionSeasons.currency, status: S.competitionSeasons.status, suspended: S.organizations.suspended })
      .from(S.competitionSeasons).innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId)).innerJoin(S.seasons, eq(S.seasons.id, S.competitionSeasons.seasonId))
      .innerJoin(S.organizations, eq(S.organizations.id, S.competitions.organizationId)).where(eq(S.competitionSeasons.id, id));
    return e && !e.suspended && LIVE_EDITION.includes(e.status) ? { kind, id: e.id, name: `${e.comp} ${e.season}`, sub: e.org, currency: e.currency } : null;
  }
  const [p] = await db.select({ id: S.players.id, name: S.players.name, sub: S.clubs.name, currency: S.clubs.currency, dateOfBirth: S.players.dateOfBirth, hidden: S.players.hidden, clubSuspended: S.clubs.suspended })
    .from(S.players).innerJoin(S.clubs, eq(S.clubs.id, S.players.clubId)).where(eq(S.players.id, id));
  return p && sponsorCanSeePlayer(p) ? { kind, ...p } : null;
}

/** Tournaments and competition editions brands can find, newest first, with how many active packages each sells. */
export async function sponsorableEvents(q?: string) {
  const db = await getDb();
  const like = q ? `%${q}%` : null;
  const tournaments = await db.select({ id: S.tournaments.id, name: S.tournaments.name, sub: S.clubs.name, location: S.tournaments.location, startsOn: S.tournaments.startsOn,
    packages: sql<number>`(select count(*)::int from sponsorship_packages p where p.tournament_id = ${S.tournaments.id} and p.active)` })
    .from(S.tournaments).innerJoin(S.clubs, eq(S.clubs.id, S.tournaments.organiserId))
    .where(and(inArray(S.tournaments.status, LIVE_TOURNAMENT), eq(S.clubs.suspended, false), ...(like ? [or(ilike(S.tournaments.name, like), ilike(S.clubs.name, like))!] : [])))
    .orderBy(desc(S.tournaments.createdAt)).limit(40);
  const editions = await db.select({ id: S.competitionSeasons.id, comp: S.competitions.name, season: S.seasons.name, sub: S.organizations.name, country: S.organizations.country,
    packages: sql<number>`(select count(*)::int from sponsorship_packages p where p.competition_season_id = ${S.competitionSeasons.id} and p.active)` })
    .from(S.competitionSeasons).innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId)).innerJoin(S.seasons, eq(S.seasons.id, S.competitionSeasons.seasonId))
    .innerJoin(S.organizations, eq(S.organizations.id, S.competitions.organizationId))
    .where(and(inArray(S.competitionSeasons.status, LIVE_EDITION), eq(S.organizations.suspended, false), ...(like ? [or(ilike(S.competitions.name, like), ilike(S.organizations.name, like))!] : [])))
    .orderBy(desc(S.competitionSeasons.createdAt)).limit(40);
  return [
    ...tournaments.map((t) => ({ kind: "tournament" as const, id: t.id, name: t.name, sub: `Tournament by ${t.sub}`, where: [t.location, t.startsOn].filter(Boolean).join(" · "), packages: t.packages })),
    ...editions.map((e) => ({ kind: "competition" as const, id: e.id, name: `${e.comp} ${e.season}`, sub: e.sub, where: e.country ?? "", packages: e.packages })),
  ];
}

/* ------------------------------------------------------------------ offers */

const offerCols = {
  o: S.sponsorshipOffers, brandName: S.brands.name, brandSlug: S.brands.slug, brandIndustry: S.brands.industry, brandEmail: S.brands.contactEmail, brandLogo: S.brands.logoKey, brandVerified: sql<boolean>`${S.brands.verifyStatus} = 'verified'`,
  clubName: sql<string | null>`(select name from clubs where id = ${S.sponsorshipOffers.clubId})`,
  playerName: sql<string | null>`(select name from players where id = ${S.sponsorshipOffers.playerId})`,
  playerClub: sql<string | null>`(select c.name from players p join clubs c on c.id = p.club_id where p.id = ${S.sponsorshipOffers.playerId})`,
  eventName: sql<string | null>`coalesce((select name from tournaments where id = ${S.sponsorshipOffers.tournamentId}), (select c.name || ' ' || s.name from competition_seasons cs join competitions c on c.id = cs.competition_id join seasons s on s.id = cs.season_id where cs.id = ${S.sponsorshipOffers.competitionSeasonId}))`,
  eventOrganiser: sql<string | null>`coalesce((select c.name from tournaments t join clubs c on c.id = t.organiser_id where t.id = ${S.sponsorshipOffers.tournamentId}), (select o.name from competition_seasons cs join competitions c on c.id = cs.competition_id join organizations o on o.id = c.organization_id where cs.id = ${S.sponsorshipOffers.competitionSeasonId}))`,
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
  // Events: tournaments the user's clubs organise, and editions of competitions run by an association where the user
  // is an admin, secretary or competitions officer.
  const tournaments = clubIds.length ? await db.select({ id: S.tournaments.id }).from(S.tournaments).where(inArray(S.tournaments.organiserId, clubIds)) : [];
  const editions = await db.selectDistinct({ id: S.competitionSeasons.id }).from(S.competitionSeasons)
    .innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
    .innerJoin(S.organizationMembers, eq(S.organizationMembers.organizationId, S.competitions.organizationId))
    .where(and(eq(S.organizationMembers.userId, userId), inArray(S.organizationMembers.role, ["admin", "secretary", "competitions"])));
  return { clubIds, playerIds: [...players, ...unclaimed].map((p) => p.id), tournamentIds: tournaments.map((t) => t.id), competitionSeasonIds: editions.map((e) => e.id) };
}

/** True when the scope covers an offer's or package's target. */
export function inScope(scope: Awaited<ReturnType<typeof recipientScope>>, o: { clubId: string | null; playerId: string | null; tournamentId: string | null; competitionSeasonId: string | null }) {
  return Boolean((o.clubId && scope.clubIds.includes(o.clubId)) || (o.playerId && scope.playerIds.includes(o.playerId))
    || (o.tournamentId && scope.tournamentIds.includes(o.tournamentId)) || (o.competitionSeasonId && scope.competitionSeasonIds.includes(o.competitionSeasonId)));
}

export async function receivedOffers(userId: string) {
  const { clubIds, playerIds, tournamentIds, competitionSeasonIds } = await recipientScope(userId);
  const parts = [
    ...(clubIds.length ? [inArray(S.sponsorshipOffers.clubId, clubIds)] : []), ...(playerIds.length ? [inArray(S.sponsorshipOffers.playerId, playerIds)] : []),
    ...(tournamentIds.length ? [inArray(S.sponsorshipOffers.tournamentId, tournamentIds)] : []), ...(competitionSeasonIds.length ? [inArray(S.sponsorshipOffers.competitionSeasonId, competitionSeasonIds)] : []),
  ];
  if (!parts.length) return [];
  const db = await getDb();
  const to = or(...parts);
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
  if (inScope(await recipientScope(user.id), offer.o)) return { offer, side: "recipient", userId: user.id };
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
