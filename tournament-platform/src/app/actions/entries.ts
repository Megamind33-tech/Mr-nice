"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { rawValues } from "@/lib/form";
import { canTransition, teamFitsCompetition, type StatusOf } from "@/lib/governance";
import { requireClub } from "@/lib/guard";
import { orgFor } from "@/lib/org-data";
import type { FormState } from "./auth";

const CLUB_PAGE = "/dashboard/competitions";
const ok = (): FormState => ({ values: { saved: String(Date.now()) } });

const teamSchema = z.object({
  name: z.string().trim().min(2, "Name the team, for example Women U17.").max(60, "The team name is too long."),
  sportId: z.string().uuid("Choose a sport."),
  gender: z.enum(["men", "women", "mixed"], { message: "Choose who plays." }),
  ageGroup: z.string().regex(/^(open|U\d{1,2})$/, "Choose an age group."),
});

export async function createTeam(_p: FormState, fd: FormData): Promise<FormState> {
  const club = await requireClub("competitions");
  const parsed = teamSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  try {
    await (await getDb()).insert(S.teams).values({ clubId: club.id, ...parsed.data });
  } catch { return { error: "Your club already has a team with this name.", values: rawValues(fd) }; }
  revalidatePath(CLUB_PAGE);
  return ok();
}

/** Enters a team. Also asks to join the organisation for the season when the club has not yet. */
export async function enterCompetition(editionId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const club = await requireClub("competitions");
  const teamId = String(fd.get("teamId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(teamId)) return { error: "Choose a team." };
  const db = await getDb();
  const [team] = await db.select().from(S.teams).where(and(eq(S.teams.id, teamId), eq(S.teams.clubId, club.id), eq(S.teams.archived, false)));
  const [ed] = await db.select({ e: S.competitionSeasons, c: S.competitions, s: S.seasons }).from(S.competitionSeasons)
    .innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId)).innerJoin(S.seasons, eq(S.seasons.id, S.competitionSeasons.seasonId))
    .where(eq(S.competitionSeasons.id, editionId));
  if (!team || !ed) return { error: "Team or competition not found." };
  if (ed.e.status !== "registration") return { error: "This competition is not taking entries." };
  const misfit = teamFitsCompetition(
    { sportId: team.sportId, gender: team.gender as "men", ageGroup: team.ageGroup },
    { sportId: ed.c.sportId, gender: ed.c.gender as "men", ageGroup: ed.c.ageGroup });
  if (misfit) return { error: misfit };
  if (ed.e.maxTeams) {
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(S.competitionEntries)
      .where(and(eq(S.competitionEntries.competitionSeasonId, editionId), eq(S.competitionEntries.status, "accepted")));
    if (n >= ed.e.maxTeams) return { error: "This competition is full." };
  }
  try {
    await db.transaction(async (tx) => {
      await tx.insert(S.clubAffiliations).values({ organizationId: ed.c.organizationId, clubId: club.id, seasonId: ed.s.id }).onConflictDoNothing();
      await tx.insert(S.competitionEntries).values({ competitionSeasonId: editionId, teamId: team.id });
    });
  } catch { return { error: "This team has already entered." }; }
  revalidatePath(CLUB_PAGE);
  return ok();
}

export async function withdrawEntry(entryId: string) {
  const club = await requireClub("competitions");
  const db = await getDb();
  const [row] = await db.select({ e: S.competitionEntries }).from(S.competitionEntries).innerJoin(S.teams, eq(S.teams.id, S.competitionEntries.teamId))
    .where(and(eq(S.competitionEntries.id, entryId), eq(S.teams.clubId, club.id)));
  if (!row || !canTransition("entry", row.e.status as StatusOf<"entry">, "withdrawn")) return;
  await db.update(S.competitionEntries).set({ status: "withdrawn" }).where(eq(S.competitionEntries.id, entryId));
  revalidatePath(CLUB_PAGE);
}

/* ----------------------------------------------------------------------------- Organiser decisions */

export async function decideAffiliation(slug: string, affiliationId: string, to: StatusOf<"affiliation">) {
  const ctx = await orgFor(slug, "approve_affiliations");
  if (!ctx) return;
  const db = await getDb();
  const [a] = await db.select().from(S.clubAffiliations).where(and(eq(S.clubAffiliations.id, affiliationId), eq(S.clubAffiliations.organizationId, ctx.org.id)));
  if (!a || !canTransition("affiliation", a.status as StatusOf<"affiliation">, to)) return;
  await db.update(S.clubAffiliations).set({ status: to, decidedBy: ctx.user.id, decidedAt: new Date() }).where(eq(S.clubAffiliations.id, a.id));
  revalidatePath(`/org/${slug}/seasons/${a.seasonId}`); revalidatePath(`/org/${slug}`, "layout");
}

/** Accepts or rejects an entry. Accepting needs an approved club and a free place. */
export async function decideEntry(slug: string, entryId: string, to: StatusOf<"entry">): Promise<void> {
  const ctx = await orgFor(slug, "manage_competitions");
  if (!ctx) return;
  const db = await getDb();
  const [row] = await db.select({ entry: S.competitionEntries, e: S.competitionSeasons, clubId: S.teams.clubId }).from(S.competitionEntries)
    .innerJoin(S.competitionSeasons, eq(S.competitionSeasons.id, S.competitionEntries.competitionSeasonId))
    .innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
    .innerJoin(S.teams, eq(S.teams.id, S.competitionEntries.teamId))
    .where(and(eq(S.competitionEntries.id, entryId), eq(S.competitions.organizationId, ctx.org.id)));
  if (!row || !canTransition("entry", row.entry.status as StatusOf<"entry">, to)) return;
  if (to === "accepted") {
    const [aff] = await db.select({ status: S.clubAffiliations.status }).from(S.clubAffiliations)
      .where(and(eq(S.clubAffiliations.clubId, row.clubId), eq(S.clubAffiliations.organizationId, ctx.org.id), eq(S.clubAffiliations.seasonId, row.e.seasonId)));
    if (aff?.status !== "approved") return;
    if (row.e.maxTeams) {
      const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(S.competitionEntries)
        .where(and(eq(S.competitionEntries.competitionSeasonId, row.e.id), inArray(S.competitionEntries.status, ["accepted"])));
      if (n >= row.e.maxTeams) return;
    }
  }
  await db.update(S.competitionEntries).set({ status: to }).where(eq(S.competitionEntries.id, entryId));
  revalidatePath(`/org/${slug}/seasons/${row.e.seasonId}`); revalidatePath(`/org/${slug}`, "layout");
}

