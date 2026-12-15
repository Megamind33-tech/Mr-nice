/** A player's growth: match stats by season, audience over time and, for the people allowed, tests and coach reports. */
import { Bars, Empty, Panel, Trend } from "@/components/workspace/ui";
import { audienceGrowth, playerAssessments, playerTests, seasonStats } from "@/lib/talent-data";
import Link from "next/link";
import { getPlayerAnalysis } from "@/lib/analysis-data";
import { playerProfile } from "@/lib/player-rating";
import { AREAS, improvement, PHYSICAL_TESTS, type PhysicalTest } from "@/lib/talent";

const num = (v: number) => Number(v.toFixed(2)).toString();

export async function SeasonTable({ playerId }: { playerId: string }) {
  const seasons = await seasonStats(playerId);
  if (!seasons.length) return <Empty title="No matches yet" body="Season stats appear once the club posts results with this player on the team sheet." />;
  return (
    <div className="grid gap-4">
      <Bars label="Goals and assists per season" data={seasons.map((s) => ({ label: s.season, value: s.goals + s.assists, title: `${s.season}: ${s.goals} goals, ${s.assists} assists` }))} height={90} />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Stats by season</caption>
          <thead className="text-left text-xs text-black/55"><tr><th className="py-2 pr-3 font-medium">Season</th><th className="px-3 font-medium">Apps</th><th className="px-3 font-medium">Minutes</th><th className="px-3 font-medium">Goals</th><th className="px-3 font-medium">Assists</th><th className="px-3 font-medium">G+A per 90</th><th className="px-3 font-medium">Avg rating</th></tr></thead>
          <tbody className="divide-y divide-black/5 tabular-nums">{seasons.slice().reverse().map((s) => (
            <tr key={s.season}><td className="py-2 pr-3 font-semibold">{s.season}</td><td className="px-3">{s.apps}</td><td className="px-3">{s.minutes || "–"}</td><td className="px-3">{s.goals}</td><td className="px-3">{s.assists}</td><td className="px-3">{s.per90 ?? "–"}</td><td className="px-3">{s.rating ?? "–"}</td></tr>))}</tbody>
        </table>
      </div>
      <p className="text-xs text-black/50">From posted results, disputed results left out. Minutes and ratings appear when the club records them.</p>
    </div>
  );
}

export async function AudiencePanel({ playerId }: { playerId: string }) {
  const a = await audienceGrowth(playerId, 12);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-3">
      <div><p className="text-sm font-semibold">Followers <span className="font-normal text-black/55">· {a.totals.followers} total</span></p><Bars label="Followers, running total by week" data={a.followers} height={80} /></div>
      <div><p className="text-sm font-semibold">Clip likes <span className="font-normal text-black/55">· {a.totals.likes} total</span></p><Bars label="Clip likes, running total by week" data={a.likes} height={80} /></div>
      <div><p className="text-sm font-semibold">Clip plays per week</p><Bars label="Clip plays per week" data={a.plays} height={80} /></div>
    </div>
  );
}

export async function TestsPanel({ playerId, remove }: { playerId: string; remove?: (id: string) => React.ReactNode }) {
  const tests = await playerTests(playerId);
  if (!tests.size) return <Empty title="No test results yet" body="The club records sprint, jump, agility and endurance tests here, so progress shows over the season." />;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {[...tests.entries()].map(([k, rows]) => {
        const t = PHYSICAL_TESTS[k as PhysicalTest];
        const d = improvement(k, rows.map((r) => r.value));
        return (
          <div key={k} className="rounded-md border border-black/10 p-3">
            <div className="flex items-baseline justify-between gap-2"><p className="text-sm font-semibold">{t.label} <span className="font-normal text-black/50">({t.unit}{t.lower ? ", lower is better" : ""})</span></p>
              {d != null && <p className={`text-xs font-semibold ${d > 0 ? "text-emerald-700" : d < 0 ? "text-red-700" : "text-black/50"}`}>{d > 0 ? "Better by " : d < 0 ? "Down by " : "No change"}{d !== 0 ? `${num(Math.abs(d))} ${t.unit}` : ""}</p>}</div>
            <Trend points={rows.map((r) => ({ x: r.testedOn, y: r.value }))} label={t.label} unit={t.unit} lowerIsBetter={t.lower} height={120} />
            <details className="mt-1 text-xs"><summary className="cursor-pointer text-black/55">All results</summary>
              <ul className="mt-1 divide-y divide-black/5">{rows.slice().reverse().map((r) => <li key={r.id} className="flex items-center justify-between gap-2 py-1 tabular-nums"><span>{r.testedOn}</span><span>{num(r.value)} {t.unit}</span>{remove?.(r.id)}</li>)}</ul>
            </details>
          </div>);
      })}
    </div>
  );
}

export async function AssessmentsPanel({ playerId }: { playerId: string }) {
  const list = await playerAssessments(playerId);
  if (!list.length) return <Empty title="No development reports yet" body="Coaches score technical, tactical, physical and mental areas and set targets. Reports show here over time." />;
  const series = list.slice().reverse();
  return (
    <div className="grid gap-5">
      {series.length > 1 && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{(Object.keys(AREAS) as (keyof typeof AREAS)[]).map((k) => (
        <div key={k}><p className="text-xs font-semibold">{AREAS[k]}</p><Trend points={series.map((a) => ({ x: a.assessedOn, y: a[k] }))} label={`${AREAS[k]} score`} height={90} /></div>))}</div>}
      <ul className="grid gap-3">{list.map((a) => (
        <li key={a.id} className="rounded-md border border-black/10 p-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2"><p className="text-sm font-semibold">{a.assessedOn}</p>
            <p className="text-xs tabular-nums text-black/60">{(Object.keys(AREAS) as (keyof typeof AREAS)[]).map((k) => `${AREAS[k]} ${a[k]}`).join(" · ")}</p></div>
          <p className="mt-2 text-sm"><b>Does well:</b> {a.strengths}</p>
          <p className="mt-1 text-sm"><b>Targets:</b> {a.targets}</p>
        </li>))}</ul>
    </div>
  );
}

/** Everything, for the player, their club and their agent. */
/** Match rating by match and what the video numbers say about the trend. Matches only: training is kept apart and lives in My game data. */
export async function VideoGrowthPanel({ playerId }: { playerId: string }) {
  const a = await getPlayerAnalysis(playerId, { all: true });
  const lines = (a?.lines ?? []).filter((l) => !l.training && !l.needsReview);
  const profile = playerProfile(lines.map((l) => ({ matchId: l.matchId ?? "", playedOn: l.playedOn, opponent: l.opponent, metrics: l.metrics, rating: l.rating })), a?.squadMPerMin ?? null);
  const rated = lines.filter((l) => l.rating !== null).slice(-12);
  if (!profile) return <Empty title="No video numbers yet" body="Once your club analyses a match you played in and links you to your figure, your rating and your speed and distance by match appear here." />;
  return (
    <div className="grid gap-4">
      {rated.length > 1 && <Bars label="Match rating by match, out of 10" data={rated.map((l) => ({ label: l.playedOn.slice(5), value: l.rating as number, title: `${l.playedOn} v ${l.opponent}: ${((l.rating as number) / 10).toFixed(1)}` }))} />}
      <ul className="grid gap-1.5 text-sm">{profile.evidence.map((e, i) => <li key={i} className="flex gap-2"><span className="mt-2 size-1.5 shrink-0 bg-black" /><span>{e}</span></li>)}</ul>
      <Link href="/player/data" className="text-sm font-semibold underline">Every match, the evidence behind each rating, and your training</Link>
    </div>
  );
}

export function GrowthSections({ playerId, privateData, removeTest, video }: { playerId: string; privateData: boolean; video?: boolean; removeTest?: (id: string) => React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <Panel title="Match stats by season"><SeasonTable playerId={playerId} /></Panel>
      {video && <Panel title="From your match video"><VideoGrowthPanel playerId={playerId} /></Panel>}
      <Panel title="Audience over the last 12 weeks"><AudiencePanel playerId={playerId} /></Panel>
      {privateData && <>
        <Panel title="Physical tests"><TestsPanel playerId={playerId} remove={removeTest} /></Panel>
        <Panel title="Coach development reports"><AssessmentsPanel playerId={playerId} /></Panel>
      </>}
    </div>
  );
}
