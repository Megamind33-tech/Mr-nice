import "server-only";
import { cache } from "react";
import { and, eq, isNotNull } from "drizzle-orm";
import { getDb, schema } from "@/db";

export const START = 1000, K = 32;
type Game = { at: string; a: string; b: string; ga: number; gb: number };

/** Elo for clubs from confirmed results between registered clubs and finished tournament matches. Recomputed in date order, so it is always consistent. */
export const getRatings = cache(async () => {
  const db = await getDb();
  const games: Game[] = [];
  const ms = await db.select().from(schema.matches).where(and(eq(schema.matches.status, "confirmed"), isNotNull(schema.matches.opponentClubId)));
  for (const m of ms) games.push({ at: `${m.playedOn}T00:00`, a: m.clubId, b: m.opponentClubId!, ga: m.goalsFor, gb: m.goalsAgainst });
  const tms = await db.select().from(schema.tournamentMatches).where(and(eq(schema.tournamentMatches.done, true), isNotNull(schema.tournamentMatches.homeId), isNotNull(schema.tournamentMatches.awayId), isNotNull(schema.tournamentMatches.homeGoals)));
  for (const m of tms) games.push({ at: `${m.playOn ?? "2000-01-01"}T12:00`, a: m.homeId!, b: m.awayId!, ga: m.homeGoals!, gb: m.awayGoals! });
  games.sort((x, y) => x.at.localeCompare(y.at));
  const r = new Map<string, { rating: number; games: number }>();
  const get = (id: string) => r.get(id) ?? (r.set(id, { rating: START, games: 0 }), r.get(id)!);
  for (const g of games) {
    const A = get(g.a), B = get(g.b);
    const exp = 1 / (1 + 10 ** ((B.rating - A.rating) / 400));
    const score = g.ga > g.gb ? 1 : g.ga < g.gb ? 0 : 0.5;
    const d = Math.abs(g.ga - g.gb);
    const mult = d <= 1 ? 1 : d === 2 ? 1.5 : (11 + d) / 8; // bigger wins move ratings more
    const delta = K * mult * (score - exp);
    A.rating += delta; B.rating -= delta; A.games++; B.games++;
  }
  return r;
});

export async function ratingOf(clubId: string) {
  const x = (await getRatings()).get(clubId);
  return { rating: Math.round(x?.rating ?? START), games: x?.games ?? 0 };
}
