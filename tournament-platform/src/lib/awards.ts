/**
 * GSN Awards: pure rules, tested in tests/awards.test.ts.
 * Stages run in order. Fans nominate anyone; GSN shortlists finalists; signed-in fans vote once per category;
 * the winner combines the fan vote and a jury score, weighted per edition. Tallies stay hidden until results.
 */
export const STAGES = ["draft", "nominations", "shortlisting", "voting", "counting", "results"] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE_LABEL: Record<Stage, string> = {
  draft: "Coming soon", nominations: "Nominations open", shortlisting: "Shortlist being chosen", voting: "Voting open", counting: "Votes being counted", results: "Winners announced",
};
export const nextStage = (s: Stage): Stage | null => STAGES[STAGES.indexOf(s) + 1] ?? null;

export const KIND_LABEL = { player: "Player", club: "Club", person: "Person", moment: "Moment" } as const;

/** One key per nominee, so "Ann  Banda", "ann banda" and a link to her profile group together where possible. */
export function nomineeKey(name: string, link: string | null) {
  const l = link ? gsnPath(link) : null;
  if (l) return l;
  return "n:" + name.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** A link to a GSN player or club page, reduced to its path; anything else is not kept as a link. */
export function gsnPath(link: string) {
  const m = link.trim().match(/^(?:https?:\/\/[^/]+)?(\/(?:players|clubs)\/[A-Za-z0-9_-]+)\/?(?:[?#].*)?$/);
  return m ? m[1] : null;
}

export function nominationProblem(name: string, reason: string) {
  if (name.trim().length < 2 || name.trim().length > 80) return "Enter the nominee's name (2 to 80 characters).";
  if (reason.trim().length < 20) return "Say in at least 20 characters why they deserve it. The panel reads every reason.";
  if (reason.trim().length > 600) return "Keep the reason under 600 characters.";
  return null;
}

/**
 * The combined score, exactly, as a fraction with a shared denominator so no rounding decides a winner:
 * fan share × (1 − w) + jury share × w. With no fan votes the jury decides, and with no jury points the fans do.
 * Ties are joint winners.
 */
export function scoreFinalists<T extends { id: string; juryPoints: number }>(finalists: T[], votes: Record<string, number>, juryWeightBp: number) {
  const tv = finalists.reduce((s, f) => s + (votes[f.id] ?? 0), 0);
  const tj = finalists.reduce((s, f) => s + f.juryPoints, 0);
  const w = tv === 0 ? 10000 : tj === 0 ? 0 : juryWeightBp;
  const raw = finalists.map((f) => {
    const fan = tv ? BigInt(votes[f.id] ?? 0) * BigInt(tj || 1) : BigInt(0);
    const jury = tj ? BigInt(f.juryPoints) * BigInt(tv || 1) : BigInt(0);
    return BigInt(10000 - w) * fan + BigInt(w) * jury;
  });
  const denom = BigInt(10000) * BigInt(tv || 1) * BigInt(tj || 1);
  const top = raw.reduce((a, b) => (b > a ? b : a), BigInt(0));
  const rows = finalists.map((f, i) => ({
    ...f, votes: votes[f.id] ?? 0,
    fanPct: tv ? Math.round(((votes[f.id] ?? 0) * 1000) / tv) / 10 : 0,
    juryPct: tj ? Math.round((f.juryPoints * 1000) / tj) / 10 : 0,
    scorePct: denom ? Number((raw[i] * BigInt(1000)) / denom) / 10 : 0,
    winner: top > BigInt(0) && raw[i] === top,
  }));
  return { totalVotes: tv, totalJury: tj, rows: rows.sort((a, b) => b.scorePct - a.scorePct || b.votes - a.votes) };
}

/** Accounts must be this old to vote, so a burst of new sign-ups can't swing a category. */
export const minAccountHours = () => {
  const n = Number(process.env.AWARDS_MIN_ACCOUNT_HOURS ?? "24");
  return Number.isFinite(n) && n >= 0 ? n : 24;
};
