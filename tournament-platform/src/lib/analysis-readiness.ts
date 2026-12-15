/**
 * Whether a video's numbers will actually reach the players, and who will be left out. The numbers only go to a player
 * once the coach has said which team is theirs and linked that player's figure in the video to a squad player. Pure, so
 * it is tested; the viewer shows it live and analysis-sync.ts stores it so the video list can show it too.
 */
import type { AnalysisDoc } from "./analysis-lenses.ts";

const MIN_SECONDS = 300; // five minutes: the least that is rated, so the least worth chasing a link for
export type Figure = { track: number; team: number; seconds: number; goalkeeper: boolean };
export type Readiness = { needsTeam: boolean; total: number; linked: number; unlinked: { track: number; minutes: number; goalkeeper: boolean }[]; doubled: number };

/** Every tracked player figure (not referees) with the time it was followed. */
export function figuresOf(doc: Pick<AnalysisDoc, "pitch" | "tracks"> | null | undefined): Figure[] {
  const pitch = doc?.pitch;
  if (!pitch || !doc) return [];
  const out: Figure[] = [];
  for (const [id, s] of Object.entries(pitch.stats)) {
    const tr = doc.tracks[id], team = pitch.teams[id];
    if (!tr || tr.role === "referee" || (team !== 0 && team !== 1)) continue;
    out.push({ track: Number(id), team, seconds: s.seconds, goalkeeper: tr.role === "goalkeeper" });
  }
  return out;
}

export function readiness(figures: readonly Figure[], ownTeam: number | null, mapping: Record<string, string>, squadIds: ReadonlySet<string>): Readiness {
  if (ownTeam !== 0 && ownTeam !== 1) return { needsTeam: true, total: 0, linked: 0, unlinked: [], doubled: 0 };
  const own = figures.filter((f) => f.team === ownTeam);
  const ok = (f: Figure) => squadIds.has(mapping[String(f.track)] ?? "");
  const worth = own.filter((f) => f.seconds >= MIN_SECONDS);
  const count = new Map<string, number>();
  for (const f of own) if (ok(f)) count.set(mapping[String(f.track)], (count.get(mapping[String(f.track)]) ?? 0) + 1);
  return {
    needsTeam: false, total: worth.length, linked: worth.filter(ok).length, doubled: [...count.values()].filter((n) => n > 1).length,
    unlinked: worth.filter((f) => !ok(f)).sort((a, b) => b.seconds - a.seconds).map((f) => ({ track: f.track, minutes: Math.round(f.seconds / 60), goalkeeper: f.goalkeeper })),
  };
}

export type ReadyText = { level: "ok" | "warn" | "blocked"; short: string; lines: string[] };
export function readinessText(r: Readiness): ReadyText {
  if (r.needsTeam) return { level: "blocked", short: "Pick your team", lines: ["Nobody gets numbers, ratings or moments until you say which team in this video is yours. Choose your team in this video."] };
  if (r.total === 0) return { level: "warn", short: "No players found on your team", lines: ["No figure on the team you picked was followed for five minutes or more. Check that you picked the right team."] };
  const lines: string[] = [];
  if (r.unlinked.length) {
    lines.push(`${r.unlinked.length} of ${r.total} players on your team are not linked to a squad player, so they get no numbers, rating or moments. Link them by choosing the figure in the video.`);
    for (const u of r.unlinked.slice(0, 8)) lines.push(`Figure ${u.track}${u.goalkeeper ? " (goalkeeper)" : ""}: ${u.minutes} minutes`);
    if (r.unlinked.length > 8) lines.push(`and ${r.unlinked.length - 8} more`);
  }
  if (r.doubled) lines.push(`${r.doubled} squad player${r.doubled === 1 ? " is" : "s are"} linked to two figures. Only the first one counts, so the rest of their time is lost.`);
  if (!lines.length) return { level: "ok", short: `All ${r.total} linked`, lines: [`All ${r.total} players on your team are linked. Their numbers are shared automatically.`] };
  return { level: "warn", short: r.unlinked.length ? `${r.unlinked.length} of ${r.total} not linked` : "Check links", lines };
}
