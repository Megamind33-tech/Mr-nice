import "server-only";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { ALL_AREAS, areasFor, hasStudio, seatLabel, type ClubArea } from "@/lib/club-access";

export const STAFF_ROLES = {
  admin: "Admin: runs everything in the studio",
  finance: "Treasurer: pays player bonuses and club payouts, answers sponsorship offers; cannot change where money is paid",
  media: "Media: match videos, news and match day live",
  coach: "Coach: squad, player development, results and match day live",
  team_manager: "Team manager: squad, results, match day, leagues and cups, and the gate",
  secretary: "Secretary: squad, leagues and cups, news, ticket design and sales, and the gate",
  gate: "Gate: checks tickets at the entrance",
} as const;
export type StaffRole = keyof typeof STAFF_ROLES;

/** The club this user runs: the one they own, or one where they are an admin. Owners come first. */
export async function clubForUser(userId: string) {
  const db = await getDb();
  const [owned] = await db.select().from(S.clubs).where(eq(S.clubs.ownerId, userId)).limit(1);
  if (owned) return { club: owned, role: "owner" as const };
  const [staffed] = await db.select({ club: S.clubs }).from(S.clubs)
    .innerJoin(S.clubStaff, and(eq(S.clubStaff.clubId, S.clubs.id), eq(S.clubStaff.userId, userId), eq(S.clubStaff.role, "admin")))
    .orderBy(S.clubStaff.createdAt).limit(1);
  return staffed ? { club: staffed.club, role: "admin" as const } : null;
}

/**
 * The user's seat in a club's studio: which club, which roles and which areas of it they may use.
 * Owner and club admins hold every area. Other staff hold only what their roles cover (see club-access.ts), so a
 * coach works in the club's own workspace instead of being sent to another part of the network.
 * Null when the user has no studio seat (no club, or only treasurer or gate duties, which have their own screens).
 */
export async function clubSeat(userId: string): Promise<{ club: typeof S.clubs.$inferSelect; roles: string[]; areas: ClubArea[]; full: boolean; label: string } | null> {
  const full = await clubForUser(userId);
  if (full) return { club: full.club, roles: [full.role], areas: [...ALL_AREAS], full: true, label: seatLabel([full.role]) };
  const db = await getDb();
  const rows = await db.select({ club: S.clubs, role: S.clubStaff.role }).from(S.clubStaff).innerJoin(S.clubs, eq(S.clubs.id, S.clubStaff.clubId))
    .where(and(eq(S.clubStaff.userId, userId), eq(S.clubs.suspended, false))).orderBy(S.clubStaff.createdAt);
  // One club at a time: the first club that gives this person a studio seat.
  for (const r of rows) {
    const roles = rows.filter((x) => x.club.id === r.club.id).map((x) => x.role);
    const areas = areasFor(roles);
    if (hasStudio(areas)) return { club: r.club, roles, areas, full: false, label: seatLabel(roles) };
  }
  return null;
}

export type ClubSeat = NonNullable<Awaited<ReturnType<typeof clubSeat>>>;

/** The club this user may work on in one area (or in any of several), or null. For API routes, which cannot redirect. */
export async function clubForArea(userId: string, ...areas: ClubArea[]) {
  const seat = await clubSeat(userId);
  return seat && areas.some((a) => seat.areas.includes(a)) ? seat.club : null;
}

/**
 * The club whose money this user handles: owner or admin (full), or the club-wide treasurer (finance role).
 * Treasurers pay bonuses and request payouts but never change payout accounts: whoever moves money cannot redirect it.
 */
export async function clubForTreasurer(userId: string) {
  const full = await clubForUser(userId);
  if (full) return full;
  const db = await getDb();
  const [t] = await db.select({ club: S.clubs }).from(S.clubs)
    .innerJoin(S.clubStaff, and(eq(S.clubStaff.clubId, S.clubs.id), eq(S.clubStaff.userId, userId), eq(S.clubStaff.role, "finance"), sql`${S.clubStaff.teamId} is null`))
    .where(eq(S.clubs.suspended, false)).orderBy(S.clubStaff.createdAt).limit(1);
  return t ? { club: t.club, role: "finance" as const } : null;
}

/** What needs attention, for the sidebar badges and the overview. */
export async function studioCounts(clubId: string) {
  const db = await getDb();
  const [r] = await db.select({
    awaiting: sql<number>`(select count(*)::int from matches m where m.opponent_club_id = ${clubId} and m.status = 'unverified')`,
    disputed: sql<number>`(select count(*)::int from matches m where m.club_id = ${clubId} and m.status = 'disputed')`,
    orders: sql<number>`(select count(*)::int from orders o where o.club_id = ${clubId} and o.status = 'requested')`,
    offers: sql<number>`(select count(*)::int from sponsorship_offers s where (s.club_id = ${clubId} or s.player_id in (select id from players where club_id = ${clubId} and user_id is null)) and s.status = 'sent' and s.origin = 'brand')`,
    enquiries: sql<number>`(select count(*)::int from inquiries i where i.to_club_id = ${clubId} and i.created_at > now() - interval '30 days')`,
    followers: sql<number>`(select count(*)::int from club_subscriptions s where s.club_id = ${clubId})`,
    videoViews: sql<number>`(select coalesce(sum(v.views),0)::int from match_videos v join matches m on m.id = v.match_id where m.club_id = ${clubId} and not v.hidden)`,
    clipViews: sql<number>`(select coalesce(sum(c.views),0)::int from clips c where c.club_id = ${clubId} and not c.hidden)`,
    squad: sql<number>`(select count(*)::int from players p where p.club_id = ${clubId})`,
    needConsent: sql<number>`(select count(*)::int from players p where p.club_id = ${clubId} and not p.guardian_consent and p.date_of_birth > current_date - interval '18 years')`,
    upcomingTickets: sql<number>`(select count(*)::int from ticket_events t where t.club_id = ${clubId} and t.starts_at > now())`,
    quotes: sql<number>`(select count(*)::int from quote_requests q join club_needs n on n.id = q.need_id where n.club_id = ${clubId} and n.status = 'open' and q.status = 'quoted')`,
    kitReady: sql<number>`(select count(*)::int from kit_orders k where k.club_id = ${clubId} and k.status in ('quoted','ready','declined'))`,
    transfers: sql<number>`(select count(*)::int from transfer_offers t where t.expires_at > now() and ((t.status = 'negotiating' and ((t.turn = 'seller' and t.seller_club_id = ${clubId}) or (t.turn = 'buyer' and t.buyer_club_id = ${clubId}))) or (t.status = 'agreed' and t.seller_club_id = ${clubId} and t.player_consent_at is null and exists (select 1 from players p where p.id = t.player_id and p.user_id is null)) or (t.status = 'agreed' and t.buyer_club_id = ${clubId} and t.player_consent_at is not null)))`,
    agentRequests: sql<number>`(select count(*)::int from representations r join players p on p.id = r.player_id where p.club_id = ${clubId} and r.status = 'requested' and (p.user_id is null or (r.player_consent_at is not null and p.date_of_birth > current_date - interval '18 years')))`,
  }).from(sql`(select 1) as one`);
  return r;
}

/** Money in: paid and fulfilled orders by kind, and live or completed sponsorships, per currency. Plus the last 6 months. */
export async function clubEarnings(clubId: string) {
  const db = await getDb();
  const paid = inArray(S.orders.status, ["paid", "fulfilled"]);
  const [byKind, byMonth, sponsor, pending] = await Promise.all([
    db.select({ kind: S.orders.kind, currency: S.orders.currency, cents: sql<number>`sum(${S.orders.amountCents})::bigint`, n: sql<number>`count(*)::int` })
      .from(S.orders).where(and(eq(S.orders.clubId, clubId), paid)).groupBy(S.orders.kind, S.orders.currency),
    db.select({ month: sql<string>`to_char(date_trunc('month', ${S.orders.createdAt}), 'YYYY-MM')`, currency: S.orders.currency, cents: sql<number>`sum(${S.orders.amountCents})::bigint` })
      .from(S.orders).where(and(eq(S.orders.clubId, clubId), paid, sql`${S.orders.createdAt} > date_trunc('month', now()) - interval '5 months'`))
      .groupBy(sql`1`, S.orders.currency),
    db.select({ currency: S.sponsorshipOffers.currency, cents: sql<number>`sum(${S.sponsorshipOffers.amountCents})::bigint`, n: sql<number>`count(*)::int` })
      .from(S.sponsorshipOffers).where(and(eq(S.sponsorshipOffers.clubId, clubId), inArray(S.sponsorshipOffers.status, ["accepted", "completed"]))).groupBy(S.sponsorshipOffers.currency),
    db.select({ currency: S.orders.currency, cents: sql<number>`sum(${S.orders.amountCents})::bigint`, n: sql<number>`count(*)::int` })
      .from(S.orders).where(and(eq(S.orders.clubId, clubId), eq(S.orders.status, "requested"))).groupBy(S.orders.currency),
  ]);
  const num = <T extends { cents: number }>(rows: T[]) => rows.map((r) => ({ ...r, cents: Number(r.cents) }));
  return { byKind: num(byKind), byMonth: num(byMonth), sponsor: num(sponsor), pending: num(pending) };
}

export async function clubStaffList(clubId: string) {
  const db = await getDb();
  return db.select({ userId: S.users.id, email: S.users.email, role: S.clubStaff.role, since: S.clubStaff.createdAt })
    .from(S.clubStaff).innerJoin(S.users, eq(S.users.id, S.clubStaff.userId))
    .where(and(eq(S.clubStaff.clubId, clubId), sql`${S.clubStaff.teamId} is null`)).orderBy(S.clubStaff.createdAt);
}

export async function clubClips(clubId: string, limit = 50) {
  const db = await getDb();
  return db.select({ id: S.clips.id, caption: S.clips.caption, views: S.clips.views, likes: S.clips.likes, completions: S.clips.completions, hidden: S.clips.hidden, createdAt: S.clips.createdAt, videoId: S.clips.videoId, startSec: S.clips.startSec, endSec: S.clips.endSec })
    .from(S.clips).where(eq(S.clips.clubId, clubId)).orderBy(desc(S.clips.createdAt)).limit(limit);
}

export async function clubVideos(clubId: string, limit = 50) {
  const db = await getDb();
  return db.select({ id: S.matchVideos.id, title: S.matchVideos.title, views: S.matchVideos.views, hidden: S.matchVideos.hidden, processing: S.matchVideos.processing, durationSec: S.matchVideos.durationSec, createdAt: S.matchVideos.createdAt, priceMinor: S.matchVideos.priceMinor,
    sales: sql<number>`(select count(*)::int from video_purchases vp where vp.video_id = ${S.matchVideos.id} and vp.status = 'paid')`,
    opponent: S.matches.opponentName, playedOn: S.matches.playedOn, goalsFor: S.matches.goalsFor, goalsAgainst: S.matches.goalsAgainst, matchId: S.matches.id,
    clips: sql<number>`(select count(*)::int from clips c where c.video_id = ${S.matchVideos.id})` })
    .from(S.matchVideos).innerJoin(S.matches, eq(S.matches.id, S.matchVideos.matchId)).where(eq(S.matches.clubId, clubId)).orderBy(desc(S.matchVideos.createdAt)).limit(limit);
}

/** Whose training numbers a user may see at this club: everyone's, or only players registered to these teams. */
export async function trainingScope(userId: string, clubId: string): Promise<{ all: true } | { all: false; teamIds: string[] }> {
  const db = await getDb();
  const club = await db.select({ owner: S.clubs.ownerId }).from(S.clubs).where(eq(S.clubs.id, clubId)).limit(1);
  if (club[0]?.owner === userId) return { all: true };
  const rows = await db.select({ role: S.clubStaff.role, teamId: S.clubStaff.teamId }).from(S.clubStaff)
    .where(and(eq(S.clubStaff.userId, userId), eq(S.clubStaff.clubId, clubId)));
  const squad = rows.filter((r) => areasFor([r.role]).includes("squad"));
  if (squad.some((r) => r.teamId === null)) return { all: true };
  return { all: false, teamIds: squad.map((r) => r.teamId!).filter(Boolean) };
}

/** Whether this user may see the club's private training numbers for one player. */
export async function mayViewTraining(userId: string, clubId: string, playerId: string): Promise<boolean> {
  const sc = await trainingScope(userId, clubId);
  if (sc.all) return true;
  if (!sc.teamIds.length) return false;
  const db = await getDb();
  const reg = await db.select({ id: S.playerRegistrations.id }).from(S.playerRegistrations)
    .where(and(eq(S.playerRegistrations.playerId, playerId), inArray(S.playerRegistrations.teamId, sc.teamIds), inArray(S.playerRegistrations.status, ["pending", "approved"]))).limit(1);
  return reg.length > 0;
}
