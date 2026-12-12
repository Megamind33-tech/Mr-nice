/**
 * Rules for the governance model (src/db/schema.ts: sports, organizations, seasons, competitions,
 * teams, fixtures, registrations). Pure functions with no database access, so they are shared by
 * server actions and tested in isolation (tests/governance.test.ts).
 */

/* ----------------------------------------------------------------------------- Sports */

export type SportProfile = {
  /** Number and length of regular periods (football 2×45, netball 4×15, basketball 4×10). */
  periods: { count: number; minutes: number };
  /** What a score counts: goals, points, runs. */
  scoreUnit: "goals" | "points" | "runs";
  /** Can a league game end level? */
  drawsAllowed: boolean;
  /** How a level knockout game is settled. */
  knockoutTiebreak: Array<"extra_time" | "penalties" | "overtime" | "golden_goal" | "replay">;
  positions: string[];
  /** Players on the field per side, and the matchday squad limit. */
  onField: number;
  maxSquad: number;
  defaultPoints: PointsRule;
};

export type PointsRule = { win: number; draw: number; loss: number; forfeitScore: [number, number] };

/** Profiles seeded by migration 0009. Kept here so code and data agree; slugs are stable. */
export const SPORT_PROFILES: Record<string, { name: string; profile: SportProfile }> = {
  football: {
    name: "Football",
    profile: {
      periods: { count: 2, minutes: 45 }, scoreUnit: "goals", drawsAllowed: true,
      knockoutTiebreak: ["extra_time", "penalties"],
      positions: ["Goalkeeper", "Defender", "Midfielder", "Forward"],
      onField: 11, maxSquad: 23, defaultPoints: { win: 3, draw: 1, loss: 0, forfeitScore: [3, 0] },
    },
  },
  futsal: {
    name: "Futsal",
    profile: {
      periods: { count: 2, minutes: 20 }, scoreUnit: "goals", drawsAllowed: true,
      knockoutTiebreak: ["extra_time", "penalties"],
      positions: ["Goalkeeper", "Defender", "Winger", "Pivot"],
      onField: 5, maxSquad: 14, defaultPoints: { win: 3, draw: 1, loss: 0, forfeitScore: [3, 0] },
    },
  },
  netball: {
    name: "Netball",
    profile: {
      periods: { count: 4, minutes: 15 }, scoreUnit: "goals", drawsAllowed: true,
      knockoutTiebreak: ["extra_time", "golden_goal"],
      positions: ["GS", "GA", "WA", "C", "WD", "GD", "GK"],
      onField: 7, maxSquad: 12, defaultPoints: { win: 2, draw: 1, loss: 0, forfeitScore: [10, 0] },
    },
  },
  basketball: {
    name: "Basketball",
    profile: {
      periods: { count: 4, minutes: 10 }, scoreUnit: "points", drawsAllowed: false,
      knockoutTiebreak: ["overtime"],
      positions: ["Point guard", "Shooting guard", "Small forward", "Power forward", "Center"],
      onField: 5, maxSquad: 12, defaultPoints: { win: 2, draw: 0, loss: 1, forfeitScore: [20, 0] },
    },
  },
  rugby: {
    name: "Rugby union",
    profile: {
      periods: { count: 2, minutes: 40 }, scoreUnit: "points", drawsAllowed: true,
      knockoutTiebreak: ["extra_time", "golden_goal"],
      positions: ["Prop", "Hooker", "Lock", "Flanker", "Number 8", "Scrum-half", "Fly-half", "Centre", "Wing", "Fullback"],
      onField: 15, maxSquad: 23, defaultPoints: { win: 4, draw: 2, loss: 0, forfeitScore: [28, 0] },
    },
  },
  volleyball: {
    name: "Volleyball",
    profile: {
      periods: { count: 5, minutes: 0 }, scoreUnit: "points", drawsAllowed: false,
      knockoutTiebreak: [],
      positions: ["Setter", "Outside hitter", "Opposite", "Middle blocker", "Libero"],
      onField: 6, maxSquad: 14, defaultPoints: { win: 3, draw: 0, loss: 0, forfeitScore: [3, 0] },
    },
  },
};

/* ----------------------------------------------------------------------------- Competition rules */

export type Tiebreaker = "points" | "goal_difference" | "goals_for" | "head_to_head" | "wins" | "away_goals_for";

export type CompetitionRules = {
  points: PointsRule;
  /** Applied in order after points. */
  tiebreakers: Tiebreaker[];
  /** Each pair meets this many times in a league (2 = home and away). */
  legs: number;
  maxSquad: number;
  /** Top places promoted and bottom places relegated when the edition completes. */
  promotionPlaces: number;
  relegationPlaces: number;
};

export function defaultRules(profile: SportProfile): CompetitionRules {
  return {
    points: profile.defaultPoints,
    tiebreakers: ["points", "goal_difference", "goals_for", "head_to_head", "wins"],
    legs: 2,
    maxSquad: profile.maxSquad,
    promotionPlaces: 0,
    relegationPlaces: 0,
  };
}

/** Returns a list of problems; empty means the rules are usable. */
export function validateRules(r: CompetitionRules): string[] {
  const errors: string[] = [];
  if (r.points.win <= r.points.loss || r.points.draw > r.points.win || Math.min(r.points.win, r.points.draw, r.points.loss) < 0) errors.push("A win must earn more than a loss, a draw no more than a win, and none can be negative.");
  if (r.tiebreakers[0] !== "points") errors.push("Points must be the first tiebreaker.");
  if (new Set(r.tiebreakers).size !== r.tiebreakers.length) errors.push("A tiebreaker is listed twice.");
  if (!Number.isInteger(r.legs) || r.legs < 1 || r.legs > 4) errors.push("Legs must be 1 to 4.");
  if (!Number.isInteger(r.maxSquad) || r.maxSquad < 1) errors.push("Squad size must be at least 1.");
  if (r.promotionPlaces < 0 || r.relegationPlaces < 0) errors.push("Promotion and relegation places cannot be negative.");
  return errors;
}

/* ----------------------------------------------------------------------------- Status workflows */

const flows = {
  season: {
    planning: ["registration", "archived"],
    registration: ["planning", "active"],
    active: ["completed"],
    completed: ["archived"],
    archived: [],
  },
  competitionSeason: {
    draft: ["registration", "cancelled"],
    registration: ["draft", "scheduled", "cancelled"],
    scheduled: ["registration", "in_progress", "cancelled"],
    in_progress: ["completed", "cancelled"],
    completed: [],
    cancelled: [],
  },
  affiliation: {
    pending: ["approved", "rejected"],
    approved: ["suspended"],
    rejected: ["pending"],
    suspended: ["approved"],
  },
  entry: {
    pending: ["accepted", "rejected", "withdrawn"],
    accepted: ["withdrawn"],
    rejected: ["pending"],
    withdrawn: [],
  },
  registration: {
    pending: ["approved", "rejected"],
    approved: ["ended"],
    rejected: ["pending"],
    ended: [],
  },
  fixture: {
    scheduled: ["live", "played", "postponed", "cancelled", "forfeit"],
    postponed: ["scheduled", "cancelled", "forfeit"],
    live: ["played", "abandoned"],
    abandoned: ["scheduled", "played", "forfeit"],
    played: [],
    cancelled: [],
    forfeit: [],
  },
} as const;

export type Flow = keyof typeof flows;
export type StatusOf<F extends Flow> = keyof (typeof flows)[F] & string;

export function canTransition<F extends Flow>(flow: F, from: StatusOf<F>, to: StatusOf<F>): boolean {
  const next = (flows[flow] as Record<string, readonly string[]>)[from];
  return next?.includes(to) ?? false;
}

/** The statuses a record can move to next, in the order they are listed. */
export function nextStatuses<F extends Flow>(flow: F, from: StatusOf<F>): StatusOf<F>[] {
  return [...((flows[flow] as Record<string, readonly string[]>)[from] ?? [])] as StatusOf<F>[];
}

/* ----------------------------------------------------------------------------- Roles */

export const ORG_ROLES = ["admin", "secretary", "registrar", "competitions", "referee_coordinator", "match_official", "viewer"] as const;
export const CLUB_ROLES = ["admin", "secretary", "coach", "team_manager", "media", "finance"] as const;
export type OrgRole = (typeof ORG_ROLES)[number];
export type ClubRole = (typeof CLUB_ROLES)[number];

export type OrgAction = "manage_members" | "run_production" | "manage_seasons" | "manage_competitions" | "approve_affiliations"
  | "approve_registrations" | "confirm_results" | "assign_officials" | "officiate" | "view";

const orgGrants: Record<OrgRole, readonly OrgAction[]> = {
  admin: ["manage_members", "manage_seasons", "manage_competitions", "approve_affiliations", "approve_registrations", "confirm_results", "assign_officials", "officiate", "run_production", "view"],
  secretary: ["manage_seasons", "approve_affiliations", "view"],
  registrar: ["approve_registrations", "view"],
  competitions: ["manage_competitions", "confirm_results", "officiate", "run_production", "view"],
  referee_coordinator: ["assign_officials", "view"],
  /** Runs the live score of games they are appointed to; nothing else. */
  match_official: ["officiate", "view"],
  viewer: ["view"],
};

/**
 * Whether roles held in an organization, or in any of its ancestors, allow an action.
 * `rolesByOrg` maps organization id to the user's roles there; `ancestry` is the organization
 * followed by its parents up to the root (an association admin's rights reach its regions).
 */
export function orgAllows(rolesByOrg: ReadonlyMap<string, readonly OrgRole[]>, ancestry: readonly string[], action: OrgAction): boolean {
  return ancestry.some((id) => (rolesByOrg.get(id) ?? []).some((r) => orgGrants[r].includes(action)));
}

/** Rejects a parent change that would make an organization its own ancestor. `parentOf` maps id → parent id. */
export function wouldCreateCycle(parentOf: ReadonlyMap<string, string | null>, orgId: string, newParentId: string | null): boolean {
  for (let cur = newParentId, steps = 0; cur; cur = parentOf.get(cur) ?? null, steps++) {
    if (cur === orgId || steps > 64) return true;
  }
  return false;
}

/* ----------------------------------------------------------------------------- Age groups and eligibility */

/** Age in whole years on a date. Dates are ISO "YYYY-MM-DD". */
export function ageOn(dateOfBirth: string, onDate: string): number {
  const [by, bm, bd] = dateOfBirth.split("-").map(Number);
  const [y, m, d] = onDate.split("-").map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

/** "U17" allows players who are 16 or younger on the season's cutoff date; "open" allows anyone. */
export function fitsAgeGroup(ageGroup: string, dateOfBirth: string, cutoffOn: string): boolean {
  if (ageGroup === "open") return true;
  const m = /^U(\d{1,2})$/.exec(ageGroup);
  if (!m) throw new Error(`Unknown age group ${ageGroup}`);
  return ageOn(dateOfBirth, cutoffOn) < Number(m[1]);
}

type Side = { sportId: string; gender: "men" | "women" | "mixed"; ageGroup: string };

/** A team may enter a competition of the same sport and gender whose age group is the same or older. */
export function teamFitsCompetition(team: Side, competition: Side): string | null {
  if (team.sportId !== competition.sportId) return "The team plays a different sport.";
  if (competition.gender !== "mixed" && team.gender !== competition.gender) return "The team's gender does not match the competition.";
  const limit = (g: string) => (g === "open" ? Infinity : Number(g.slice(1)));
  if (limit(team.ageGroup) > limit(competition.ageGroup)) return "The team is older than the competition's age group.";
  return null;
}

/* ----------------------------------------------------------------------------- Standings */

export type StandingFixture = {
  homeTeamId: string; awayTeamId: string; homeScore: number; awayScore: number;
  status: "played" | "forfeit"; winnerTeamId?: string | null;
};

export type StandingRow = {
  teamId: string; played: number; won: number; drawn: number; lost: number;
  scoreFor: number; scoreAgainst: number; difference: number; awayScoreFor: number;
  deducted: number; points: number; position: number;
};

/**
 * League table from official fixtures. Forfeits use the forfeit score for the winner.
 * Ties are broken in the order of rules.tiebreakers; head_to_head compares points in games
 * between the tied teams only. Teams still level share order by team id, so output is stable.
 */
export function computeStandings(
  teamIds: readonly string[],
  fixtures: readonly StandingFixture[],
  rules: CompetitionRules,
  deductions: ReadonlyMap<string, number> = new Map(),
): StandingRow[] {
  const rows = new Map<string, StandingRow>(teamIds.map((id) => [id, {
    teamId: id, played: 0, won: 0, drawn: 0, lost: 0, scoreFor: 0, scoreAgainst: 0,
    difference: 0, awayScoreFor: 0, deducted: deductions.get(id) ?? 0, points: 0, position: 0,
  }]));
  const games = fixtures.filter((f) => rows.has(f.homeTeamId) && rows.has(f.awayTeamId)).map(normalize);

  for (const g of games) {
    const h = rows.get(g.home)!, a = rows.get(g.away)!;
    h.played++; a.played++;
    h.scoreFor += g.hs; h.scoreAgainst += g.as; a.scoreFor += g.as; a.scoreAgainst += g.hs; a.awayScoreFor += g.as;
    if (g.hs > g.as) { h.won++; a.lost++; } else if (g.hs < g.as) { a.won++; h.lost++; } else { h.drawn++; a.drawn++; }
  }
  for (const r of rows.values()) {
    r.difference = r.scoreFor - r.scoreAgainst;
    r.points = r.won * rules.points.win + r.drawn * rules.points.draw + r.lost * rules.points.loss - r.deducted;
  }

  const headToHead = (tied: string[]) => {
    const set = new Set(tied), pts = new Map(tied.map((id) => [id, 0]));
    for (const g of games) {
      if (!set.has(g.home) || !set.has(g.away)) continue;
      const [ph, pa] = g.hs > g.as ? [rules.points.win, rules.points.loss] : g.hs < g.as ? [rules.points.loss, rules.points.win] : [rules.points.draw, rules.points.draw];
      pts.set(g.home, pts.get(g.home)! + ph); pts.set(g.away, pts.get(g.away)! + pa);
    }
    return pts;
  };
  const key = (r: StandingRow, t: Exclude<Tiebreaker, "head_to_head">) =>
    ({ points: r.points, goal_difference: r.difference, goals_for: r.scoreFor, wins: r.won, away_goals_for: r.awayScoreFor })[t];

  const rank = (group: StandingRow[], breakers: Tiebreaker[]): StandingRow[] => {
    if (group.length < 2 || breakers.length === 0) return [...group].sort((x, y) => (x.teamId < y.teamId ? -1 : 1));
    const [t, ...rest] = breakers;
    const score = t === "head_to_head" ? headToHead(group.map((r) => r.teamId)) : null;
    const value = (r: StandingRow) => (score ? score.get(r.teamId)! : key(r, t as Exclude<Tiebreaker, "head_to_head">));
    const buckets = new Map<number, StandingRow[]>();
    for (const r of group) buckets.set(value(r), [...(buckets.get(value(r)) ?? []), r]);
    return [...buckets.keys()].sort((x, y) => y - x).flatMap((v) => rank(buckets.get(v)!, rest));
  };

  const ordered = rank([...rows.values()], rules.tiebreakers);
  ordered.forEach((r, i) => (r.position = i + 1));
  return ordered;

  function normalize(f: StandingFixture) {
    if (f.status !== "forfeit") return { home: f.homeTeamId, away: f.awayTeamId, hs: f.homeScore, as: f.awayScore };
    const [w, l] = rules.points.forfeitScore;
    const homeWins = f.winnerTeamId === f.homeTeamId;
    return { home: f.homeTeamId, away: f.awayTeamId, hs: homeWins ? w : l, as: homeWins ? l : w };
  }
}

/** Team ids promoted and relegated from a finished table. */
export function promotionRelegation(table: readonly StandingRow[], rules: CompetitionRules) {
  return {
    promoted: table.slice(0, rules.promotionPlaces).map((r) => r.teamId),
    relegated: rules.relegationPlaces ? table.slice(-rules.relegationPlaces).map((r) => r.teamId) : [],
  };
}
