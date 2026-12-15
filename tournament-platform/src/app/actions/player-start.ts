"use server";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { appUrl, sendEmail } from "@/lib/email";
import { audit } from "@/lib/billing/server";
import { recordEvent } from "@/lib/acquisition";
import { duplicateMessage, idColumns, idFromForm } from "@/lib/player-identity";
import { needsGuardian, newPublicCode, profileCompletion } from "@/lib/player-onboarding";
import { readOnboarding } from "@/lib/player-onboarding-form";
import type { FormState } from "./auth";

const sha = (t: string) => createHash("sha256").update(t).digest("hex");
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

const echo = (fd: FormData): Record<string, string> => Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string") as [string, string][]);

/**
 * A player joins GSN on their own: no club invite, no league, no approval. Creates their one player record, owned by their
 * account. Under 18 needs a guardian, who confirms by emailed link; until then the profile is not public at all.
 */
export async function registerIndependentPlayer(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) redirect("/signup?next=/player/start");
  const db = await getDb();
  const [mine] = await db.select({ id: S.players.id }).from(S.players).where(eq(S.players.userId, user.id));
  if (mine) redirect("/player");
  const r = readOnboarding(fd);
  if (!r.success) return { error: r.error.issues[0]?.message ?? "Check the form.", values: echo(fd) };
  const v = r.data;
  const minor = needsGuardian(v.dateOfBirth);
  if (minor && (!v.guardianName || !v.guardianEmail)) return { error: "You are under 18, so a parent or guardian must confirm your profile. Enter their name and email.", values: echo(fd) };
  if (minor && v.guardianEmail === user.email.toLowerCase()) return { error: "The guardian's email must be different from yours.", values: echo(fd) };

  const idr = idFromForm(fd);
  if ("error" in idr) return { error: idr.error, values: echo(fd) };
  if (idr.id) { const dup = await duplicateMessage(idr.id); if (dup) return { error: dup, values: echo(fd) }; }
  // Same name and birth date as a profile nobody has claimed yet: that is probably this person, added by a club or agency.
  const [twin] = await db.select({ id: S.players.id }).from(S.players).where(and(sql`lower(${S.players.name}) = lower(${v.name})`, eq(S.players.dateOfBirth, v.dateOfBirth), isNull(S.players.userId)));
  if (twin) return { error: "A profile with your name and date of birth already exists, added by a club or an agency. Ask them for your claim link so you keep one profile, or contact GSN support.", values: echo(fd) };

  const refCode = s(fd, "ref").toUpperCase();
  const [referrer] = /^GSN-[A-Z0-9]{6}$/.test(refCode) ? await db.select({ id: S.players.id }).from(S.players).where(eq(S.players.publicCode, refCode)) : [];
  const photoKey = /^[\w./-]{1,200}$/.test(s(fd, "photoKey")) ? s(fd, "photoKey") : null;
  const guardianToken = minor ? randomBytes(24).toString("base64url") : null;
  let id: string | null = null;
  for (let tries = 0; tries < 5 && !id; tries++) {
    try {
      const [row] = await db.insert(S.players).values({
        clubId: null, userId: user.id, referredBy: referrer?.id ?? null, name: v.name, position: v.position, dateOfBirth: v.dateOfBirth, selfRegistered: true, publicCode: newPublicCode(), photoKey,
        gender: v.gender ?? null, nationality: v.nationality ?? null, locationCity: v.locationCity, locationCountry: v.locationCountry, altPositions: v.altPositions.join(",") || null,
        preferredFoot: v.preferredFoot, heightCm: v.heightCm ?? null, playingStatus: v.playingStatus, playingLevel: v.playingLevel, currentTeamName: v.currentTeamName ?? null,
        previousTeams: v.previousTeams, experienceYears: v.experienceYears ?? null, achievements: v.achievements ?? null, aspirations: v.aspirations ?? null,
        contactPrefs: { inApp: v.contactInApp, email: v.contactEmail }, dataTermsAt: new Date(),
        ...(minor ? { guardianName: v.guardianName, guardianEmail: v.guardianEmail, guardianTokenHash: sha(guardianToken!) } : {}),
        ...(idr.id ? idColumns(idr.id) : {}),
      }).returning({ id: S.players.id });
      id = row.id;
    } catch (e) { if (!/public_code|unique/i.test(String(e)) || tries === 4) throw e; }
  }
  await audit(user.id, "player.self_registered", `player:${id}`, { minor });
  if (minor && v.guardianEmail) {
    await sendEmail(v.guardianEmail, `Please confirm ${v.name}'s GSN football profile`, `Hello ${v.guardianName},\n\n${v.name} has created a football profile on GSN and says you are their parent or guardian. Until you confirm, the profile is private and nobody can contact them.\n\nOpen this link to read what is shared and to confirm or refuse:\n${appUrl()}/guardian/${guardianToken}\n\nIf you do not know about this, ignore this email and the profile stays private.`).catch(() => {});
  }
  await recordEvent("player_registered", { userId: user.id, email: user.email, minor });
  revalidatePath("/player");
  redirect("/player?welcome=1");
}

/** The player edits their football profile (the same fields as joining). Guardian details and the ID document are not changed here. */
export async function updateFootballProfile(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) redirect("/login?next=/player/profile");
  const db = await getDb();
  const [me] = await db.select().from(S.players).where(eq(S.players.userId, user.id));
  if (!me) redirect("/join/player");
  const r = readOnboarding(fd);
  if (!r.success) return { error: r.error.issues[0]?.message ?? "Check the form.", values: echo(fd) };
  const v = r.data;
  if (v.dateOfBirth !== me.dateOfBirth && me.clubId) return { error: "Your date of birth can only be changed by GSN support once a club has registered you.", values: echo(fd) };
  const photoKey = /^[\w./-]{1,200}$/.test(s(fd, "photoKey")) ? s(fd, "photoKey") : me.photoKey;
  await db.update(S.players).set({
    name: v.name, position: v.position, dateOfBirth: v.dateOfBirth, photoKey, gender: v.gender ?? null, nationality: v.nationality ?? null, locationCity: v.locationCity, locationCountry: v.locationCountry,
    altPositions: v.altPositions.join(",") || null, preferredFoot: v.preferredFoot, heightCm: v.heightCm ?? null, playingStatus: v.playingStatus, playingLevel: v.playingLevel,
    currentTeamName: v.currentTeamName ?? null, previousTeams: v.previousTeams, experienceYears: v.experienceYears ?? null, achievements: v.achievements ?? null, aspirations: v.aspirations ?? null,
    contactPrefs: { inApp: v.contactInApp, email: v.contactEmail },
  }).where(eq(S.players.id, me.id));
  await audit(user.id, "player.profile_updated", `player:${me.id}`);
  revalidatePath("/player"); revalidatePath(`/players/${me.id}`);
  // Once, when the profile is nearly complete: a campaign result worth counting.
  const [row] = await db.select().from(S.players).where(eq(S.players.id, me.id));
  if (row) {
    const done = profileCompletion({ name: row.name, photoKey: row.photoKey, position: row.position, dateOfBirth: row.dateOfBirth, gender: row.gender, nationality: row.nationality, locationCity: row.locationCity, heightCm: row.heightCm, preferredFoot: row.preferredFoot, playingLevel: row.playingLevel, playingStatus: row.playingStatus, previousTeams: row.previousTeams, achievements: row.achievements, aspirations: row.aspirations, bio: row.bio, availabilityShown: row.availability !== "unavailable", hasVideo: false });
    if (done.percent >= 80) {
      const [seen] = await db.select({ id: S.acquisitionEvents.id }).from(S.acquisitionEvents).where(and(eq(S.acquisitionEvents.userId, user.id), eq(S.acquisitionEvents.event, "profile_completed"))).limit(1);
      if (!seen) await recordEvent("profile_completed", { userId: user.id, email: user.email, minor: needsGuardian(row.dateOfBirth) });
    }
  }
  return { values: { saved: String(Date.now()) } };
}
