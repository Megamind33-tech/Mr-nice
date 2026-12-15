import Link from "next/link";
import { playerProfile, type Metrics, type Part } from "@/lib/player-rating";

type Line = { matchId: string | null; training: boolean; playedOn: string; opponent: string; metrics: Metrics; rating: number | null; parts: Part[]; reason: string | null; needsReview?: boolean; reviewNote?: string | null };
const rate = (r: number | null) => (r === null ? "–" : (r / 10).toFixed(1));
const arrow = (n: number | null) => (n === null ? null : n > 0 ? `+${n}%` : `${n}%`);

/** A player's measured profile across matches: averages, how they are changing, each match's numbers and the evidence in plain words. */
export function PlayerDataProfile({ lines, squadMPerMin, firstName, clubView = false, own = false }: { lines: Line[]; squadMPerMin: number | null; firstName: string; clubView?: boolean; own?: boolean }) {
  const toLine = (l: Line) => ({ matchId: l.matchId ?? `training-${l.playedOn}`, playedOn: l.playedOn, opponent: l.opponent, metrics: l.metrics, rating: l.rating });
  const good = lines.filter((l) => !l.needsReview);
  // Matches and training are never averaged together: the headline is the matches. Training is summarised on its own line.
  const matchProfile = playerProfile(good.filter((l) => !l.training).map(toLine), squadMPerMin);
  const trainProfile = playerProfile(good.filter((l) => l.training).map(toLine));
  const profile = matchProfile ?? trainProfile;
  if (!profile) return null;
  const trainingOnly = !matchProfile;
  const tiles: [string, string, string | null][] = [
    ["Average rating", rate(profile.avg.rating), arrow(profile.trend.rating)], ["Distance a match", `${profile.avg.distanceKm} km`, null], ["Work rate", `${profile.avg.mPerMin} m/min`, arrow(profile.trend.mPerMin)],
    ["Average speed", `${profile.avg.kmh} km/h`, null], ["Top speed", `${profile.avg.topKmh} km/h`, arrow(profile.trend.topKmh)], ["Sprints a match", String(profile.avg.sprints), null],
  ];
  return (
    <section aria-label="Measured profile" className="mx-auto max-w-6xl px-5 pt-12">
      <h2 className="mk-h text-4xl">{firstName}&apos;s measured profile</h2>
      <p className="mt-1 text-sm text-black/60">From {profile.matches} {trainingOnly ? "training session" : "match"}{profile.matches === 1 ? "" : trainingOnly ? "s" : "es"} on video ({profile.minutes} minutes seen). Measured by tracking, so treat it as strong evidence rather than a verdict.</p>
      {clubView && trainingOnly === false && lines.some((l) => l.training) && <p className="mt-2 border-l-4 border-black bg-black/5 px-3 py-2 text-sm">{own ? "Your training sessions are listed below and summarised on their own line. Only you and your club can see them; they never appear on the public profile and are not part of the averages above." : "Training sessions are listed below and summarised on their own line because you are viewing as the club. They never appear on the public profile and are not part of the averages above."}</p>}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {tiles.map(([k, v, t]) => (
          <div key={k} className="border border-black/10 bg-[#f4f5ef] p-3"><p className="text-[11px] font-semibold uppercase tracking-wider text-black/55">{k}</p><p className="mk-h text-3xl tabular-nums">{v}</p>{t && <p className={`text-xs font-semibold ${t.startsWith("-") ? "text-red-700" : "text-emerald-800"}`}>{t} lately</p>}</div>
        ))}
      </div>
      {matchProfile && trainProfile && clubView && <p className="mt-3 text-sm text-black/75">In training ({trainProfile.matches} session{trainProfile.matches === 1 ? "" : "s"}): {trainProfile.avg.kmh} km/h on average, top speed {trainProfile.avg.topKmh} km/h{trainProfile.avg.rating !== null ? `, rating ${rate(trainProfile.avg.rating)}` : ""}.</p>}
      <ul className="mt-5 grid gap-1.5 text-[15px]">{profile.evidence.map((e, i) => <li key={i} className="flex gap-2"><span className="mt-2 size-1.5 shrink-0 bg-black" /><span>{e}</span></li>)}</ul>
      <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[34rem] border border-black/10 text-left text-sm">
        <thead className="bg-[#f4f5ef] text-xs uppercase tracking-wider text-black/55"><tr><th className="p-2">Match</th><th className="p-2 text-right">Rating</th><th className="p-2 text-right">Distance</th><th className="p-2 text-right">Avg speed</th><th className="p-2 text-right">Top speed</th><th className="p-2 text-right">Sprints</th></tr></thead>
        <tbody>{[...lines].reverse().map((l) => (
          <tr key={l.matchId ?? `t-${l.playedOn}-${l.opponent}`} className="border-t border-black/10"><td className="p-2">{l.matchId ? <Link href={`/matches/${l.matchId}`} className="underline">{l.playedOn} v {l.opponent}</Link> : <span>{l.playedOn} · {l.opponent} <b className="ml-1 text-xs uppercase tracking-wider text-black/55">Training, club only</b></span>}</td>
            <td className="p-2 text-right font-bold tabular-nums">{l.needsReview ? <span title={l.reviewNote ?? ""} className="text-xs font-semibold text-amber-700">held back: {l.reviewNote}</span> : <span title={l.reason ?? undefined}>{rate(l.rating)}</span>}</td><td className="p-2 text-right tabular-nums">{(l.metrics.distanceM / 1000).toFixed(2)} km</td><td className="p-2 text-right tabular-nums">{l.metrics.avgKmh} km/h</td><td className="p-2 text-right tabular-nums">{l.metrics.topKmh} km/h</td><td className="p-2 text-right tabular-nums">{l.metrics.sprints}</td></tr>))}</tbody></table></div>
      {lines.some((l) => !l.needsReview && l.rating === null && l.reason) && <ul className="mt-2 grid gap-1 text-sm text-black/65">{[...new Set(lines.filter((l) => !l.needsReview && l.rating === null && l.reason).map((l) => l.reason))].map((r) => <li key={r}>No rating for some appearances: {r}</li>)}</ul>}
    </section>
  );
}
