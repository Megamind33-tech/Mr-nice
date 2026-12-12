"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/db";
import { requireClub } from "@/lib/guard";
import { orgFor } from "@/lib/org-data";
import { getMatch, getMatchVideos, getSquad } from "@/lib/data";
import { removeDerivedFiles } from "@/lib/video-process";
import { storage } from "@/lib/storage";
import { rawValues } from "@/lib/form";
import type { FormState } from "./auth";



async function fixtureOf(matchId: string) {
  const db = await getDb();
  const [f] = await db.select({ id: schema.fixtures.id, org: schema.organizations.slug, homeTeamId: schema.fixtures.homeTeamId, awayTeamId: schema.fixtures.awayTeamId }).from(schema.fixtures)
    .innerJoin(schema.competitionSeasons, eq(schema.competitionSeasons.id, schema.fixtures.competitionSeasonId))
    .innerJoin(schema.competitions, eq(schema.competitions.id, schema.competitionSeasons.competitionId))
    .innerJoin(schema.organizations, eq(schema.organizations.id, schema.competitions.organizationId))
    .where(eq(schema.fixtures.matchId, matchId));
  return f ?? null;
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


/**
 * Scorers for a match that came from an official fixture, recorded by the organiser's officials (the same people who
 * can make results official). One side at a time; goals cannot add up to more than that side's score.
 * Minutes and ratings already recorded are kept.
 */
export async function setMatchSheet(matchId: string, _p: FormState, formData: FormData): Promise<FormState> {
  const match = await getMatch(matchId);
  const fx = match && await fixtureOf(match.id);
  if (!match || !fx) return { error: "Scorers for this match are recorded with the result." };
  if (!(await orgFor(fx.org, "confirm_results"))) return { error: "Only the competition's officials can record scorers." };
  const side = formData.get("side") === "away" ? "away" : "home";
  const clubId = side === "home" ? match.clubId : match.opponentClubId;
  if (!clubId) return { error: "That side has no club on this platform." };
  const score = side === "home" ? match.goalsFor : match.goalsAgainst;
  const club = { id: clubId };
  const squad = await getSquad(club.id);
  const rows: { playerId: string; goals: number; assists: number }[] = [];
  let total = 0;
  for (const p of squad) {
    const g = Number(formData.get(`g_${p.id}`) || 0), a = Number(formData.get(`a_${p.id}`) || 0);
    if (!Number.isInteger(g) || !Number.isInteger(a) || g < 0 || a < 0 || g > 20 || a > 20) return { error: `Check the goals and assists for ${p.name}.`, values: rawValues(formData) };
    rows.push({ playerId: p.id, goals: g, assists: a }); total += g;
  }
  if (total > score) return { error: `Scorers add up to ${total} goals but the score was ${score}.`, values: rawValues(formData) };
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
