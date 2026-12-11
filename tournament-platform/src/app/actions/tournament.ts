"use server";

import { and, asc, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getRatings } from "@/lib/elo";
import { requireClub } from "@/lib/guard";
import { rawValues } from "@/lib/form";
import { toCents } from "@/lib/site-data";
import { knockoutFixtures, leagueFixtures, resultWinner, type Fx } from "@/lib/tournament";
import type { FormState } from "./auth";

const S = schema;
const bump = (id: string) => { revalidatePath(`/tournaments/${id}`); revalidatePath("/tournaments"); };

const create = z.object({
  name: z.string().trim().min(3, "Name the tournament.").max(100),
  format: z.enum(["knockout", "league"], { message: "Choose a format." }),
  description: z.string().trim().max(2000),
  startsOn: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Choose a valid date."),
  location: z.string().trim().max(120),
  maxTeams: z.coerce.number().int().min(2, "At least 2 teams.").max(64, "At most 64 teams."),
  fee: z.string().trim().regex(/^(\d+(\.\d{1,2})?)?$/, "Entry fee must be a number."),
  payInstructions: z.string().trim().max(600),
});

export async function createTournament(_p: FormState, fd: FormData): Promise<FormState> {
  const club = await requireClub();
  const parsed = create.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  const d = parsed.data;
  const [t] = await (await getDb()).insert(S.tournaments).values({
    organiserId: club.id, name: d.name, format: d.format, description: d.description || null, startsOn: d.startsOn || null, location: d.location || null,
    maxTeams: d.maxTeams, entryFeeCents: d.fee ? toCents(d.fee) : 0, currency: club.currency, payInstructions: d.payInstructions || club.payInstructions || null,
  }).returning({ id: S.tournaments.id });
  redirect(`/tournaments/${t.id}`);
}

async function organised(id: string) {
  const club = await requireClub();
  const db = await getDb();
  const [t] = await db.select().from(S.tournaments).where(and(eq(S.tournaments.id, id), eq(S.tournaments.organiserId, club.id)));
  return { club, db, t: t ?? null };
}

export async function enterTournament(id: string): Promise<FormState> {
  const club = await requireClub();
  const db = await getDb();
  const [t] = await db.select().from(S.tournaments).where(eq(S.tournaments.id, id));
  if (!t) return { error: "Tournament not found." };
  if (t.status !== "open") return { error: "Registration is closed." };
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(S.tournamentEntries).where(and(eq(S.tournamentEntries.tournamentId, id), ne(S.tournamentEntries.status, "rejected")));
  if (n >= t.maxTeams) return { error: "This tournament is full." };
  const [dup] = await db.select().from(S.tournamentEntries).where(and(eq(S.tournamentEntries.tournamentId, id), eq(S.tournamentEntries.clubId, club.id)));
  if (dup) return { error: dup.status === "rejected" ? "The organiser declined your entry." : "Your club has already entered." };
  await db.insert(S.tournamentEntries).values({ tournamentId: id, clubId: club.id, status: "accepted" });
  bump(id);
  return { values: { entered: "1" } };
}

export async function withdrawEntry(id: string, clubId: string) {
  const { club, db, t } = await (async () => { const c = await requireClub(); const db = await getDb(); const [t] = await db.select().from(S.tournaments).where(eq(S.tournaments.id, id)); return { club: c, db, t }; })();
  if (!t || t.status !== "open") return;
  if (club.id !== clubId && club.id !== t.organiserId) return;
  await db.delete(S.tournamentEntries).where(and(eq(S.tournamentEntries.tournamentId, id), eq(S.tournamentEntries.clubId, clubId)));
  bump(id);
}

export async function markPaid(id: string, clubId: string, paid: boolean) {
  const { db, t } = await organised(id);
  if (!t) return;
  await db.update(S.tournamentEntries).set({ paid }).where(and(eq(S.tournamentEntries.tournamentId, id), eq(S.tournamentEntries.clubId, clubId)));
  bump(id);
}

export async function startTournament(id: string) {
  const { db, t } = await organised(id);
  if (!t || t.status !== "open") return;
  const entries = await db.select().from(S.tournamentEntries).where(and(eq(S.tournamentEntries.tournamentId, id), eq(S.tournamentEntries.status, "accepted"))).orderBy(asc(S.tournamentEntries.createdAt));
  if (entries.length < 2) return;
  const ratings = await getRatings();
  const ids = entries.map((e) => e.clubId).sort((a, b) => (ratings.get(b)?.rating ?? 1000) - (ratings.get(a)?.rating ?? 1000)); // seeds by rating, best first
  const fx: Fx[] = t.format === "knockout" ? knockoutFixtures(ids) : leagueFixtures(ids);
  await db.transaction(async (tx) => {
    await tx.insert(S.tournamentMatches).values(fx.map((m) => ({ tournamentId: id, round: m.round, slot: m.slot, homeId: m.homeId, awayId: m.awayId, homeGoals: m.homeGoals, awayGoals: m.awayGoals, winnerId: m.winnerId, done: m.done })));
    await tx.update(S.tournaments).set({ status: "running" }).where(eq(S.tournaments.id, id));
  });
  bump(id);
}

const score = z.object({ hg: z.coerce.number().int().min(0).max(99), ag: z.coerce.number().int().min(0).max(99), pen: z.string().optional(), on: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).optional() });

export async function recordResult(matchId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const club = await requireClub();
  const db = await getDb();
  const [m] = await db.select().from(S.tournamentMatches).where(eq(S.tournamentMatches.id, matchId));
  if (!m) return { error: "Match not found." };
  const [t] = await db.select().from(S.tournaments).where(and(eq(S.tournaments.id, m.tournamentId), eq(S.tournaments.organiserId, club.id)));
  if (!t || t.status !== "running") return { error: "Only the organiser can record results while the tournament is running." };
  if (!m.homeId || !m.awayId) return { error: "This match is waiting for earlier results." };
  const parsed = score.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Enter both scores as whole numbers.", values: rawValues(fd) };
  const { hg, ag, pen, on } = parsed.data;
  const all = await db.select().from(S.tournamentMatches).where(eq(S.tournamentMatches.tournamentId, t.id));
  let winner: string | null = null;
  if (t.format === "knockout") {
    winner = resultWinner(m.homeId, m.awayId, hg, ag, pen || null);
    if (!winner) return { error: "A knockout match cannot end level. Choose who won on penalties.", values: rawValues(fd) };
    const next = all.find((x) => x.round === m.round + 1 && x.slot === Math.floor(m.slot / 2));
    if (next?.done) return { error: "The next round has already been played, so this result is locked.", values: rawValues(fd) };
  }
  await db.transaction(async (tx) => {
    await tx.update(S.tournamentMatches).set({ homeGoals: hg, awayGoals: ag, winnerId: winner, done: true, playOn: on || null }).where(eq(S.tournamentMatches.id, matchId));
    if (t.format === "knockout") {
      const next = all.find((x) => x.round === m.round + 1 && x.slot === Math.floor(m.slot / 2));
      if (next) await tx.update(S.tournamentMatches).set(m.slot % 2 === 0 ? { homeId: winner } : { awayId: winner }).where(eq(S.tournamentMatches.id, next.id));
    }
    const left = all.filter((x) => x.id !== matchId && !x.done && (x.homeId || x.awayId) && (t.format === "league" || x.round >= 1)).length;
    const final = t.format === "knockout" ? !all.some((x) => x.round === m.round + 1) : left === 0;
    if (final) await tx.update(S.tournaments).set({ status: "done" }).where(eq(S.tournaments.id, t.id));
  });
  bump(t.id);
  return { values: { saved: String(Date.now()) } };
}

export async function deleteTournament(id: string) {
  const { db, t } = await organised(id);
  if (!t || t.status !== "open") return;
  await db.delete(S.tournaments).where(eq(S.tournaments.id, id));
  redirect("/tournaments");
}
