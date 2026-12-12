import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { getEditionDetail } from "@/lib/org-data";
import { computeStandings, type CompetitionRules, type StandingFixture } from "@/lib/governance";
import { formGuide } from "@/lib/form-guide";

const rows = <T,>(res: unknown) => (Array.isArray(res) ? res : (res as { rows: unknown[] }).rows) as T[];

/** The top of each league table this season (official results only), with each team's last five, for the overview. */
export async function tableSnapshots(editionIds: string[], top = 5) {
  const out = await Promise.all(editionIds.map(async (id) => {
    const d = await getEditionDetail(id);
    if (!d || d.c.format === "knockout") return null;
    const official = d.fixtures.filter((f) => f.confirmedAt && f.homeTeamId && f.awayTeamId && f.homeScore !== null);
    const table = computeStandings(d.entries.map((x) => x.entry.teamId),
      official.map((f) => ({ homeTeamId: f.homeTeamId!, awayTeamId: f.awayTeamId!, homeScore: f.homeScore!, awayScore: f.awayScore!, status: f.status === "forfeit" ? "forfeit" : "played", winnerTeamId: f.winnerTeamId }) as StandingFixture),
      d.e.rules as CompetitionRules, new Map(d.entries.map((x) => [x.entry.teamId, x.entry.pointsDeducted])));
    const played = official.map((f) => ({ round: f.round, homeTeamId: f.homeTeamId!, awayTeamId: f.awayTeamId!, homeScore: f.homeScore!, awayScore: f.awayScore!, winnerTeamId: f.winnerTeamId }));
    const team = new Map(d.entries.map((x) => [x.entry.teamId, x]));
    return {
      id, name: d.c.name, size: table.length,
      rows: table.slice(0, top).map((r) => { const x = team.get(r.teamId)!; return { position: r.position, teamId: r.teamId, name: x.club === x.team ? x.club : `${x.club} ${x.team}`, accent: x.accent, logoKey: x.logoKey, played: r.played, difference: r.difference, points: r.points, form: formGuide(r.teamId, played) }; }),
    };
  }));
  return out.filter((t): t is NonNullable<typeof t> => !!t);
}

/** Latest official results with club colours, newest first. */
export async function recentOfficial(orgId: string, limit = 6) {
  const res = await (await getDb()).execute(sql`select f.id, f.home_score as "homeScore", f.away_score as "awayScore", f.confirmed_at as "confirmedAt", f.match_id as "matchId", f.winner_team_id = f.home_team_id as "homeWon", f.winner_team_id = f.away_team_id as "awayWon",
      c.name as competition, hc.name as home, ac.name as away, hc.accent as "homeAccent", ac.accent as "awayAccent", hc.logo_key as "homeLogo", ac.logo_key as "awayLogo"
    from fixtures f join competition_seasons cs on cs.id = f.competition_season_id join competitions c on c.id = cs.competition_id
      join teams ht on ht.id = f.home_team_id join clubs hc on hc.id = ht.club_id join teams at2 on at2.id = f.away_team_id join clubs ac on ac.id = at2.club_id
    where c.organization_id = ${orgId} and f.confirmed_at is not null and f.home_score is not null
    order by f.confirmed_at desc limit ${limit}`);
  return rows<{ id: string; homeScore: number; awayScore: number; matchId: string | null; homeWon: boolean | null; awayWon: boolean | null; competition: string; home: string; away: string; homeAccent: string; awayAccent: string; homeLogo: string | null; awayLogo: string | null }>(res);
}

/**
 * Cards shown by match officials in this organisation's games. This is the record disciplinary decisions start from;
 * suspensions themselves are not modelled yet.
 */
export async function disciplineLog(orgId: string, limit = 8) {
  const res = await (await getDb()).execute(sql`select e.id, e.kind, e.minute, e.created_at as "at", p.name as player, cl.name as club, c.name as competition, f.id as "fixtureId"
    from fixture_events e join fixtures f on f.id = e.fixture_id join competition_seasons cs on cs.id = f.competition_season_id join competitions c on c.id = cs.competition_id
      join teams t on t.id = (case when e.side = 'home' then f.home_team_id else f.away_team_id end) join clubs cl on cl.id = t.club_id
      left join players p on p.id = e.player_id
    where c.organization_id = ${orgId} and e.kind in ('yellow','red')
    order by e.created_at desc limit ${limit}`);
  const list = rows<{ id: string; kind: "yellow" | "red"; minute: string | null; player: string | null; club: string; competition: string; fixtureId: string }>(res);
  const [t] = rows<{ yellow: number; red: number }>(await (await getDb()).execute(sql`select count(*) filter (where e.kind = 'yellow')::int as yellow, count(*) filter (where e.kind = 'red')::int as red
    from fixture_events e join fixtures f on f.id = e.fixture_id join competition_seasons cs on cs.id = f.competition_season_id join competitions c on c.id = cs.competition_id
    where c.organization_id = ${orgId} and e.kind in ('yellow','red')`));
  return { list, ...t };
}

/** How many unplayed games have an appointed match official. */
export async function officialsCoverage(orgId: string) {
  const [r] = rows<{ games: number; staffed: number }>(await (await getDb()).execute(sql`select count(*)::int as games, count(f.official_user_id)::int as staffed
    from fixtures f join competition_seasons cs on cs.id = f.competition_season_id join competitions c on c.id = cs.competition_id
    where c.organization_id = ${orgId} and f.confirmed_at is null and f.home_team_id is not null and f.away_team_id is not null and cs.status in ('scheduled','in_progress')`));
  return r;
}
