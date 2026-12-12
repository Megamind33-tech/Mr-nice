"use server";

import { createHash, randomBytes } from "node:crypto";
import { and, asc, eq, isNotNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { appUrl, sendEmail } from "@/lib/email";
import { rawValues } from "@/lib/form";
import { ORG_ROLES, canTransition, fitsAgeGroup, validateRules, type CompetitionRules, type StatusOf, type Tiebreaker } from "@/lib/governance";
import { nextKnockoutSlot, planFixtures } from "@/lib/edition-fixtures";
import { requireClub } from "@/lib/guard";
import { orgFor } from "@/lib/org-data";
import type { FormState } from "./auth";

const ok = (): FormState => ({ values: { saved: String(Date.now()) } });
const UUID = /^[0-9a-f-]{36}$/i;
const sha = (t: string) => createHash("sha256").update(t).digest("hex");

/* ----------------------------------------------------------------------------- Player registrations */

/** A club asks to register a player for one of its teams with an organisation for a season. */
export async function registerPlayer(_p: FormState, fd: FormData): Promise<FormState> {
  const club = await requireClub();
  const [playerId, teamId, affiliationId] = ["playerId", "teamId", "affiliationId"].map((k) => String(fd.get(k) ?? ""));
  if (![playerId, teamId, affiliationId].every((x) => UUID.test(x))) return { error: "Choose a season, a team and a player.", values: rawValues(fd) };
  const db = await getDb();
  const [aff] = await db.select({ a: S.clubAffiliations, s: S.seasons }).from(S.clubAffiliations).innerJoin(S.seasons, eq(S.seasons.id, S.clubAffiliations.seasonId))
    .where(and(eq(S.clubAffiliations.id, affiliationId), eq(S.clubAffiliations.clubId, club.id)));
  const [player] = await db.select().from(S.players).where(and(eq(S.players.id, playerId), eq(S.players.clubId, club.id)));
  const [team] = await db.select().from(S.teams).where(and(eq(S.teams.id, teamId), eq(S.teams.clubId, club.id)));
  if (!aff || !player || !team) return { error: "Season, team or player not found.", values: rawValues(fd) };
  if (aff.a.status === "rejected" || aff.a.status === "suspended") return { error: "Your club is not accepted by this organisation for the season." };
  if (aff.s.status === "completed" || aff.s.status === "archived") return { error: "This season has finished." };
  if (!fitsAgeGroup(team.ageGroup, player.dateOfBirth, aff.s.ageCutoffOn)) return { error: `${player.name} is too old for ${team.name} (${team.ageGroup}) this season.`, values: rawValues(fd) };
  const [dup] = await db.select({ id: S.playerRegistrations.id }).from(S.playerRegistrations)
    .where(and(eq(S.playerRegistrations.playerId, player.id), eq(S.playerRegistrations.organizationId, aff.a.organizationId), eq(S.playerRegistrations.seasonId, aff.s.id), sql`${S.playerRegistrations.status} in ('pending','approved')`));
  if (dup) return { error: `${player.name} is already registered or waiting for this season.`, values: rawValues(fd) };
  await db.insert(S.playerRegistrations).values({ playerId: player.id, teamId: team.id, organizationId: aff.a.organizationId, seasonId: aff.s.id });
  revalidatePath("/dashboard/competitions");
  return ok();
}

export async function decideRegistration(slug: string, regId: string, to: StatusOf<"registration">) {
  const ctx = await orgFor(slug, "approve_registrations");
  if (!ctx) return;
  const db = await getDb();
  const [r] = await db.select().from(S.playerRegistrations).where(and(eq(S.playerRegistrations.id, regId), eq(S.playerRegistrations.organizationId, ctx.org.id)));
  if (!r || !canTransition("registration", r.status as StatusOf<"registration">, to)) return;
  const prefix = (ctx.org.shortName ?? ctx.org.slug.slice(0, 4)).toUpperCase().replace(/[^A-Z0-9]/g, "");
  try {
    await db.update(S.playerRegistrations).set(
      to === "approved" ? { status: to, approvedBy: ctx.user.id, approvedAt: new Date(), registrationNumber: r.registrationNumber ?? `${prefix}-${randomBytes(3).toString("hex").toUpperCase()}` }
        : to === "ended" ? { status: to, endedAt: new Date() } : { status: to },
    ).where(eq(S.playerRegistrations.id, r.id));
  } catch { return; /* already approved elsewhere this season: the unique index refuses a second */ }
  revalidatePath(`/org/${slug}/seasons/${r.seasonId}`); revalidatePath(`/org/${slug}`, "layout");
}

/* ----------------------------------------------------------------------------- Edition status, fixtures and results */

async function editionOf(slug: string, editionId: string, action: "manage_competitions" | "confirm_results") {
  const ctx = await orgFor(slug, action);
  if (!ctx) return null;
  const db = await getDb();
  const [row] = await db.select({ e: S.competitionSeasons, c: S.competitions }).from(S.competitionSeasons)
    .innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
    .where(and(eq(S.competitionSeasons.id, editionId), eq(S.competitions.organizationId, ctx.org.id)));
  return row ? { ...ctx, db, ...row } : null;
}

/**
 * Moves an edition to a new status. Closing registration draws the fixtures from the accepted teams;
 * reopening it removes them while no result has been recorded. Returns a message when the move is refused.
 */
export async function changeEdition(slug: string, editionId: string, to: StatusOf<"competitionSeason">): Promise<FormState> {
  const x = await editionOf(slug, editionId, "manage_competitions");
  if (!x) return { error: "You cannot manage this competition." };
  const from = x.e.status as StatusOf<"competitionSeason">;
  if (!canTransition("competitionSeason", from, to)) return { error: "That change is not possible now." };
  const { db } = x;
  const played = await db.select({ id: S.fixtures.id }).from(S.fixtures).where(and(eq(S.fixtures.competitionSeasonId, editionId), isNotNull(S.fixtures.confirmedAt))).limit(1);
  if (to === "scheduled") {
    const teams = await db.select({ teamId: S.competitionEntries.teamId }).from(S.competitionEntries)
      .where(and(eq(S.competitionEntries.competitionSeasonId, editionId), eq(S.competitionEntries.status, "accepted")))
      .orderBy(asc(S.competitionEntries.seed), asc(S.competitionEntries.createdAt));
    if (teams.length < 2) return { error: "Accept at least two teams before closing registration." };
    const rules = x.e.rules as CompetitionRules;
    const plan = planFixtures(x.c.format as "league", teams.map((t) => t.teamId), rules.legs ?? 2);
    await db.transaction(async (tx) => {
      await tx.delete(S.fixtures).where(eq(S.fixtures.competitionSeasonId, editionId));
      await tx.insert(S.fixtures).values(plan.map((f) => ({ ...f, competitionSeasonId: editionId, confirmedAt: f.status === "played" ? new Date() : null })));
      await tx.update(S.competitionSeasons).set({ status: to }).where(eq(S.competitionSeasons.id, editionId));
    });
  } else {
    if (from === "scheduled" && to === "registration") {
      if (played.length) return { error: "Results are already recorded, so the fixtures cannot be redrawn." };
      await db.delete(S.fixtures).where(eq(S.fixtures.competitionSeasonId, editionId));
    }
    await db.update(S.competitionSeasons).set({ status: to }).where(eq(S.competitionSeasons.id, editionId));
  }
  revalidatePath(`/org/${slug}/seasons/${x.e.seasonId}`); revalidatePath(`/org/${slug}`, "layout"); revalidatePath(`/competitions/${editionId}`);
  return ok();
}

const scoreSchema = z.object({
  home: z.coerce.number().int().min(0, "Scores cannot be negative.").max(999),
  away: z.coerce.number().int().min(0, "Scores cannot be negative.").max(999),
  winner: z.string().optional(),
});

/** Records an official result. In a knockout the winner moves into the next round. */
export async function recordResult(slug: string, fixtureId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const db = await getDb();
  const [f] = await db.select().from(S.fixtures).where(eq(S.fixtures.id, fixtureId));
  if (!f) return { error: "Fixture not found." };
  const x = await editionOf(slug, f.competitionSeasonId, "confirm_results");
  if (!x) return { error: "You cannot record results for this competition." };
  if (x.e.status !== "scheduled" && x.e.status !== "in_progress") return { error: "Results can be recorded once fixtures are out and until the competition finishes." };
  if (!f.homeTeamId || !f.awayTeamId) return { error: "Both teams must be known first." };
  const parsed = scoreSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  const { home, away } = parsed.data;
  const knockout = x.c.format === "knockout";
  let winner: string | null = home > away ? f.homeTeamId : away > home ? f.awayTeamId : null;
  if (knockout && !winner) {
    winner = parsed.data.winner === f.homeTeamId || parsed.data.winner === f.awayTeamId ? parsed.data.winner : null;
    if (!winner) return { error: "A cup game cannot end level: choose who went through.", values: rawValues(fd) };
  }
  if (knockout && f.confirmedAt && f.winnerTeamId !== winner) {
    const n = nextKnockoutSlot(f.round, f.slot);
    const [next] = await db.select().from(S.fixtures).where(and(eq(S.fixtures.competitionSeasonId, f.competitionSeasonId), eq(S.fixtures.round, n.round), eq(S.fixtures.slot, n.slot)));
    if (next?.confirmedAt) return { error: "The next round is already played, so the winner of this game cannot change." };
  }
  await db.transaction(async (tx) => {
    await tx.update(S.fixtures).set({ homeScore: home, awayScore: away, winnerTeamId: knockout ? winner : null, status: "played", confirmedAt: new Date() }).where(eq(S.fixtures.id, f.id));
    if (knockout && winner) {
      const n = nextKnockoutSlot(f.round, f.slot);
      await tx.update(S.fixtures).set(n.side === "home" ? { homeTeamId: winner } : { awayTeamId: winner })
        .where(and(eq(S.fixtures.competitionSeasonId, f.competitionSeasonId), eq(S.fixtures.round, n.round), eq(S.fixtures.slot, n.slot)));
    }
    if (x.e.status === "scheduled") await tx.update(S.competitionSeasons).set({ status: "in_progress" }).where(eq(S.competitionSeasons.id, x.e.id));
    await linkMatch(tx, f, home, away, x.c.name);
  });
  revalidatePath(`/competitions/${x.e.id}`); revalidatePath(`/org/${slug}/seasons/${x.e.seasonId}`); revalidatePath(`/org/${slug}`, "layout");
  return ok();
}

type Tx = Parameters<Parameters<Awaited<ReturnType<typeof getDb>>["transaction"]>[0]>[0];

/**
 * An official fixture result is also a match record, so it counts where club-posted results count: player stats,
 * club ratings (Elo), the match library and video evidence. The home club owns the record; both clubs add their own
 * scorers on the match page. Recording the result again updates the same record. The result is official, so the
 * record is "confirmed" without the opponent's confirmation step.
 */
async function linkMatch(tx: Tx, f: typeof S.fixtures.$inferSelect, home: number, away: number, competition: string) {
  const [h] = await tx.select({ clubId: S.teams.clubId }).from(S.teams).where(eq(S.teams.id, f.homeTeamId!));
  const [a] = await tx.select({ clubId: S.teams.clubId, name: S.clubs.name }).from(S.teams).innerJoin(S.clubs, eq(S.clubs.id, S.teams.clubId)).where(eq(S.teams.id, f.awayTeamId!));
  if (!h || !a) return;
  const values = { goalsFor: home, goalsAgainst: away, status: "confirmed" as const };
  if (f.matchId) { await tx.update(S.matches).set(values).where(eq(S.matches.id, f.matchId)); return; }
  const today = new Date().toISOString().slice(0, 10);
  const day = f.kickoffAt ? f.kickoffAt.toISOString().slice(0, 10) : today;
  const [m] = await tx.insert(S.matches).values({
    ...values, clubId: h.clubId, opponentName: a.name, opponentClubId: a.clubId === h.clubId ? null : a.clubId,
    playedOn: day > today ? today : day, venue: f.venue, competition,
  }).returning({ id: S.matches.id });
  await tx.update(S.fixtures).set({ matchId: m.id }).where(eq(S.fixtures.id, f.id));
}

/* ----------------------------------------------------------------------------- Rules */

const ORDERS: Record<string, Tiebreaker[]> = {
  difference: ["points", "goal_difference", "goals_for", "head_to_head", "wins"],
  head_to_head: ["points", "head_to_head", "goal_difference", "goals_for", "wins"],
};
const int = (min: number, max: number, msg: string) => z.coerce.number({ message: msg }).int(msg).min(min, msg).max(max, msg);
const rulesSchema = z.object({
  win: int(0, 10, "Points for a win must be 0 to 10."), draw: int(0, 10, "Points for a draw must be 0 to 10."), loss: int(0, 10, "Points for a loss must be 0 to 10."),
  legs: int(1, 4, "Games against each team must be 1 to 4."), maxSquad: int(1, 60, "Squad size must be 1 to 60."),
  promotion: int(0, 10, "Promotion places must be 0 to 10."), relegation: int(0, 10, "Relegation places must be 0 to 10."),
  order: z.enum(["difference", "head_to_head"], { message: "Choose how ties are broken." }),
});

export async function updateRules(slug: string, editionId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const x = await editionOf(slug, editionId, "manage_competitions");
  if (!x) return { error: "You cannot manage this competition." };
  if (x.e.status === "completed" || x.e.status === "cancelled") return { error: "This competition has finished." };
  const parsed = rulesSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  const d = parsed.data, old = x.e.rules as CompetitionRules;
  if (d.legs !== old.legs && x.e.status !== "draft" && x.e.status !== "registration") return { error: "Games against each team can only change before fixtures are drawn.", values: rawValues(fd) };
  const rules: CompetitionRules = { points: { ...old.points, win: d.win, draw: d.draw, loss: d.loss }, tiebreakers: ORDERS[d.order], legs: d.legs, maxSquad: d.maxSquad, promotionPlaces: d.promotion, relegationPlaces: d.relegation };
  const problems = validateRules(rules);
  if (problems.length) return { error: problems[0], values: rawValues(fd) };
  await x.db.update(S.competitionSeasons).set({ rules }).where(eq(S.competitionSeasons.id, editionId));
  revalidatePath(`/org/${slug}/seasons/${x.e.seasonId}`); revalidatePath(`/org/${slug}`, "layout"); revalidatePath(`/competitions/${editionId}`);
  return ok();
}

/* ----------------------------------------------------------------------------- Members and invitations */

const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  role: z.enum(ORG_ROLES, { message: "Choose a role." }),
});

export async function inviteMember(slug: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await orgFor(slug, "manage_members");
  if (!ctx) return { error: "Only an admin can invite people." };
  const parsed = inviteSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  const token = randomBytes(32).toString("base64url");
  const db = await getDb();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(S.organizationInvites)
    .where(and(eq(S.organizationInvites.organizationId, ctx.org.id), sql`${S.organizationInvites.createdAt} > now() - interval '1 day'`));
  if (n >= 30) return { error: "You have sent many invitations today. Please try again tomorrow.", values: rawValues(fd) };
  await db.insert(S.organizationInvites).values({ id: sha(token), organizationId: ctx.org.id, email: parsed.data.email, role: parsed.data.role, invitedBy: ctx.user.id, expiresAt: new Date(Date.now() + 14 * 864e5) });
  await sendEmail(parsed.data.email, `You're invited to help run ${ctx.org.name}`,
    `${ctx.user.email} invited you to join ${ctx.org.name} as ${parsed.data.role.replace("_", " ")}.\n\nAccept within 14 days: ${appUrl()}/invite/${token}\n\nSign in or create an account with this email address (${parsed.data.email}) to accept.`);
  revalidatePath(`/org/${slug}/members`); revalidatePath(`/org/${slug}`, "layout");
  return ok();
}

/** Accepts an invitation for the signed-in user whose email matches it. */
export async function acceptInvite(token: string) {
  const user = await getUser();
  if (!user) redirect(`/login`);
  const db = await getDb();
  const [inv] = await db.select({ i: S.organizationInvites, slug: S.organizations.slug }).from(S.organizationInvites)
    .innerJoin(S.organizations, eq(S.organizations.id, S.organizationInvites.organizationId)).where(eq(S.organizationInvites.id, sha(token)));
  if (!inv || inv.i.acceptedAt || inv.i.expiresAt < new Date() || inv.i.email !== user.email.toLowerCase()) return;
  await db.transaction(async (tx) => {
    await tx.insert(S.organizationMembers).values({ organizationId: inv.i.organizationId, userId: user.id, role: inv.i.role }).onConflictDoNothing();
    await tx.update(S.organizationInvites).set({ acceptedAt: new Date() }).where(eq(S.organizationInvites.id, inv.i.id));
  });
  redirect(`/org/${inv.slug}`);
}

export async function revokeInvite(slug: string, inviteId: string) {
  const ctx = await orgFor(slug, "manage_members");
  if (!ctx) return;
  await (await getDb()).delete(S.organizationInvites).where(and(eq(S.organizationInvites.id, inviteId), eq(S.organizationInvites.organizationId, ctx.org.id)));
  revalidatePath(`/org/${slug}/members`); revalidatePath(`/org/${slug}`, "layout");
}

/** Removes one role from a member. The last admin cannot be removed. */
export async function removeMember(slug: string, userId: string, role: string) {
  const ctx = await orgFor(slug, "manage_members");
  if (!ctx) return;
  const db = await getDb();
  if (role === "admin") {
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(S.organizationMembers)
      .where(and(eq(S.organizationMembers.organizationId, ctx.org.id), eq(S.organizationMembers.role, "admin")));
    if (n <= 1) return;
  }
  await db.delete(S.organizationMembers).where(and(eq(S.organizationMembers.organizationId, ctx.org.id), eq(S.organizationMembers.userId, userId), eq(S.organizationMembers.role, role)));
  revalidatePath(`/org/${slug}/members`); revalidatePath(`/org/${slug}`, "layout");
}
