import type { MatchSummary, TeamNumbers } from "@/lib/analysis-data";
import type { Metrics, Part } from "@/lib/player-rating";

type Row = { playerId: string; name: string; position: string; shirt: number | null; metrics: Metrics; rating: number | null; parts: Part[]; reason: string | null };

const ROWS: [string, keyof TeamNumbers, string?][] = [
  ["Possession", "possession", "%"], ["Goals", "goals"], ["Shots", "shots"], ["Passes that set up a shot", "keyPasses"], ["Passes", "passes"], ["Balls won back", "won"], ["Distance covered", "distanceKm", " km"], ["Sprints", "sprints"],
];
const rate = (r: number | null) => (r === null ? "–" : (r / 10).toFixed(1));

/** The match card's "what the video found": team numbers side by side, then each player's measured numbers and data rating with the working shown. */
export function MatchAnalysis({ summary, players, homeIsOurs, homeName, awayName }: { summary: MatchSummary; players: Row[]; homeIsOurs: boolean; homeName: string; awayName: string }) {
  const home = homeIsOurs ? summary.us : summary.them, away = homeIsOurs ? summary.them : summary.us;
  const show = ROWS.filter(([, k]) => (home[k] ?? 0) + (away[k] ?? 0) > 0);
  return (
    <section className="mt-10" aria-label="Video analysis">
      <h2 className="mk-h text-4xl">What the video analysis found</h2>
      <p className="mt-1 text-sm text-black/60">Measured from the match video, not opinion. These are estimates from tracking, so the coach&apos;s own ratings are kept separate.</p>
      {show.length > 0 && (
        <div className="mt-4 border border-black/10 bg-[#f4f5ef] p-5">
          <div className="mb-1 grid grid-cols-[1fr_auto_1fr] gap-3 text-sm font-semibold"><span>{homeName}</span><span /><span className="text-right">{awayName}</span></div>
          {show.map(([label, k, unit]) => (
            <div key={k} className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-3 border-t border-black/10 py-2 text-lg first:border-0">
              <span className="font-bold tabular-nums">{home[k] ?? "–"}{home[k] !== null && unit}</span><span className="text-sm text-black/55">{label}</span><span className="text-right font-bold tabular-nums">{away[k] ?? "–"}{away[k] !== null && unit}</span>
            </div>
          ))}
        </div>
      )}
      {players.length > 0 && (
        <div className="mt-6">
          <h3 className="mk-h text-2xl">Players</h3>
          <ul className="mt-3 divide-y divide-black/10 border border-black/10 bg-[#f4f5ef]">
            {players.map((p) => (
              <li key={p.playerId} className="px-5 py-3">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                  <span className="min-w-[10rem] flex-1 font-semibold">{p.shirt ? `${p.shirt}. ` : ""}{p.name}<span className="ml-2 text-sm font-normal text-black/50">{p.position}</span></span>
                  <span className="text-sm tabular-nums text-black/75">{(p.metrics.distanceM / 1000).toFixed(2)} km</span>
                  <span className="text-sm tabular-nums text-black/75">{p.metrics.avgKmh} km/h avg</span>
                  <span className="text-sm tabular-nums text-black/75">{p.metrics.topKmh} km/h top</span>
                  <span className="text-sm tabular-nums text-black/75">{p.metrics.sprints} sprints</span>
                  <span className="min-w-[4.5rem] bg-black px-2 py-1 text-center text-lg font-bold tabular-nums text-[#c9f53b]" title="Data rating">{rate(p.rating)}</span>
                </div>
                <details className="mt-1">
                  <summary className="cursor-pointer text-sm text-black/60">How this rating was made</summary>
                  {p.rating === null ? <p className="mt-1 text-sm text-black/65">{p.reason ?? "Not rated."}</p> : (
                    <ul className="mt-2 grid gap-1 text-sm">
                      <li className="text-black/60">Starts at 6.0. Each part adds or takes away points, compared with the team&apos;s other players in this match.</li>
                      {p.parts.map((q) => <li key={q.key} className="flex items-baseline justify-between gap-3"><span><b>{q.label}</b> <span className="text-black/60">{q.evidence}</span></span><span className={`font-bold tabular-nums ${q.points < 0 ? "text-red-700" : "text-emerald-800"}`}>{q.points > 0 ? "+" : ""}{q.points.toFixed(1)}</span></li>)}
                    </ul>)}
                </details>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
