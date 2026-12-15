"use server";
import { hasFeature } from "@/lib/billing/server";

import { channelSchema, SOCIAL_SITES, type SocialSite } from "@/lib/player-rules";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { appUrl } from "@/lib/email";
import { notifyUser } from "@/lib/notify";
import { requireClub } from "@/lib/guard";
import { duplicateMessage, idColumns, idFromForm } from "@/lib/player-identity";
import { teamAccess } from "@/lib/player-team-data";
import type { FormState } from "./auth";

const sha = (t: string) => createHash("sha256").update(t).digest("hex");

/** A one-time link (valid 7 days) the club sends to a player so they can claim their profile. */
export async function createClaimLink(playerId: string): Promise<{ url?: string; error?: string }> {
  const club = await requireClub("squad");
  const db = await getDb();
  const [p] = await db.select().from(S.players).where(and(eq(S.players.id, playerId), eq(S.players.clubId, club.id)));
  if (!p) return { error: "Player not found." };
  if (p.userId) return { error: `${p.name} has already claimed this profile.` };
  const token = randomBytes(24).toString("base64url");
  await db.update(S.players).set({ claimTokenHash: sha(token), claimExpiresAt: new Date(Date.now() + 7 * 864e5), inviteEmail: null }).where(eq(S.players.id, p.id));
  return { url: `${appUrl()}/claim/${token}` };
}

export async function claimProfile(token: string) {
  const user = await getUser();
  if (!user) redirect(`/signup?next=${encodeURIComponent(`/claim/${token}`)}`);
  const db = await getDb();
  const [p] = await db.select().from(S.players).where(eq(S.players.claimTokenHash, sha(token)));
  if (!p || p.userId || !p.claimExpiresAt || p.claimExpiresAt < new Date()) return;
  // An emailed invite is for that person only: whoever else holds the link cannot take the profile.
  if (p.inviteEmail && p.inviteEmail !== user.email.toLowerCase()) return;
  const [mine] = await db.select({ id: S.players.id }).from(S.players).where(eq(S.players.userId, user.id));
  if (mine) return;
  const [done] = await db.update(S.players).set({ userId: user.id, claimTokenHash: null, claimExpiresAt: null, dataTermsAt: new Date() }).where(and(eq(S.players.id, p.id), isNull(S.players.userId))).returning({ id: S.players.id });
  // A free agent added by an agency: accepting the invite is the player's consent to that agency representing them.
  if (done && p.addedByAgencyId && !p.clubId) {
    await db.update(S.representations).set({ status: "active", playerConsentAt: new Date() })
      .where(and(eq(S.representations.playerId, p.id), eq(S.representations.agencyId, p.addedByAgencyId), eq(S.representations.status, "requested")));
  }
  // Numbers from videos that were analysed before the player had an account are waiting for them: say so once, now.
  if (done) {
    const [waiting] = await db.select({ n: sql<number>`count(*)::int` }).from(S.analysisPlayerStats).where(and(eq(S.analysisPlayerStats.playerId, p.id), eq(S.analysisPlayerStats.needsReview, false)));
    if (waiting.n > 0) await notifyUser(user.id, { kind: "analysis", title: "Your numbers from video are waiting", body: "See your speed, distance, rating and key moments.", href: "/player/data" });
  }
  revalidatePath(`/players/${p.id}`);
  redirect("/me");
}

/** The player edits their own channel: bio and photo. */
export async function updateMyProfile(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) redirect("/login");
  const bio = String(fd.get("bio") ?? "").trim();
  const photoKey = String(fd.get("photoKey") ?? "").trim();
  if (bio.length > 300) return { error: "Keep your bio to 300 characters.", values: { bio } };
  if (photoKey && !/^[\w./-]{1,200}$/.test(photoKey)) return { error: "That photo could not be used. Upload it again." };
  const db = await getDb();
  const [p] = await db.update(S.players).set({ bio: bio || null, ...(photoKey ? { photoKey } : {}) }).where(eq(S.players.userId, user.id)).returning({ id: S.players.id });
  if (!p) return { error: "Claim your player profile first, using the link from your club." };
  revalidatePath(`/players/${p.id}`); revalidatePath("/me");
  return { values: { saved: String(Date.now()) } };
}

/** The player's own channel: photo, headline, bio, social links and a pinned clip. */
export async function saveChannel(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) redirect("/login");
  // Without a paid plan the form has no pinned-clip or social fields: absent means empty, not invalid.
  const blank = Object.fromEntries(["headline", "bio", "photoKey", "pinnedClipId", ...Object.keys(SOCIAL_SITES)].map((k) => [k, ""]));
  const parsed = channelSchema.safeParse({ ...blank, ...Object.fromEntries([...fd.entries()].filter(([k]) => k in blank)) });
  const values = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const d = parsed.data;
  const db = await getDb();
  // A social media manager on the player's own team edits the channel for them; the player's own plan applies.
  const forPlayer = String(fd.get("forPlayer") ?? "");
  let me: { id: string } | undefined, planUser = user.id;
  if (forPlayer) {
    if (!/^[0-9a-f-]{36}$/.test(forPlayer) || !(await teamAccess(user.id, forPlayer)).channel) return { error: "The player has not given you access to their channel.", values };
    const [p] = await db.select({ id: S.players.id, userId: S.players.userId }).from(S.players).where(eq(S.players.id, forPlayer));
    if (!p?.userId) return { error: "The player has not given you access to their channel.", values };
    me = { id: p.id }; planUser = p.userId;
  } else {
    [me] = await db.select({ id: S.players.id }).from(S.players).where(eq(S.players.userId, user.id));
  }
  if (!me) return { error: "Claim your player profile first, using the link from your club." };
  const plus = await hasFeature("user", planUser, "player.profile_plus");
  const wantsPlus = Boolean(d.pinnedClipId) || (Object.keys(SOCIAL_SITES) as SocialSite[]).some((k) => d[k]);
  if (wantsPlus && !plus) return { error: "A pinned clip and social links come with Player Pro.", values };
  if (d.pinnedClipId) {
    const [tagged] = await db.select({ x: S.clipPlayers.clipId }).from(S.clipPlayers).innerJoin(S.clips, eq(S.clips.id, S.clipPlayers.clipId))
      .where(and(eq(S.clipPlayers.clipId, d.pinnedClipId), eq(S.clipPlayers.playerId, me.id), eq(S.clips.hidden, false)));
    if (!tagged) return { error: "You can only pin a clip you are tagged in.", values };
  }
  const social = Object.fromEntries((Object.keys(SOCIAL_SITES) as SocialSite[]).filter((k) => d[k]).map((k) => [k, d[k]]));
  await db.update(S.players).set({
    headline: d.headline || null, bio: d.bio || null, social: Object.keys(social).length ? JSON.stringify(social) : null,
    pinnedClipId: d.pinnedClipId || null, ...(d.photoKey ? { photoKey: d.photoKey } : {}),
  }).where(eq(S.players.id, me.id));
  revalidatePath(`/players/${me.id}`); revalidatePath("/player", "layout"); if (forPlayer) revalidatePath(`/me/work/${me.id}`);
  return { values: { saved: String(Date.now()) } };
}

/** A player who joined before documents were asked for adds their own, once. Only a club or GSN can change it after. */
export async function setMyDocument(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Sign in first." };
  const db = await getDb();
  const [p] = await db.select({ id: S.players.id, idHash: S.players.idHash }).from(S.players).where(eq(S.players.userId, user.id));
  if (!p) return { error: "Only players can add a document." };
  if (p.idHash) return { error: "Your document is already recorded. Ask your club or GSN support to correct it." };
  const doc = idFromForm(fd);
  if ("error" in doc) return { error: doc.error };
  if (!doc.id) return { error: "Enter your document number." };
  const dup = await duplicateMessage(doc.id);
  if (dup) return { error: "This document is already used by another player on GSN. Contact GSN support." };
  try { await db.update(S.players).set(idColumns(doc.id)).where(and(eq(S.players.id, p.id), isNull(S.players.idHash))); }
  catch { return { error: "This document is already used by another player on GSN. Contact GSN support." }; }
  revalidatePath("/player/channel");
  return { values: { saved: String(Date.now()) } };
}
