import "server-only";
import { cache } from "react";
import { and, asc, eq, gte, inArray, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { getClubMatches, getClubNames, getPublicSquad } from "@/lib/data";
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

/** Everything the data sections of a page may show, loaded once. */
export async function loadSiteData(clubId: string): Promise<SiteData> {
  const [posts, events, res, products, squad, sponsors, campaigns, clubEvents] = await Promise.all([
    getPosts(clubId, 12), getTicketEvents(clubId), results(clubId), getProducts(clubId), getPublicSquad(clubId), getSponsors(clubId), getCampaigns(clubId), getClubEvents(clubId, { limit: 12 }),
  ]);
  return {
    posts, events, results: res, products,
    squad: squad.filter((p) => p.team === "first").map((p) => ({ id: p.id, name: p.name, position: p.position, shirtNumber: p.shirtNumber, photoKey: p.photoKey })),
    sponsors, campaign: campaigns[0] ?? null,
    clubEvents: clubEvents.map((e) => ({ id: e.id, title: e.title, kind: e.kind, startsAt: e.startsAt, venue: e.venue, imageKey: e.imageKey, capacity: e.capacity, going: e.going, rsvpOpen: e.rsvpOpen })),
  };
}
