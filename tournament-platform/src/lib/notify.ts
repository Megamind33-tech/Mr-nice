import "server-only";
import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { appUrl, sendEmail } from "@/lib/email";
import { videoIsPublic } from "@/lib/data";

const { notifications, clubSubscriptions, users, clubs, matchVideos, matches } = schema;
const MAX_FOLLOWERS = 2000;

export async function notifyUser(userId: string, n: { kind: "comment" | "reply" | "video" | "post" | "offer" | "billing" | "kit" | "transfer" | "agent" | "market" | "competition" | "analysis" | "career"; title: string; body?: string; href: string }) {
  const db = await getDb();
  await db.insert(notifications).values({ userId, kind: n.kind, title: n.title, body: n.body?.slice(0, 200) ?? null, href: n.href });
}

export async function unreadCount(userId: string) {
  const db = await getDb();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(notifications).where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
  return n;
}

/**
 * Tells everyone following a club: an in-app notification for each and, unless they turned it off, an email
 * (recorded as "queued" until an email provider is configured, like every other email). Never throws.
 */
export async function notifyFollowers(clubId: string, n: { kind: "video" | "post"; title: string; body: string; href: string }) {
  try {
    const db = await getDb();
    const [club] = await db.select({ name: clubs.name, ownerId: clubs.ownerId }).from(clubs).where(eq(clubs.id, clubId));
    if (!club) return 0;
    const followers = await db.select({ id: users.id, email: users.email, notifyEmails: users.notifyEmails, token: users.notifyToken })
      .from(clubSubscriptions).innerJoin(users, eq(users.id, clubSubscriptions.userId)).where(and(eq(clubSubscriptions.clubId, clubId), ne(users.id, club.ownerId))).limit(MAX_FOLLOWERS);
    for (let i = 0; i < followers.length; i += 500) {
      await db.insert(notifications).values(followers.slice(i, i + 500).map((f) => ({ userId: f.id, kind: n.kind, title: n.title, body: n.body.slice(0, 200), href: n.href })));
    }
    for (const f of followers) {
      if (!f.notifyEmails) continue;
      await sendEmail(f.email, n.title, `${n.body}\n\n${appUrl()}${n.href}\n\n--\nYou get this because you follow ${club.name}.\nStop these emails: ${appUrl()}/unsubscribe/notifications/${f.token}`);
    }
    return followers.length;
  } catch (e) { console.error("notifyFollowers failed", e instanceof Error ? e.message : e); return 0; }
}

/** Announces a newly uploaded match video once, when it is public. */
export async function announceVideo(videoId: string) {
  try {
    const db = await getDb();
    const [row] = await db.select({ hidden: matchVideos.hidden, clubId: matches.clubId, clubName: clubs.name, opp: matches.opponentName, gf: matches.goalsFor, ga: matches.goalsAgainst, minors: matches.involvesMinors, consent: matches.guardianConsentVideo })
      .from(matchVideos).innerJoin(matches, eq(matches.id, matchVideos.matchId)).innerJoin(clubs, eq(clubs.id, matches.clubId)).where(eq(matchVideos.id, videoId));
    if (!row || row.hidden || !videoIsPublic({ involvesMinors: row.minors, guardianConsentVideo: row.consent })) return;
    const claimed = await db.update(matchVideos).set({ notifiedAt: new Date() }).where(and(eq(matchVideos.id, videoId), isNull(matchVideos.notifiedAt))).returning({ id: matchVideos.id });
    if (claimed.length === 0) return;
    await notifyFollowers(row.clubId, { kind: "video", title: `${row.clubName} posted a new match video`, body: `${row.clubName} ${row.gf}-${row.ga} ${row.opp}`, href: `/watch/${videoId}` });
  } catch (e) { console.error("announceVideo failed", e instanceof Error ? e.message : e); }
}
