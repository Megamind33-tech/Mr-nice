"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { requireAdmin } from "@/lib/admin";
import { getClubByOwner } from "@/lib/data";
import { getVideo } from "@/lib/library";
import { tooMany } from "@/lib/rate";
import { notifyUser } from "@/lib/notify";
import { parseTime } from "@/lib/time";
import type { FormState } from "./auth";

const { videoLikes, commentLikes, clubSubscriptions, videoComments, videoChapters, matchVideos, matches } = schema;
const UUID = /^[0-9a-f-]{36}$/;
const refresh = (videoId?: string) => { if (videoId) revalidatePath(`/watch/${videoId}`); revalidatePath("/subscriptions"); };

export async function toggleLike(videoId: string) {
  const user = await getUser();
  if (!user || !(await getVideo(videoId))) return;
  const db = await getDb();
  const del = await db.delete(videoLikes).where(and(eq(videoLikes.videoId, videoId), eq(videoLikes.userId, user.id))).returning({ id: videoLikes.id });
  if (del.length === 0) await db.insert(videoLikes).values({ videoId, userId: user.id }).onConflictDoNothing();
  refresh(videoId);
}

export async function toggleSubscribe(clubId: string, videoId?: string) {
  const user = await getUser();
  if (!user || !UUID.test(clubId)) return;
  const own = await getClubByOwner(user.id);
  if (own?.id === clubId) return; // a club does not follow itself
  const db = await getDb();
  const [club] = await db.select({ id: schema.clubs.id, slug: schema.clubs.slug }).from(schema.clubs).where(and(eq(schema.clubs.id, clubId), eq(schema.clubs.suspended, false)));
  if (!club) return;
  const del = await db.delete(clubSubscriptions).where(and(eq(clubSubscriptions.clubId, clubId), eq(clubSubscriptions.userId, user.id))).returning({ id: clubSubscriptions.id });
  if (del.length === 0) await db.insert(clubSubscriptions).values({ clubId, userId: user.id }).onConflictDoNothing();
  refresh(videoId); revalidatePath(`/channel/${club.slug}`);
}

export async function addComment(videoId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Sign in to comment." };
  const body = String(fd.get("body") ?? "").trim();
  const parentRaw = String(fd.get("parent") ?? "");
  if (body.length < 1) return { error: "Write a comment first." };
  if (body.length > 500) return { error: "Comments can be up to 500 characters.", values: { body } };
  const video = await getVideo(videoId);
  if (!video) return { error: "This video is not available." };
  if (await tooMany(`comment:${user.id}`, 10, 36e5)) return { error: "You are commenting very quickly. Please try again later.", values: { body } };
  const db = await getDb();
  // Replies attach to the top-level comment, so threads stay one level deep.
  let parentId: string | null = null; let parentAuthor: string | null = null;
  if (parentRaw) {
    const [p] = UUID.test(parentRaw) ? await db.select().from(videoComments).where(and(eq(videoComments.id, parentRaw), eq(videoComments.videoId, videoId), eq(videoComments.hidden, false))) : [];
    if (!p) return { error: "That comment is no longer there.", values: { body } };
    const [top] = p.parentId ? await db.select().from(videoComments).where(eq(videoComments.id, p.parentId)) : [p];
    parentId = top.id; parentAuthor = p.userId;
  }
  await db.insert(videoComments).values({ videoId, userId: user.id, body, parentId });
  const [me] = await db.select({ name: schema.clubs.name }).from(schema.clubs).where(eq(schema.clubs.ownerId, user.id));
  const who = me?.name ?? "Someone";
  const href = `/watch/${videoId}`;
  if (parentAuthor && parentAuthor !== user.id) await notifyUser(parentAuthor, { kind: "reply", title: `${who} replied to your comment`, body, href });
  const [owner] = await db.select({ ownerId: schema.clubs.ownerId }).from(schema.clubs).where(eq(schema.clubs.id, video.clubId));
  if (owner && owner.ownerId !== user.id && owner.ownerId !== parentAuthor) await notifyUser(owner.ownerId, { kind: "comment", title: `${who} ${parentId ? "replied on" : "commented on"} your video`, body, href });
  refresh(videoId);
  return { values: { posted: "1" } };
}

export async function toggleCommentLike(commentId: string) {
  const user = await getUser();
  if (!user || !UUID.test(commentId)) return;
  const db = await getDb();
  const [cm] = await db.select({ id: videoComments.id, videoId: videoComments.videoId }).from(videoComments).where(and(eq(videoComments.id, commentId), eq(videoComments.hidden, false)));
  if (!cm) return;
  const del = await db.delete(commentLikes).where(and(eq(commentLikes.commentId, commentId), eq(commentLikes.userId, user.id))).returning({ id: commentLikes.id });
  if (del.length === 0) await db.insert(commentLikes).values({ commentId, userId: user.id }).onConflictDoNothing();
  refresh(cm.videoId);
}

/** The author, the club that owns the video, or a platform admin may remove a comment. */
export async function deleteComment(commentId: string) {
  const user = await getUser();
  if (!user || !UUID.test(commentId)) return;
  const db = await getDb();
  const [row] = await db.select({ id: videoComments.id, userId: videoComments.userId, videoId: videoComments.videoId, owner: schema.clubs.ownerId })
    .from(videoComments).innerJoin(matchVideos, eq(matchVideos.id, videoComments.videoId)).innerJoin(matches, eq(matches.id, matchVideos.matchId)).innerJoin(schema.clubs, eq(schema.clubs.id, matches.clubId)).where(eq(videoComments.id, commentId));
  if (!row) return;
  if (row.userId !== user.id && row.owner !== user.id && !(await requireAdmin())) return;
  await db.delete(videoComments).where(eq(videoComments.id, commentId));
  refresh(row.videoId);
}

async function ownedVideo(videoId: string) {
  const user = await getUser();
  const club = user ? await getClubByOwner(user.id) : null;
  if (!club || !UUID.test(videoId)) return null;
  const db = await getDb();
  const [v] = await db.select({ id: matchVideos.id, matchId: matchVideos.matchId, duration: matchVideos.durationSec }).from(matchVideos).innerJoin(matches, eq(matches.id, matchVideos.matchId)).where(and(eq(matchVideos.id, videoId), eq(matches.clubId, club.id)));
  return v ?? null;
}

export async function addChapter(videoId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const v = await ownedVideo(videoId);
  if (!v) return { error: "Not found." };
  const at = parseTime(String(fd.get("time") ?? ""));
  const label = String(fd.get("label") ?? "").trim().slice(0, 80);
  if (at === null) return { error: "Enter a time like 12:30.", values: { time: String(fd.get("time") ?? ""), label } };
  if (!label) return { error: "Give the moment a name.", values: { time: String(fd.get("time") ?? ""), label } };
  if (v.duration && at > v.duration) return { error: `That is past the end of the video (${Math.floor(v.duration / 60)}:${String(v.duration % 60).padStart(2, "0")}).`, values: { time: String(fd.get("time")), label } };
  const db = await getDb();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(videoChapters).where(eq(videoChapters.videoId, videoId));
  if (n >= 30) return { error: "A video can have up to 30 chapters." };
  await db.insert(videoChapters).values({ videoId, atSec: at, label }).onConflictDoUpdate({ target: [videoChapters.videoId, videoChapters.atSec], set: { label } });
  revalidatePath(`/watch/${videoId}`); revalidatePath(`/matches/${v.matchId}`);
  return { values: { saved: "1" } };
}

export async function removeChapter(videoId: string, chapterId: string) {
  const v = await ownedVideo(videoId);
  if (!v || !UUID.test(chapterId)) return;
  const db = await getDb();
  await db.delete(videoChapters).where(and(eq(videoChapters.id, chapterId), eq(videoChapters.videoId, videoId)));
  revalidatePath(`/watch/${videoId}`); revalidatePath(`/matches/${v.matchId}`);
}
