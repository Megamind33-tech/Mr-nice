import "server-only";
import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { after } from "next/server";
import { getDb, schema } from "@/db";
import { notifyFollowers } from "./notify";

const S = schema;

export { money, toCents } from "./money";

/**
 * Scheduled stories whose time has come become published, and followers are told, exactly once: the update only
 * returns a row to whichever request flips it. Runs whenever a club's stories are read, so no timer is needed.
 */
async function releaseDue(clubId: string) {
  const db = await getDb();
  const due = await db.update(S.posts).set({ status: "published" }).where(and(eq(S.posts.clubId, clubId), eq(S.posts.status, "scheduled"), sql`${S.posts.publishAt} <= now()`)).returning({ id: S.posts.id, title: S.posts.title, body: S.posts.body, excerpt: S.posts.excerpt });
  if (!due.length) return;
  const [c] = await db.select({ name: S.clubs.name, slug: S.clubs.slug }).from(S.clubs).where(eq(S.clubs.id, clubId));
  if (c) after(() => Promise.all(due.map((p) => notifyFollowers(clubId, { kind: "post", title: `${c.name}: ${p.title}`, body: (p.excerpt?.trim() || p.body).slice(0, 160), href: `/clubs/${c.slug}/news/${p.id}` }))));
}
/** A story fans may see: published, and not scheduled for later. */
const visiblePost = () => and(eq(S.posts.status, "published"), sql`(${S.posts.publishAt} is null or ${S.posts.publishAt} <= now())`);
/** Public stories newest first (by publish time); { all: true } also returns drafts and scheduled ones, for the club's own list. */
export async function getPosts(clubId: string, limit = 24, opts: { all?: boolean } = {}) {
  const db = await getDb();
  await releaseDue(clubId);
  return db.select().from(S.posts).where(opts.all ? eq(S.posts.clubId, clubId) : and(eq(S.posts.clubId, clubId), visiblePost()))
    .orderBy(desc(sql`coalesce(${S.posts.publishAt}, ${S.posts.createdAt})`)).limit(limit);
}
export async function getPost(clubId: string, id: string, opts: { all?: boolean } = {}) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const db = await getDb();
  await releaseDue(clubId);
  const [r] = await db.select().from(S.posts).where(opts.all ? and(eq(S.posts.clubId, clubId), eq(S.posts.id, id)) : and(eq(S.posts.clubId, clubId), eq(S.posts.id, id), visiblePost()));
  return r ?? null;
}
export async function getProducts(clubId: string, includeHidden = false) {
  const db = await getDb();
  return db.select().from(S.products).where(includeHidden ? eq(S.products.clubId, clubId) : and(eq(S.products.clubId, clubId), eq(S.products.active, true))).orderBy(desc(S.products.createdAt));
}
export async function getProduct(clubId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const db = await getDb();
  const [r] = await db.select().from(S.products).where(and(eq(S.products.clubId, clubId), eq(S.products.id, id), eq(S.products.active, true)));
  return r ?? null;
}
export async function getTicketEvents(clubId: string, includePast = false) {
  const db = await getDb();
  const cond = includePast ? eq(S.ticketEvents.clubId, clubId) : and(eq(S.ticketEvents.clubId, clubId), eq(S.ticketEvents.active, true), eq(S.ticketEvents.status, "published"), gte(S.ticketEvents.startsAt, new Date(Date.now() - 864e5)));
  const rows = await db.select().from(S.ticketEvents).where(cond).orderBy(asc(S.ticketEvents.startsAt));
  const sold = await db.select({ id: S.orders.itemId, n: sql<number>`coalesce(sum(${S.orders.quantity}),0)::int` }).from(S.orders)
    .where(and(eq(S.orders.clubId, clubId), eq(S.orders.kind, "ticket"), sql`${S.orders.status} <> 'cancelled'`)).groupBy(S.orders.itemId);
  const m = new Map(sold.map((s) => [s.id, s.n]));
  return rows.map((e) => ({ ...e, sold: m.get(e.id) ?? 0, soldOut: e.capacity != null && (m.get(e.id) ?? 0) >= e.capacity }));
}
export async function getTicketEvent(clubId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  return (await getTicketEvents(clubId)).find((e) => e.id === id) ?? null;
}
export async function getCampaigns(clubId: string, includeHidden = false) {
  const db = await getDb();
  const rows = await db.select().from(S.campaigns).where(includeHidden ? eq(S.campaigns.clubId, clubId) : and(eq(S.campaigns.clubId, clubId), eq(S.campaigns.active, true))).orderBy(desc(S.campaigns.createdAt));
  const raised = await db.select({ id: S.orders.itemId, n: sql<number>`coalesce(sum(${S.orders.amountCents}),0)::int` }).from(S.orders)
    .where(and(eq(S.orders.clubId, clubId), eq(S.orders.kind, "donation"), inArray(S.orders.status, ["paid", "fulfilled"]))).groupBy(S.orders.itemId);
  const m = new Map(raised.map((r) => [r.id, r.n]));
  const ids = rows.map((r) => r.id);
  const [ms, ups] = ids.length ? await Promise.all([
    db.select().from(S.campaignMilestones).where(inArray(S.campaignMilestones.campaignId, ids)),
    db.select().from(S.campaignUpdates).where(inArray(S.campaignUpdates.campaignId, ids)).orderBy(desc(S.campaignUpdates.createdAt)),
  ]) : [[], []];
  return rows.map((c) => {
    const mine = ups.filter((u) => u.campaignId === c.id);
    return { ...c, raisedCents: m.get(c.id) ?? 0, milestones: ms.filter((x) => x.campaignId === c.id), updates: mine,
      spentCents: mine.reduce((n, u) => n + (u.kind === "spend" ? u.amountCents ?? 0 : 0), 0) };
  });
}
export async function getSponsors(clubId: string) {
  const db = await getDb();
  return db.select().from(S.sponsors).where(eq(S.sponsors.clubId, clubId)).orderBy(asc(S.sponsors.createdAt));
}
export async function getOrders(clubId: string, limit = 100) {
  const db = await getDb();
  return db.select().from(S.orders).where(eq(S.orders.clubId, clubId)).orderBy(desc(S.orders.createdAt)).limit(limit);
}
export async function getOrder(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const db = await getDb();
  const [r] = await db.select().from(S.orders).where(eq(S.orders.id, id));
  return r ?? null;
}

export type Social = { facebook?: string; instagram?: string; x?: string; youtube?: string; tiktok?: string; whatsapp?: string };
export function parseSocial(raw: string | null): Social { try { return raw ? (JSON.parse(raw) as Social) : {}; } catch { return {}; } }

export async function getLive(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const db = await getDb();
  const [r] = await db.select({ m: S.liveMatches, clubName: S.clubs.name, clubSlug: S.clubs.slug, accent: S.clubs.accent, logoKey: S.clubs.logoKey })
    .from(S.liveMatches).innerJoin(S.clubs, eq(S.clubs.id, S.liveMatches.clubId)).where(and(eq(S.liveMatches.id, id), eq(S.clubs.suspended, false)));
  return r ?? null;
}
export async function getLiveEvents(liveId: string) {
  const db = await getDb();
  return db.select().from(S.liveEvents).where(eq(S.liveEvents.liveId, liveId)).orderBy(desc(S.liveEvents.createdAt));
}
export async function getLiveFeed(status: "live" | "scheduled" | "ended", limit = 12, clubId?: string) {
  const db = await getDb();
  const cond = and(eq(S.liveMatches.status, status), eq(S.clubs.suspended, false), clubId ? eq(S.liveMatches.clubId, clubId) : undefined);
  return db.select({ m: S.liveMatches, clubName: S.clubs.name, clubSlug: S.clubs.slug, accent: S.clubs.accent, logoKey: S.clubs.logoKey })
    .from(S.liveMatches).innerJoin(S.clubs, eq(S.clubs.id, S.liveMatches.clubId)).where(cond)
    .orderBy(status === "scheduled" ? asc(S.liveMatches.startsAt) : desc(S.liveMatches.startsAt)).limit(limit);
}
/** The club's association fixtures that are not yet official, to attach a live match to. */
export type OpenFixture = { id: string; kickoffAt: string | Date | null; competition: string; edition: string; stage: string | null; round: number; venue: string | null;
  home: string; away: string; homeClubId: string; awayClubId: string; homeAccent: string; awayAccent: string; homeLogo: string | null; awayLogo: string | null };
export async function getClubOpenFixtures(clubId: string) {
  const db = await getDb();
  const res = await db.execute(sql`select f.id, f.kickoff_at as "kickoffAt", c.name as competition, cs.id as edition, f.stage, f.round, f.venue,
      hc.name as home, ac.name as away, hc.id as "homeClubId", ac.id as "awayClubId", hc.accent as "homeAccent", ac.accent as "awayAccent", hc.logo_key as "homeLogo", ac.logo_key as "awayLogo"
    from fixtures f join competition_seasons cs on cs.id = f.competition_season_id join competitions c on c.id = cs.competition_id
      join teams ht on ht.id = f.home_team_id join clubs hc on hc.id = ht.club_id
      join teams at2 on at2.id = f.away_team_id join clubs ac on ac.id = at2.club_id
    where f.confirmed_at is null and ${clubId} in (hc.id, ac.id)
    order by f.kickoff_at nulls last, f.round limit 40`);
  return ((Array.isArray(res) ? res : (res as unknown as { rows: unknown[] }).rows) as OpenFixture[]);
}

export async function getClubLiveList(clubId: string) {
  const db = await getDb();
  return db.select().from(S.liveMatches).where(eq(S.liveMatches.clubId, clubId)).orderBy(desc(S.liveMatches.startsAt)).limit(30);
}

export async function getTournaments() {
  const db = await getDb();
  const rows = await db.select({ t: S.tournaments, org: S.clubs.name, orgSlug: S.clubs.slug, teams: sql<number>`(select count(*)::int from tournament_entries e where e.tournament_id = ${S.tournaments.id} and e.status <> 'rejected')` })
    .from(S.tournaments).innerJoin(S.clubs, eq(S.clubs.id, S.tournaments.organiserId)).where(eq(S.clubs.suspended, false)).orderBy(desc(S.tournaments.createdAt)).limit(60);
  return rows;
}
export async function getTournament(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const db = await getDb();
  const [t] = await db.select().from(S.tournaments).where(eq(S.tournaments.id, id));
  if (!t) return null;
  const entries = await db.select({ e: S.tournamentEntries, name: S.clubs.name, slug: S.clubs.slug, accent: S.clubs.accent, logoKey: S.clubs.logoKey })
    .from(S.tournamentEntries).innerJoin(S.clubs, eq(S.clubs.id, S.tournamentEntries.clubId)).where(eq(S.tournamentEntries.tournamentId, id)).orderBy(asc(S.tournamentEntries.createdAt));
  const matches = await db.select().from(S.tournamentMatches).where(eq(S.tournamentMatches.tournamentId, id)).orderBy(asc(S.tournamentMatches.round), asc(S.tournamentMatches.slot));
  const [org] = await db.select({ name: S.clubs.name, slug: S.clubs.slug }).from(S.clubs).where(eq(S.clubs.id, t.organiserId));
  return { t, entries, matches, org };
}
