/** Pure helpers for match presentation (no database), unit-tested in tests/form-guide.test.ts. */

export type Outcome = "W" | "D" | "L";
export type PlayedFixture = { round: number; homeTeamId: string; awayTeamId: string; homeScore: number; awayScore: number; winnerTeamId?: string | null };

/** A team's last `n` results, oldest first, from official fixtures in round order. A level knockout game uses the recorded winner. */
export function formGuide(teamId: string, fixtures: readonly PlayedFixture[], n = 5): Outcome[] {
  const mine = fixtures.filter((f) => f.homeTeamId === teamId || f.awayTeamId === teamId).sort((a, b) => a.round - b.round);
  return mine.slice(-n).map((f) => {
    const [us, them] = f.homeTeamId === teamId ? [f.homeScore, f.awayScore] : [f.awayScore, f.homeScore];
    if (us !== them) return us > them ? "W" : "L";
    if (f.winnerTeamId) return f.winnerTeamId === teamId ? "W" : "L";
    return "D";
  });
}

/** The round to open on: the first with a fixture still to play, else the last round. */
export function currentRound(fixtures: readonly { round: number; confirmedAt: Date | string | null }[]): number | null {
  if (!fixtures.length) return null;
  const open = fixtures.filter((f) => !f.confirmedAt).map((f) => f.round);
  return open.length ? Math.min(...open) : Math.max(...fixtures.map((f) => f.round));
}

/** "Today", "Tomorrow", "in 5 days" or a short date: how far away a kick-off is, for a countdown line. */
export function untilText(kickoff: Date, now: Date): string {
  const day = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const days = Math.round((day(kickoff) - day(now)) / 864e5);
  if (days < 0) return "Kick-off has passed";
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days < 14) return `In ${days} days`;
  return kickoff.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

/** Readable text colour (black or white) on a club colour, by relative luminance. */
export function inkFor(hex: string): "#000" | "#fff" {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#fff";
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#000" : "#fff";
}
