import "server-only";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";

/** The player profile this user has claimed, with their club. A free agent (no club) gets "No club" and USD. */
export async function myPlayer(userId: string) {
  const db = await getDb();
  const [r] = await db.select({ p: S.players, club: S.clubs.name, clubSlug: S.clubs.slug, currency: S.clubs.currency, clubSuspended: S.clubs.suspended })
    .from(S.players).leftJoin(S.clubs, eq(S.clubs.id, S.players.clubId)).where(eq(S.players.userId, userId));
  return r ? { ...r, club: r.club ?? "No club", clubSlug: r.clubSlug, currency: r.currency ?? "USD", clubSuspended: r.clubSuspended ?? false } : null;
}

export async function playerStats(playerId: string) {
  const db = await getDb();
  const [r] = await db.select({
    followers: sql<number>`(select count(*)::int from player_follows f where f.player_id = ${playerId})`,
    new7: sql<number>`(select count(*)::int from player_follows f where f.player_id = ${playerId} and f.created_at > now() - interval '7 days')`,
    new30: sql<number>`(select count(*)::int from player_follows f where f.player_id = ${playerId} and f.created_at > now() - interval '30 days')`,
    clips: sql<number>`(select count(*)::int from clip_players cp join clips c on c.id = cp.clip_id where cp.player_id = ${playerId} and not c.hidden)`,
    views: sql<number>`(select coalesce(sum(c.views),0)::int from clip_players cp join clips c on c.id = cp.clip_id where cp.player_id = ${playerId} and not c.hidden)`,
    completions: sql<number>`(select coalesce(sum(c.completions),0)::int from clip_players cp join clips c on c.id = cp.clip_id where cp.player_id = ${playerId} and not c.hidden)`,
    likes: sql<number>`(select coalesce(sum(c.likes),0)::int from clip_players cp join clips c on c.id = cp.clip_id where cp.player_id = ${playerId} and not c.hidden)`,
    watchHours: sql<number>`(select coalesce(sum(c.watch_ms),0)::float8 / 3600000 from clip_players cp join clips c on c.id = cp.clip_id where cp.player_id = ${playerId} and not c.hidden)`,
    matches: sql<number>`(select count(*)::int from match_players mp join matches m on m.id = mp.match_id where mp.player_id = ${playerId} and m.status = 'confirmed')`,
    goals: sql<number>`(select coalesce(sum(mp.goals),0)::int from match_players mp join matches m on m.id = mp.match_id where mp.player_id = ${playerId} and m.status = 'confirmed')`,
    assists: sql<number>`(select coalesce(sum(mp.assists),0)::int from match_players mp join matches m on m.id = mp.match_id where mp.player_id = ${playerId} and m.status = 'confirmed')`,
  }).from(sql`(select 1) as one`);
  return r;
}

/** New followers per week for the last 12 weeks, oldest first. */
export async function followerWeeks(playerId: string) {
  const db = await getDb();
  const rows = await db.execute<{ week: string; n: number }>(sql`
    select to_char(w.week, 'YYYY-MM-DD') as week, count(f.player_id)::int as n
    from generate_series(date_trunc('week', now()) - interval '11 weeks', date_trunc('week', now()), interval '1 week') as w(week)
    left join player_follows f on f.player_id = ${playerId} and date_trunc('week', f.created_at) = w.week
    group by w.week order by w.week`);
  const r = rows as unknown as { rows?: unknown };
  return (r.rows ?? rows) as { week: string; n: number }[];
}

export async function myClips(playerId: string) {
  const db = await getDb();
  return db.select({ id: S.clips.id, caption: S.clips.caption, views: S.clips.views, likes: S.clips.likes, completions: S.clips.completions, watchMs: S.clips.watchMs,
    hidden: S.clips.hidden, videoId: S.clips.videoId, startSec: S.clips.startSec, endSec: S.clips.endSec, createdAt: S.clips.createdAt })
    .from(S.clips).innerJoin(S.clipPlayers, eq(S.clipPlayers.clipId, S.clips.id)).where(eq(S.clipPlayers.playerId, playerId)).orderBy(desc(S.clips.createdAt)).limit(100);
}

export async function myMatches(playerId: string, limit = 20) {
  const db = await getDb();
  return db.select({ id: S.matches.id, playedOn: S.matches.playedOn, opponent: S.matches.opponentName, goalsFor: S.matches.goalsFor, goalsAgainst: S.matches.goalsAgainst, status: S.matches.status,
    goals: S.matchPlayers.goals, assists: S.matchPlayers.assists })
    .from(S.matchPlayers).innerJoin(S.matches, eq(S.matches.id, S.matchPlayers.matchId)).where(eq(S.matchPlayers.playerId, playerId)).orderBy(desc(S.matches.playedOn)).limit(limit);
}

/** Products the club sells with this player's name, and how many paid orders each has. */
export async function myMerch(playerId: string) {
  const db = await getDb();
  const products = await db.select().from(S.products).where(eq(S.products.playerId, playerId)).orderBy(desc(S.products.createdAt));
  if (!products.length) return [];
  const sales = await db.select({ itemId: S.orders.itemId, n: sql<number>`sum(${S.orders.quantity})::int`, cents: sql<number>`sum(${S.orders.amountCents})::bigint`, currency: S.orders.currency })
    .from(S.orders).where(and(eq(S.orders.kind, "product"), inArray(S.orders.itemId, products.map((p) => p.id)), inArray(S.orders.status, ["paid", "fulfilled"])))
    .groupBy(S.orders.itemId, S.orders.currency);
  return products.map((p) => { const s = sales.filter((x) => x.itemId === p.id); return { ...p, sold: s.reduce((n, x) => n + x.n, 0), revenue: s.map((x) => ({ currency: x.currency, cents: Number(x.cents) })) }; });
}

/** Sponsorship money agreed with this player directly (live and completed deals), per currency. */
export async function mySponsorship(playerId: string) {
  const db = await getDb();
  const rows = await db.select({ currency: S.sponsorshipOffers.currency, cents: sql<number>`sum(${S.sponsorshipOffers.amountCents})::bigint`, n: sql<number>`count(*)::int`, status: S.sponsorshipOffers.status })
    .from(S.sponsorshipOffers).where(and(eq(S.sponsorshipOffers.playerId, playerId), inArray(S.sponsorshipOffers.status, ["sent", "accepted", "completed"])))
    .groupBy(S.sponsorshipOffers.currency, S.sponsorshipOffers.status);
  return rows.map((r) => ({ ...r, cents: Number(r.cents) }));
}
