import "server-only";
import { cache } from "react";
import { and, asc, eq, gte, inArray, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { getClubMatches, getClubNames, getPublicSquad } from "@/lib/data";
import { standWall } from "@/lib/stand-server";
import { getCampaigns, getPosts, getProducts, getSponsors, getTicketEvents } from "@/lib/site-data";
import type { SiteData } from "@/components/club-site/sections";
import { normalizeDoc, type SiteDoc } from "./spec";

/** The site fans see: published by the club in the builder, or null (the club still uses a classic look). */
export const loadPublishedDoc = cache(async (clubId: string): Promise<SiteDoc | null> => {
  const [r] = await (await getDb()).select({ published: S.clubSites.published }).from(S.clubSites).where(eq(S.clubSites.clubId, clubId));
  return r?.published ? normalizeDoc(r.published) : null;
});
export async function loadSiteRow(clubId: string) {
  const [r] = await (await getDb()).select().from(S.clubSites).where(eq(S.clubSites.clubId, clubId));
  return r ?? null;
}

/** Upcoming club events with how many people are going. */
export async function getClubEvents(clubId: string, opts: { includePast?: boolean; limit?: number } = {}) {
  const db = await getDb();
  const rows = await db.select().from(S.clubEvents).where(opts.includePast ? eq(S.clubEvents.clubId, clubId) : and(eq(S.clubEvents.clubId, clubId), gte(S.clubEvents.startsAt, new Date(Date.now() - 6 * 36e5)))).orderBy(asc(S.clubEvents.startsAt)).limit(opts.limit ?? 50);
  if (!rows.length) return [];
  const going = await db.select({ id: S.clubEventRsvps.eventId, n: sql<number>`coalesce(sum(${S.clubEventRsvps.guests}),0)::int` }).from(S.clubEventRsvps).where(inArray(S.clubEventRsvps.eventId, rows.map((r) => r.id))).groupBy(S.clubEventRsvps.eventId);
  const m = new Map(going.map((g) => [g.id, g.n]));
  return rows.map((e) => ({ ...e, going: m.get(e.id) ?? 0 }));
}

async function results(clubId: string) {
  const raw = (await getClubMatches(clubId, 12)).filter((m) => m.status !== "disputed");
  const names = await getClubNames([...new Set(raw.flatMap((m) => [m.clubId, m.opponentClubId]).filter(Boolean) as string[])]);
  return raw.map((m) => {
    const mine = m.clubId === clubId;
    const opponent = mine ? ((m.opponentClubId ? names.get(m.opponentClubId)?.name : null) ?? m.opponentName) : (names.get(m.clubId)?.name ?? "Opponent");
    return { id: m.id, date: m.playedOn, opponent, ours: mine ? m.goalsFor : m.goalsAgainst, theirs: mine ? m.goalsAgainst : m.goalsFor, confirmed: m.status === "confirmed" };
  });
}

/** Coaches and team managers, named only by the display name they chose (never an email). */
async function loadBench(clubId: string) {
  const db = await getDb();
  const rows = await db.select({ id: S.users.id, name: S.users.displayName, role: S.clubStaff.role, team: S.teams.name })
    .from(S.clubStaff).innerJoin(S.users, eq(S.users.id, S.clubStaff.userId)).leftJoin(S.teams, eq(S.teams.id, S.clubStaff.teamId))
    .where(and(eq(S.clubStaff.clubId, clubId), inArray(S.clubStaff.role, ["coach", "team_manager", "media"]))).orderBy(asc(S.clubStaff.createdAt)).limit(24);
  const order = { coach: 0, team_manager: 1, media: 2 } as Record<string, number>;
  return rows.map((r) => ({ id: `${r.id}-${r.role}-${r.team ?? ""}`, name: r.name?.trim() || null, role: r.role, team: r.team })).sort((a, b) => (order[a.role] ?? 9) - (order[b.role] ?? 9));
}
/** The club's latest fan-lounge messages, for the fan wall. */
async function loadChatter(clubId: string) {
  const db = await getDb();
  const rows = await db.select({ id: S.loungeMessages.id, body: S.loungeMessages.body, name: S.users.displayName, at: S.loungeMessages.createdAt })
    .from(S.loungeMessages).innerJoin(S.users, eq(S.users.id, S.loungeMessages.userId))
    .where(and(eq(S.loungeMessages.room, `club:${clubId}`), eq(S.loungeMessages.hidden, false))).orderBy(sql`${S.loungeMessages.createdAt} desc`).limit(12);
  return rows.map((r) => ({ id: r.id, body: r.body, name: r.name?.trim() || "A fan", at: r.at }));
}

/** Everything the data sections of a page may show, loaded once. */
export async function loadSiteData(clubId: string): Promise<SiteData> {
  const [posts, events, res, products, squad, sponsors, campaigns, clubEvents, bench, wall, chatter] = await Promise.all([
    getPosts(clubId, 12), getTicketEvents(clubId), results(clubId), getProducts(clubId), getPublicSquad(clubId), getSponsors(clubId), getCampaigns(clubId), getClubEvents(clubId, { limit: 12 }),
    loadBench(clubId), standWall(clubId, 80).catch(() => ({ total: 0, rows: [] as { no: number; name: string; since: Date | null }[] })), loadChatter(clubId),
  ]);
  return {
    posts, events, results: res, products,
    squad: squad.map((p) => ({ id: p.id, name: p.name, position: p.position, shirtNumber: p.shirtNumber, photoKey: p.photoKey, team: p.team, headline: p.headline ?? null })),
    bench, wall: { total: wall.total, rows: wall.rows.map((r) => ({ no: r.no, name: r.name })) }, chatter,
    sponsors, campaign: campaigns[0] ?? null,
    clubEvents: clubEvents.map((e) => ({ id: e.id, title: e.title, kind: e.kind, startsAt: e.startsAt, venue: e.venue, imageKey: e.imageKey, capacity: e.capacity, going: e.going, rsvpOpen: e.rsvpOpen })),
  };
}
