import "server-only";
import { and, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { getDb, schema as S } from "@/db";

export type FeedClip = {
  id: string; videoId: string; storageKey: string; poster: string | null; startSec: number; endSec: number; caption: string;
  likes: number; views: number; createdAt: Date; isPublic: boolean; clubId: string; clubName: string; clubSlug: string; clubLogo: string | null; clubAccent: string;
  players: { id: string; name: string; photoKey: string | null }[]; liked: boolean; followsClub: boolean;
};

/**
 * Public means: clip not hidden; its video, match and club are public (as in the video library);
 * and no tagged player is hidden or under 18 without guardian consent.
 */
const publicClip = sql`${S.clips.hidden} = false and ${S.matchVideos.hidden} = false and ${S.clubs.suspended} = false
  and (${S.matches.involvesMinors} = false or ${S.matches.guardianConsentVideo} = true)
  and not exists (select 1 from ${S.clipPlayers} cp join ${S.players} p on p.id = cp.player_id
    where cp.clip_id = ${S.clips.id} and (p.hidden or (p.guardian_consent = false and p.date_of_birth > current_date - interval '18 years')))`;

/** Same formula as feedScore in src/lib/clip-rules.ts. */
const score = (userId: string | null) => sql<number>`(${S.clips.likes} * 3 + ${S.clips.completions} * 2 + ${S.clips.views} * 0.3 + 1
  + case when ${userId}::uuid is not null and (
      exists (select 1 from ${S.clubSubscriptions} s where s.club_id = ${S.clips.clubId} and s.user_id = ${userId}::uuid)
      or exists (select 1 from ${S.clipPlayers} cp join ${S.playerFollows} f on f.player_id = cp.player_id where cp.clip_id = ${S.clips.id} and f.user_id = ${userId}::uuid)
    ) then 20 else 0 end)
  / power(extract(epoch from (now() - ${S.clips.createdAt})) / 3600 + 2, 1.5)`;

async function hydrate(rows: Omit<FeedClip, "players" | "liked" | "followsClub">[], userId: string | null): Promise<FeedClip[]> {
  if (!rows.length) return [];
  const db = await getDb();
  const ids = rows.map((r) => r.id);
  const [tags, liked, follows] = await Promise.all([
    db.select({ clipId: S.clipPlayers.clipId, id: S.players.id, name: S.players.name, photoKey: S.players.photoKey }).from(S.clipPlayers)
      .innerJoin(S.players, eq(S.players.id, S.clipPlayers.playerId)).where(inArray(S.clipPlayers.clipId, ids)),
    userId ? db.select({ id: S.clipLikes.clipId }).from(S.clipLikes).where(and(eq(S.clipLikes.userId, userId), inArray(S.clipLikes.clipId, ids))) : [],
    userId ? db.select({ id: S.clubSubscriptions.clubId }).from(S.clubSubscriptions).where(and(eq(S.clubSubscriptions.userId, userId), inArray(S.clubSubscriptions.clubId, rows.map((r) => r.clubId)))) : [],
  ]);
  const likedSet = new Set(liked.map((l) => l.id)), followSet = new Set(follows.map((f) => f.id));
  return rows.map((r) => ({ ...r, players: tags.filter((t) => t.clipId === r.id).map(({ id, name, photoKey }) => ({ id, name, photoKey })), liked: likedSet.has(r.id), followsClub: followSet.has(r.clubId) }));
}

const cols = {
  id: S.clips.id, videoId: S.clips.videoId, storageKey: S.matchVideos.storageKey, poster: S.matchVideos.thumbKey, startSec: S.clips.startSec, endSec: S.clips.endSec,
  caption: S.clips.caption, likes: S.clips.likes, views: S.clips.views, createdAt: S.clips.createdAt,
  clubId: S.clubs.id, clubName: S.clubs.name, clubSlug: S.clubs.slug, clubLogo: S.clubs.logoKey, clubAccent: S.clubs.accent,
};

async function query(where: SQL[], order: SQL[], limit: number, all = false) {
  const db = await getDb();
  return db.select({ ...cols, isPublic: sql<boolean>`(${publicClip})` }).from(S.clips).innerJoin(S.matchVideos, eq(S.matchVideos.id, S.clips.videoId))
    .innerJoin(S.matches, eq(S.matches.id, S.matchVideos.matchId)).innerJoin(S.clubs, eq(S.clubs.id, S.clips.clubId))
    .where(and(...(all ? [] : [publicClip]), ...where)).orderBy(...order).limit(limit);
}

/** The next clips for a viewer, best first, skipping ones already shown in this session. */
export async function getFeed(o: { userId: string | null; seen?: string[]; limit?: number; first?: string }) {
  const seen = (o.seen ?? []).filter((x) => /^[0-9a-f-]{36}$/i.test(x)).slice(-300);
  const where: SQL[] = seen.length ? [sql`${S.clips.id} not in (${sql.join(seen.map((x) => sql`${x}::uuid`), sql`, `)})`] : [];
  let rows = await query(where, [desc(score(o.userId)), desc(S.clips.createdAt)], o.limit ?? 6);
  if (o.first && /^[0-9a-f-]{36}$/i.test(o.first)) {
    const lead = await query([eq(S.clips.id, o.first)], [desc(S.clips.createdAt)], 1);
    rows = [...lead, ...rows.filter((r) => r.id !== o.first)];
  }
  return hydrate(rows, o.userId);
}

export async function getPlayerFeedClips(playerId: string, userId: string | null, limit = 24) {
  const rows = await query([sql`exists (select 1 from ${S.clipPlayers} cp where cp.clip_id = ${S.clips.id} and cp.player_id = ${playerId}::uuid)`], [desc(S.clips.createdAt)], limit);
  return hydrate(rows, userId);
}

/** Clips cut from a video. The owning club also sees clips held out of the feed (isPublic false). */
export async function getVideoClips(videoId: string, own = false) {
  return hydrate(await query([eq(S.clips.videoId, videoId)], [desc(S.clips.createdAt)], 50, own), null);
}

/** Newest public clips from clubs the viewer follows or showing players they follow. */
export async function getFollowingClips(userId: string, limit = 12) {
  const rows = await query([sql`(exists (select 1 from ${S.clubSubscriptions} s where s.club_id = ${S.clips.clubId} and s.user_id = ${userId}::uuid)
    or exists (select 1 from ${S.clipPlayers} cp join ${S.playerFollows} f on f.player_id = cp.player_id where cp.clip_id = ${S.clips.id} and f.user_id = ${userId}::uuid))`], [desc(S.clips.createdAt)], limit);
  return hydrate(rows, userId);
}

/** Public clips the viewer liked, newest like first. */
export async function getLikedClips(userId: string, limit = 60) {
  const rows = await query([sql`exists (select 1 from ${S.clipLikes} l where l.clip_id = ${S.clips.id} and l.user_id = ${userId}::uuid)`],
    [sql`(select l.created_at from ${S.clipLikes} l where l.clip_id = ${S.clips.id} and l.user_id = ${userId}::uuid) desc`], limit);
  return hydrate(rows, userId);
}
