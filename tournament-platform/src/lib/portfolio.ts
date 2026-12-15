import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { publicOk } from "@/lib/analysis-publish";
import { ageFrom, AVAILABILITY } from "@/lib/player-onboarding-options";
import { playerStats } from "@/lib/player-studio";

/**
 * What a visitor may see about a player. Returns null unless the player is public (not hidden, switched on, adult or guardian-confirmed).
 * A minor's portfolio is the minimum: no town, no current team, no availability. Player-written facts are kept apart from recorded ones.
 */
export async function publicPortfolio(code: string) {
  if (!/^GSN-[A-Z0-9]{6}$/.test(code)) return null;
  const db = await getDb();
  const [r] = await db.select({ p: S.players, club: S.clubs.name, clubSlug: S.clubs.slug }).from(S.players).leftJoin(S.clubs, eq(S.clubs.id, S.players.clubId)).where(eq(S.players.publicCode, code));
  if (!r || !publicOk(r.p)) return null;
  const p = r.p, age = ageFrom(p.dateOfBirth), minor = age < 18;
  const st = await playerStats(p.id);
  return {
    code, name: p.name, position: p.position, photoKey: p.photoKey, minor, age,
    submitted: { altPositions: p.altPositions, foot: p.preferredFoot, heightCm: p.heightCm, level: p.playingLevel, status: p.playingStatus, experienceYears: p.experienceYears,
      place: minor ? null : [p.locationCity, p.locationCountry].filter(Boolean).join(", ") || null, nationality: p.nationality,
      currentTeam: minor ? null : p.currentTeamName, previousTeams: minor ? [] : ((p.previousTeams as { name: string; from?: number; to?: number }[] | null) ?? []),
      achievements: p.achievements, aspirations: p.aspirations },
    recorded: { team: r.club, teamSlug: r.clubSlug, matches: st.matches, goals: st.goals, assists: st.assists },
    availability: !minor && p.availabilityVisibility === "public" && p.availability !== "unavailable" ? AVAILABILITY[p.availability as keyof typeof AVAILABILITY] ?? null : null,
  };
}
export type Portfolio = NonNullable<Awaited<ReturnType<typeof publicPortfolio>>>;
