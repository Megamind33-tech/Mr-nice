import "server-only";
import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { mayEnter, parseRoom, TIER_ROOMS, type Room, type Tier } from "@/lib/lounge-rules";
import { featuresOf } from "@/lib/billing/server";

export type RoomInfo = { key: string; title: string; sub: string; accent?: string; logoKey?: string | null; live?: boolean; tier?: Tier; locked?: boolean };

/** What a room is called, or null when it does not exist (or its club is suspended). */
export async function roomInfo(key: string): Promise<RoomInfo | null> {
  const r = parseRoom(key);
  if (!r) return null;
  if (r.kind === "gsn") return { key, title: "GSN Lounge", sub: "Everyone on GSN" };
  if (r.kind === "tier") return { key, title: TIER_ROOMS[r.id].title, sub: TIER_ROOMS[r.id].sub, accent: r.id === "vip" ? "#e8c36a" : undefined, tier: r.id };
  const db = await getDb();
  if (r.kind === "club") {
    const [c] = await db.select({ name: S.clubs.name, accent: S.clubs.accent, logoKey: S.clubs.logoKey, suspended: S.clubs.suspended }).from(S.clubs).where(eq(S.clubs.id, r.id));
    return c && !c.suspended ? { key, title: `${c.name} fans`, sub: "Club lounge", accent: c.accent, logoKey: c.logoKey } : null;
  }
  const [m] = await db.select({ club: S.clubs.name, opponent: S.liveMatches.opponent, status: S.liveMatches.status, accent: S.clubs.accent, logoKey: S.clubs.logoKey, suspended: S.clubs.suspended })
    .from(S.liveMatches).innerJoin(S.clubs, eq(S.clubs.id, S.liveMatches.clubId)).where(eq(S.liveMatches.id, r.id));
  return m && !m.suspended ? { key, title: `${m.club} v ${m.opponent}`, sub: m.status === "live" ? "Match lounge, live now" : "Match lounge", accent: m.accent, logoKey: m.logoKey, live: m.status === "live" } : null;
}

/** The last 80 visible messages in a room, oldest first, with each author's lounge name. */
export async function roomMessages(key: string) {
  const db = await getDb();
  const rows = await db.select({ id: S.loungeMessages.id, body: S.loungeMessages.body, createdAt: S.loungeMessages.createdAt, userId: S.loungeMessages.userId, name: S.users.displayName })
    .from(S.loungeMessages).innerJoin(S.users, eq(S.users.id, S.loungeMessages.userId))
    .where(and(eq(S.loungeMessages.room, key), eq(S.loungeMessages.hidden, false))).orderBy(desc(S.loungeMessages.createdAt)).limit(80);
  return rows.reverse();
}

/** Rooms for the lounge index: everyone, the viewer's clubs, and live matches of those clubs, each with recent activity. */
export async function myRooms(userId: string | null) {
  const db = await getDb();
  const clubs = userId ? await db.select({ id: S.clubs.id, name: S.clubs.name, accent: S.clubs.accent, logoKey: S.clubs.logoKey })
    .from(S.clubSubscriptions).innerJoin(S.clubs, eq(S.clubs.id, S.clubSubscriptions.clubId))
    .where(and(eq(S.clubSubscriptions.userId, userId), eq(S.clubs.suspended, false))).orderBy(asc(S.clubs.name)) : [];
  const live = await db.select({ id: S.liveMatches.id, club: S.clubs.name, opponent: S.liveMatches.opponent, accent: S.clubs.accent, logoKey: S.clubs.logoKey })
    .from(S.liveMatches).innerJoin(S.clubs, eq(S.clubs.id, S.liveMatches.clubId))
    .where(and(eq(S.liveMatches.status, "live"), eq(S.clubs.suspended, false))).orderBy(desc(S.liveMatches.startsAt)).limit(8);
  const tierKeys = (Object.keys(TIER_ROOMS) as Tier[]).map((t) => `tier:${t}`);
  const keys = ["gsn", ...tierKeys, ...clubs.map((c) => `club:${c.id}`), ...live.map((l) => `live:${l.id}`)];
  const act = await db.select({ room: S.loungeMessages.room, n: sql<number>`count(*)::int` }).from(S.loungeMessages)
    .where(and(inArray(S.loungeMessages.room, keys), eq(S.loungeMessages.hidden, false), gte(S.loungeMessages.createdAt, sql`now() - interval '1 day'`))).groupBy(S.loungeMessages.room);
  const today = new Map(act.map((a) => [a.room, a.n]));
  const rooms: (RoomInfo & { today: number })[] = [
    ...live.map((l) => ({ key: `live:${l.id}`, title: `${l.club} v ${l.opponent}`, sub: "Live now", accent: l.accent, logoKey: l.logoKey, live: true, today: today.get(`live:${l.id}`) ?? 0 })),
    { key: "gsn", title: "GSN Lounge", sub: "Everyone on GSN", today: today.get("gsn") ?? 0 },
    ...await Promise.all((Object.keys(TIER_ROOMS) as Tier[]).map(async (t) => ({ ...(await roomInfo(`tier:${t}`))!, locked: !(await canEnter(`tier:${t}`, userId)), today: today.get(`tier:${t}`) ?? 0 }))),
    ...clubs.map((c) => ({ key: `club:${c.id}`, title: `${c.name} fans`, sub: "Club lounge", accent: c.accent, logoKey: c.logoKey, today: today.get(`club:${c.id}`) ?? 0 })),
  ];
  return rooms;
}
/** Whether a user may read and post in a room. Paid rooms need the plan feature, checked on the server every time. */
export async function canEnter(key: string, userId: string | null) {
  const r = parseRoom(key);
  if (!r) return false;
  if (r.kind !== "tier") return true;
  return userId ? mayEnter(r, await featuresOf("user", userId)) : false;
}
export type { Room };
