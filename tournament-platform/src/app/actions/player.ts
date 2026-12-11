"use server";

import { createHash, randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { appUrl } from "@/lib/email";
import { requireClub } from "@/lib/guard";
import type { FormState } from "./auth";

const sha = (t: string) => createHash("sha256").update(t).digest("hex");

/** A one-time link (valid 7 days) the club sends to a player so they can claim their profile. */
export async function createClaimLink(playerId: string): Promise<{ url?: string; error?: string }> {
  const club = await requireClub();
  const db = await getDb();
  const [p] = await db.select().from(S.players).where(and(eq(S.players.id, playerId), eq(S.players.clubId, club.id)));
  if (!p) return { error: "Player not found." };
  if (p.userId) return { error: `${p.name} has already claimed this profile.` };
  const token = randomBytes(24).toString("base64url");
  await db.update(S.players).set({ claimTokenHash: sha(token), claimExpiresAt: new Date(Date.now() + 7 * 864e5) }).where(eq(S.players.id, p.id));
  return { url: `${appUrl()}/claim/${token}` };
}

export async function claimProfile(token: string) {
  const user = await getUser();
  if (!user) redirect(`/signup?next=${encodeURIComponent(`/claim/${token}`)}`);
  const db = await getDb();
  const [p] = await db.select().from(S.players).where(eq(S.players.claimTokenHash, sha(token)));
  if (!p || p.userId || !p.claimExpiresAt || p.claimExpiresAt < new Date()) return;
  const [mine] = await db.select({ id: S.players.id }).from(S.players).where(eq(S.players.userId, user.id));
  if (mine) return;
  await db.update(S.players).set({ userId: user.id, claimTokenHash: null, claimExpiresAt: null }).where(and(eq(S.players.id, p.id), isNull(S.players.userId)));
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
