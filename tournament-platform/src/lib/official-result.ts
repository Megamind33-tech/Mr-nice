import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { nextKnockoutSlot } from "@/lib/edition-fixtures";

type Fixture = typeof S.fixtures.$inferSelect;
type Edition = typeof S.competitionSeasons.$inferSelect;
type Competition = typeof S.competitions.$inferSelect;

/**
 * Makes a fixture's result official: the score, the knockout winner moving on, the edition starting, and the linked
 * match record. Used by the organiser's result form and by the match official's full-time whistle.
 * Callers check permission and the knockout "cannot change once the next round is played" rule first.
 * Returns the match record id.
 */
export async function writeOfficialResult(f: Fixture, e: Edition, c: Competition, home: number, away: number, winner: string | null,
  scorers?: { playerId: string; goals: number; assists: number }[]) {
  const db = await getDb();
  return db.transaction(async (tx) => {
    await tx.update(S.fixtures).set({ homeScore: home, awayScore: away, winnerTeamId: winner, status: "played", confirmedAt: new Date(), minute: "FT" }).where(eq(S.fixtures.id, f.id));
    if (c.format === "knockout" && winner) {
      const n = nextKnockoutSlot(f.round, f.slot);
      await tx.update(S.fixtures).set(n.side === "home" ? { homeTeamId: winner } : { awayTeamId: winner })
        .where(and(eq(S.fixtures.competitionSeasonId, f.competitionSeasonId), eq(S.fixtures.round, n.round), eq(S.fixtures.slot, n.slot)));
    }
    if (e.status === "scheduled") await tx.update(S.competitionSeasons).set({ status: "in_progress" }).where(eq(S.competitionSeasons.id, e.id));
    const matchId = await linkMatch(tx, f, home, away, c.name);
    if (matchId && scorers) {
      // The official's goal log is the record: players it names get those numbers; others on this match drop to zero goals.
      await tx.update(S.matchPlayers).set({ goals: 0, assists: 0 }).where(eq(S.matchPlayers.matchId, matchId));
      for (const r of scorers) await tx.insert(S.matchPlayers).values({ matchId, ...r })
        .onConflictDoUpdate({ target: [S.matchPlayers.matchId, S.matchPlayers.playerId], set: { goals: r.goals, assists: r.assists } });
    }
    return matchId;
  });
}

type Tx = Parameters<Parameters<Awaited<ReturnType<typeof getDb>>["transaction"]>[0]>[0];

/**
 * An official fixture result is also a match record, so it counts where club-posted results count: player stats,
 * club ratings (Elo), the match library and video evidence. The home club owns the record; the competition's officials record
 * scorers (on the match page, or from the match official's goal log). Recording the result again updates the same record. The result is official, so the
 * record is "confirmed" without the opponent's confirmation step.
 */
async function linkMatch(tx: Tx, f: typeof S.fixtures.$inferSelect, home: number, away: number, competition: string) {
  const [h] = await tx.select({ clubId: S.teams.clubId }).from(S.teams).where(eq(S.teams.id, f.homeTeamId!));
  const [a] = await tx.select({ clubId: S.teams.clubId, name: S.clubs.name }).from(S.teams).innerJoin(S.clubs, eq(S.clubs.id, S.teams.clubId)).where(eq(S.teams.id, f.awayTeamId!));
  if (!h || !a) return null;
  const values = { goalsFor: home, goalsAgainst: away, status: "confirmed" as const };
  if (f.matchId) { await tx.update(S.matches).set(values).where(eq(S.matches.id, f.matchId)); return f.matchId; }
  const today = new Date().toISOString().slice(0, 10);
  const day = f.kickoffAt ? f.kickoffAt.toISOString().slice(0, 10) : today;
  const [m] = await tx.insert(S.matches).values({
    ...values, clubId: h.clubId, opponentName: a.name, opponentClubId: a.clubId === h.clubId ? null : a.clubId,
    playedOn: day > today ? today : day, venue: f.venue, competition,
  }).returning({ id: S.matches.id });
  await tx.update(S.fixtures).set({ matchId: m.id }).where(eq(S.fixtures.id, f.id));
  return m.id;
}

