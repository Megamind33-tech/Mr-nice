import "server-only";
import { and, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb, schema } from "@/db";

const { matchVideos: mv, matches: m, clubs: c } = schema;

export type LibVideo = {
  id: string; matchId: string; storageKey: string; mime: string; sourceHeight: number | null; title: string | null; description: string | null;
  durationSec: number | null; thumbKey: string | null; views: number; createdAt: Date; priceMinor: number | null;
  clubId: string; clubName: string; clubSlug: string; clubAccent: string; clubLogo: string | null;
  opponent: string; goalsFor: number; goalsAgainst: number; playedOn: string; competition: string | null; venue: string | null; status: string;
};

/** Public means: not taken down, club not suspended, and footage with minors only with guardian consent. */
const visible = and(eq(mv.hidden, false), eq(c.suspended, false), or(eq(m.involvesMinors, false), eq(m.guardianConsentVideo, true)))!;

const cols = {
  id: mv.id, matchId: mv.matchId, storageKey: mv.storageKey, mime: mv.mime, sourceHeight: mv.sourceHeight, title: mv.title, description: mv.description, durationSec: mv.durationSec,
  thumbKey: mv.thumbKey, views: mv.views, createdAt: mv.createdAt, priceMinor: mv.priceMinor,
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

// ---------- Engagement: renditions, chapters, likes, comments, subscriptions ----------
const { videoRenditions: vr, videoChapters: vc, videoComments: vm, videoLikes: vl, commentLikes: cl, clubSubscriptions: cs, users: u } = schema;

export async function getPlayback(videoId: string) {
  const db = await getDb();
  const [renditions, chapters] = await Promise.all([
    db.select({ key: vr.storageKey, height: vr.height, mime: vr.mime }).from(vr).where(eq(vr.videoId, videoId)).orderBy(vr.height),
    db.select({ id: vc.id, atSec: vc.atSec, label: vc.label }).from(vc).where(eq(vc.videoId, videoId)).orderBy(vc.atSec),
  ]);
  return { renditions, chapters };
}

export async function getLikes(videoId: string, userId?: string) {
  const db = await getDb();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(vl).where(eq(vl.videoId, videoId));
  const liked = userId ? (await db.select({ id: vl.id }).from(vl).where(and(eq(vl.videoId, videoId), eq(vl.userId, userId)))).length > 0 : false;
  return { count: n, liked };
}

export async function getSubscription(clubId: string, userId?: string) {
  const db = await getDb();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(cs).where(eq(cs.clubId, clubId));
  const subscribed = userId ? (await db.select({ id: cs.id }).from(cs).where(and(eq(cs.clubId, clubId), eq(cs.userId, userId)))).length > 0 : false;
  return { count: n, subscribed };
}

export type LibComment = { id: string; parentId: string | null; body: string; createdAt: Date; userId: string; clubName: string; clubSlug: string; clubAccent: string; clubLogo: string | null; likes: number; liked: boolean; replies: LibComment[] };
/** Top-level comments with their replies (one level), each with like counts. Newest first, or most liked first. */
export async function getComments(videoId: string, o: { userId?: string; sort?: "new" | "top" } = {}): Promise<LibComment[]> {
  const db = await getDb();
  const rows = await db.select({ id: vm.id, parentId: vm.parentId, body: vm.body, createdAt: vm.createdAt, userId: vm.userId, clubName: c.name, clubSlug: c.slug, clubAccent: c.accent, clubLogo: c.logoKey })
    .from(vm).innerJoin(u, eq(u.id, vm.userId)).innerJoin(c, eq(c.ownerId, u.id))
    .where(and(eq(vm.videoId, videoId), eq(vm.hidden, false), eq(c.suspended, false))).orderBy(desc(vm.createdAt)).limit(400);
  const ids = rows.map((r) => r.id);
  const counts = new Map<string, number>(); const mine = new Set<string>();
  if (ids.length) {
    for (const r of await db.select({ id: cl.commentId, n: sql<number>`count(*)::int` }).from(cl).where(inArray(cl.commentId, ids)).groupBy(cl.commentId)) counts.set(r.id, r.n);
    if (o.userId) for (const r of await db.select({ id: cl.commentId }).from(cl).where(and(inArray(cl.commentId, ids), eq(cl.userId, o.userId)))) mine.add(r.id);
  }
  const all: LibComment[] = rows.map((r) => ({ ...r, likes: counts.get(r.id) ?? 0, liked: mine.has(r.id), replies: [] }));
  const byId = new Map(all.map((x) => [x.id, x]));
  const top: LibComment[] = [];
  for (const x of all) { const p = x.parentId ? byId.get(x.parentId) : null; if (p) p.replies.push(x); else if (!x.parentId) top.push(x); }
  for (const t of top) t.replies.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()); // replies read oldest first
  if (o.sort === "top") top.sort((a, b) => b.likes - a.likes || b.createdAt.getTime() - a.createdAt.getTime());
  return top;
}
export async function countComments(videoId: string) {
  const db = await getDb();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(vm).where(and(eq(vm.videoId, videoId), eq(vm.hidden, false)));
  return n;
}

/** Latest public videos from the channels an account follows. */
export async function listSubscribedVideos(userId: string, limit = 48): Promise<LibVideo[]> {
  const db = await getDb();
  const rows = await base(db).innerJoin(cs, eq(cs.clubId, c.id)).where(and(visible, eq(cs.userId, userId))).orderBy(desc(m.playedOn), desc(mv.createdAt)).limit(limit);
  return rows as LibVideo[];
}
export async function listSubscriptions(userId: string) {
  const db = await getDb();
  return db.select({ id: c.id, name: c.name, slug: c.slug, accent: c.accent, logoKey: c.logoKey }).from(cs).innerJoin(c, eq(c.id, cs.clubId)).where(and(eq(cs.userId, userId), eq(c.suspended, false))).orderBy(c.name);
}
