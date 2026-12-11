/**
 * Fixtures for a competition edition (governance model). Pure: no database access.
 * League (and groups_knockout, played as one group for now): round robin, repeated for each leg with home and away swapped.
 * Knockout: a seeded single-elimination bracket; byes are decided at once.
 */
import { knockoutFixtures, leagueFixtures, roundName } from "./tournament.ts";

export type PlannedFixture = {
  round: number; slot: number; stage: string;
  homeTeamId: string | null; awayTeamId: string | null;
  /** Set for a bye: the team goes through without playing. */
  winnerTeamId: string | null;
  status: "scheduled" | "played";
};

export function planFixtures(format: "league" | "knockout" | "groups_knockout", seededTeamIds: string[], legs: number): PlannedFixture[] {
  if (seededTeamIds.length < 2) throw new Error("At least two teams are needed.");
  if (format === "knockout") {
    const bracket = knockoutFixtures(seededTeamIds);
    const rounds = Math.max(...bracket.map((f) => f.round));
    return bracket.map((f) => ({
      round: f.round, slot: f.slot, stage: roundName(f.round, rounds),
      homeTeamId: f.homeId, awayTeamId: f.awayId, winnerTeamId: f.done ? f.winnerId : null, status: f.done ? "played" : "scheduled",
    }));
  }
  const once = leagueFixtures(seededTeamIds);
  const perLeg = Math.max(...once.map((f) => f.round));
  const out: PlannedFixture[] = [];
  for (let leg = 0; leg < legs; leg++) for (const f of once) {
    const round = leg * perLeg + f.round;
    out.push({ round, slot: f.slot, stage: `Matchday ${round}`, homeTeamId: leg % 2 ? f.awayId : f.homeId, awayTeamId: leg % 2 ? f.homeId : f.awayId, winnerTeamId: null, status: "scheduled" });
  }
  return out;
}

/** In a knockout, where the winner of (round, slot) plays next. */
export function nextKnockoutSlot(round: number, slot: number) {
  return { round: round + 1, slot: Math.floor(slot / 2), side: slot % 2 === 0 ? ("home" as const) : ("away" as const) };
}
