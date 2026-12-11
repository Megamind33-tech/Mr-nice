import "server-only";
import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb, schema } from "@/db";

const { matchVideos: mv, matches: m, clubs: c } = schema;

export type LibVideo = {
  id: string; matchId: string; storageKey: string; title: string | null; description: string | null;
  durationSec: number | null; thumbKey: string | null; views: number; createdAt: Date;
  clubId: string; clubName: string; clubSlug: string; clubAccent: string; clubLogo: string | null;
  opponent: string; goalsFor: number; goalsAgainst: number; playedOn: string; competition: string | null; venue: string | null; status: string;
};

/** Public means: not taken down, club not suspended, and footage with minors only with guardian consent. */
const visible = and(eq(mv.hidden, false), eq(c.suspended, false), or(eq(m.involvesMinors, false), eq(m.guardianConsentVideo, true)))!;

const cols = {
  id: mv.id, matchId: mv.matchId, storageKey: mv.storageKey, title: mv.title, description: mv.description, durationSec: mv.durationSec,
  thumbKey: mv.thumbKey, views: mv.views, createdAt: mv.createdAt,
  clubId: c.id, clubName: c.name, clubSlug: c.slug, clubAccent: c.accent, clubLogo: c.logoKey,
  opponent: m.opponentName, goalsFor: m.goalsFor, goalsAgainst: m.goalsAgainst, playedOn: m.playedOn, competition: m.competition, venue: m.venue, status: m.status,
};

type Db = Awaited<ReturnType<typeof getDb>>;
const base = (db: Db) => db.select(cols).from(mv).innerJoin(m, eq(m.id, mv.matchId)).innerJoin(c, eq(c.id, m.clubId));

export const videoTitle = (v: Pick<LibVideo, "title" | "clubName" | "opponent">) => v.title || `${v.clubName} vs ${v.opponent}`;

export async function listVideos(o: { q?: string; clubId?: string; sort?: "new" | "top"; limit?: number; offset?: number; excludeId?: string } = {}): Promise<LibVideo[]> {
  const where: SQL[] = [visible];
  if (o.clubId) where.push(eq(c.id, o.clubId));
  if (o.excludeId) where.push(sql`${mv.id} <> ${o.excludeId}`);
  if (o.q?.trim()) {
    const like = `%${o.q.trim().replace(/[%_\\]/g, "\\$&")}%`;
    where.push(or(ilike(mv.title, like), ilike(c.name, like), ilike(m.opponentName, like), ilike(m.competition, like), ilike(m.venue, like))!);
  }
  const rows = await base(await getDb()).where(and(...where)).orderBy(...(o.sort === "top" ? [desc(mv.views), desc(mv.createdAt)] : [desc(m.playedOn), desc(mv.createdAt)])).limit(o.limit ?? 24).offset(o.offset ?? 0);
  return rows as LibVideo[];
}

export async function getVideo(id: string): Promise<LibVideo | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [r] = await base(await getDb()).where(and(visible, eq(mv.id, id))).limit(1);
  return (r as LibVideo) ?? null;
}

export async function videosForMatch(matchId: string) {
  return (await base(await getDb()).where(and(visible, eq(mv.matchId, matchId))).orderBy(mv.createdAt)) as LibVideo[];
}

export async function clubBySlug(slug: string) {
  const db = await getDb();
  const [r] = await db.select().from(c).where(and(eq(c.slug, slug), eq(c.suspended, false)));
  return r ?? null;
}

export async function clubVideoStats(clubId: string) {
  const db = await getDb();
  const [r] = await db.select({ n: sql<number>`count(*)::int`, views: sql<number>`coalesce(sum(${mv.views}),0)::int` }).from(mv).innerJoin(m, eq(m.id, mv.matchId)).where(and(eq(m.clubId, clubId), eq(mv.hidden, false), or(eq(m.involvesMinors, false), eq(m.guardianConsentVideo, true))));
  return r;
}

export type LibMatch = {
  id: string; clubId: string; clubName: string; clubSlug: string; clubAccent: string; opponent: string; opponentClubName: string | null;
  goalsFor: number; goalsAgainst: number; playedOn: string; competition: string | null; venue: string | null; status: string; videoCount: number;
  thumb: { id: string; thumbKey: string | null; storageKey: string } | null;
};

export async function listMatches(o: { q?: string; clubId?: string; competition?: string; confirmed?: boolean; withVideo?: boolean; limit?: number; offset?: number } = {}) {
  const db = await getDb();
  const opp = alias(c, "opp");
  const vids = sql<number>`(select count(*)::int from ${mv} where ${mv.matchId} = ${m.id} and ${mv.hidden} = false and (${m.involvesMinors} = false or ${m.guardianConsentVideo} = true))`;
  const where: SQL[] = [eq(c.suspended, false)];
  if (o.clubId) where.push(or(eq(m.clubId, o.clubId), eq(m.opponentClubId, o.clubId))!);
  if (o.competition) where.push(eq(m.competition, o.competition));
  if (o.confirmed) where.push(eq(m.status, "confirmed"));
  if (o.withVideo) where.push(sql`${vids} > 0`);
  if (o.q?.trim()) {
    const like = `%${o.q.trim().replace(/[%_\\]/g, "\\$&")}%`;
    where.push(or(ilike(c.name, like), ilike(m.opponentName, like), ilike(m.competition, like), ilike(m.venue, like))!);
  }
  const rows = await db.select({
    id: m.id, clubId: c.id, clubName: c.name, clubSlug: c.slug, clubAccent: c.accent, opponent: m.opponentName, opponentClubName: opp.name,
    goalsFor: m.goalsFor, goalsAgainst: m.goalsAgainst, playedOn: m.playedOn, competition: m.competition, venue: m.venue, status: m.status, videoCount: vids,
  }).from(m).innerJoin(c, eq(c.id, m.clubId)).leftJoin(opp, eq(opp.id, m.opponentClubId)).where(and(...where)).orderBy(desc(m.playedOn), desc(m.createdAt)).limit(o.limit ?? 30).offset(o.offset ?? 0);
  // First public video of each match, used as its picture.
  const out: LibMatch[] = [];
  for (const r of rows) {
    const [v] = r.videoCount > 0 ? await videosForMatch(r.id) : [];
    out.push({ ...r, thumb: v ? { id: v.id, thumbKey: v.thumbKey, storageKey: v.storageKey } : null });
  }
  return out;
}

export async function listCompetitions() {
  const db = await getDb();
  const r = await db.selectDistinct({ c: m.competition }).from(m).where(sql`${m.competition} is not null and ${m.competition} <> ''`).orderBy(m.competition).limit(30);
  return r.map((x) => x.c!).filter(Boolean);
}
