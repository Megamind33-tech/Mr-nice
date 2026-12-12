"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireClub } from "@/lib/guard";
import { getMatch, getMatchVideos, getSquad } from "@/lib/data";
import { removeDerivedFiles } from "@/lib/video-process";
import { storage } from "@/lib/storage";
import { rawValues } from "@/lib/form";
import type { FormState } from "./auth";

const resultSchema = z.object({
  opponentClubId: z.string().optional(),
  opponentName: z.string().trim().max(60).optional(),
  playedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the match date."),
  venue: z.string().trim().max(80).optional(),
  competition: z.string().trim().max(80).optional(),
  goalsFor: z.coerce.number().int("Enter whole numbers for the score.").min(0).max(99),
  goalsAgainst: z.coerce.number().int("Enter whole numbers for the score.").min(0).max(99),
});

export async function postResult(_prev: FormState, formData: FormData): Promise<FormState> {
  const club = await requireClub();
  const fail = (error: string): FormState => ({ error, values: rawValues(formData) });
  const parsed = resultSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const d = parsed.data;

  const today = new Date().toISOString().slice(0, 10);
  if (d.playedOn > today) return fail("The match date cannot be in the future.");

  const db = await getDb();
  let opponentName = d.opponentName ?? "";
  let opponentClubId: string | null = null;
  if (d.opponentClubId) {
    if (d.opponentClubId === club.id) return fail("Choose a different club as the opponent.");
    const [opp] = await db.select({ id: schema.clubs.id, name: schema.clubs.name }).from(schema.clubs).where(eq(schema.clubs.id, d.opponentClubId));
    if (!opp) return fail("That opponent club was not found.");
    opponentClubId = opp.id;
    opponentName = opp.name;
  }
  if (opponentName.length < 2) return fail("Enter the opponent's name.");

  // Individual contributions, only for players in this club's squad.
  const squad = await getSquad(club.id);
  const rows: { playerId: string; goals: number; assists: number }[] = [];
  let scorerGoals = 0;
  for (const p of squad) {
    const g = Number(formData.get(`g_${p.id}`) || 0);
    const a = Number(formData.get(`a_${p.id}`) || 0);
    if (!Number.isInteger(g) || !Number.isInteger(a) || g < 0 || a < 0 || g > 20 || a > 20) return fail(`Check the goals and assists for ${p.name}.`);
    if (g > 0 || a > 0) { rows.push({ playerId: p.id, goals: g, assists: a }); scorerGoals += g; }
  }
  if (scorerGoals > d.goalsFor) return fail(`Scorers add up to ${scorerGoals} goals but the score is ${d.goalsFor}.`);

  const matchId = await db.transaction(async (tx) => {
    const [m] = await tx.insert(schema.matches).values({
      clubId: club.id, opponentName, opponentClubId, playedOn: d.playedOn,
      venue: d.venue || null, competition: d.competition || null, goalsFor: d.goalsFor, goalsAgainst: d.goalsAgainst,
      involvesMinors: formData.get("involvesMinors") === "on",
      guardianConsentVideo: formData.get("guardianConsentVideo") === "on",
    }).returning({ id: schema.matches.id });
    if (rows.length) await tx.insert(schema.matchPlayers).values(rows.map((r) => ({ ...r, matchId: m.id })));
    return m.id;
  });

  revalidatePath("/dashboard");
  revalidatePath(`/clubs/${club.slug}`);
  return { values: { matchId } };
}

/** Only the opponent club can confirm or dispute a result posted against it. */
/** The fixture this match record came from, if any. Official fixture results are owned by the organiser. */
async function fixtureOf(matchId: string) {
  const db = await getDb();
  const [f] = await db.select({ id: schema.fixtures.id }).from(schema.fixtures).where(eq(schema.fixtures.matchId, matchId));
  return f ?? null;
}

export async function confirmResult(matchId: string, decision: "confirmed" | "disputed") {
  const club = await requireClub();
  if (decision !== "confirmed" && decision !== "disputed") return;
  if (await fixtureOf(matchId)) return; // an official result: corrections go through the organiser
  const db = await getDb();
  await db.update(schema.matches).set({ status: decision })
    .where(and(eq(schema.matches.id, matchId), eq(schema.matches.opponentClubId, club.id)));
  revalidatePath("/dashboard");
  revalidatePath(`/matches/${matchId}`);
}

export async function deleteMatch(matchId: string) {
  const club = await requireClub();
  const match = await getMatch(matchId);
  if (!match || match.clubId !== club.id) return;
  if (await fixtureOf(match.id)) return; // official results stay; the organiser corrects them
  const vids = await getMatchVideos(match.id);
  await removeDerivedFiles(vids.map((v) => v.id));
  for (const v of vids) { await storage.remove(v.storageKey); if (v.thumbKey) await storage.remove(v.thumbKey); }
  const db = await getDb();
  await db.delete(schema.matches).where(eq(schema.matches.id, match.id));
  revalidatePath("/dashboard");
  revalidatePath(`/clubs/${club.slug}`);
}

/** After a dispute is settled off-platform, the posting club can send the result back for confirmation. */
export async function resendDisputed(matchId: string) {
  const club = await requireClub();
  const db = await getDb();
  await db.update(schema.matches).set({ status: "unverified" }).where(and(eq(schema.matches.id, matchId), eq(schema.matches.clubId, club.id), eq(schema.matches.status, "disputed")));
  revalidatePath("/dashboard");
  revalidatePath(`/matches/${matchId}`);
}

/**
 * Scorers for a match that came from an official fixture. Each club records its own players only, and their goals
 * cannot add up to more than that club's score. Minutes and ratings already recorded are kept.
 */
export async function setMatchSheet(matchId: string, _p: FormState, formData: FormData): Promise<FormState> {
  const club = await requireClub();
  const match = await getMatch(matchId);
  if (!match || !(await fixtureOf(match.id))) return { error: "Scorers for this match are recorded with the result." };
  const side = match.clubId === club.id ? "home" : match.opponentClubId === club.id ? "away" : null;
  if (!side) return { error: "Only the two clubs in this match can add scorers." };
  const score = side === "home" ? match.goalsFor : match.goalsAgainst;
  const squad = await getSquad(club.id);
  const rows: { playerId: string; goals: number; assists: number }[] = [];
  let total = 0;
  for (const p of squad) {
    const g = Number(formData.get(`g_${p.id}`) || 0), a = Number(formData.get(`a_${p.id}`) || 0);
    if (!Number.isInteger(g) || !Number.isInteger(a) || g < 0 || a < 0 || g > 20 || a > 20) return { error: `Check the goals and assists for ${p.name}.`, values: rawValues(formData) };
    rows.push({ playerId: p.id, goals: g, assists: a }); total += g;
  }
  if (total > score) return { error: `Your scorers add up to ${total} goals but your score was ${score}.`, values: rawValues(formData) };
  const db = await getDb();
  await db.transaction(async (tx) => {
    for (const r of rows) {
      if (r.goals || r.assists) await tx.insert(schema.matchPlayers).values({ matchId, ...r }).onConflictDoUpdate({ target: [schema.matchPlayers.matchId, schema.matchPlayers.playerId], set: { goals: r.goals, assists: r.assists } });
      else await tx.update(schema.matchPlayers).set({ goals: 0, assists: 0 }).where(and(eq(schema.matchPlayers.matchId, matchId), eq(schema.matchPlayers.playerId, r.playerId)));
    }
  });
  revalidatePath(`/matches/${matchId}`);
  return { values: { saved: String(Date.now()) } };
}
