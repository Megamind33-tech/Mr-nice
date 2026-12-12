import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { btnGhost, btnLime, Empty, Panel } from "@/components/workspace/ui";
import { Desk, Progress } from "@/components/workspace/desk";
import { Crest, FormGuide, ScoreStrip } from "@/components/scoreboard";
import { IdentityHero, HeroLink } from "@/components/gsn/identity-hero";
import { disciplineLog, officialsCoverage, recentOfficial, tableSnapshots } from "@/lib/org-desk";
import { StatusTag } from "@/components/workspace/org-ui";
import { FORMAT } from "@/components/org-bits";
import { ORG_KINDS, orgFor } from "@/lib/org-data";
import { consoleCounts, currentSeason, seasonEditions, seasonStats, upcomingFixtures } from "@/lib/org-console";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Association console | ${BRAND.name}` };

export default async function Overview({ params }: PageProps<"/org/[slug]">) {
  await connection();
  const { slug } = await params;
  const ctx = await orgFor(slug, "view");
  if (!ctx) notFound();
  const { org, can } = ctx, o = `/org/${slug}`;
  const [season, counts, upcoming] = await Promise.all([currentSeason(org.id), consoleCounts(org.id), upcomingFixtures(org.id)]);
  const [stats, eds] = season ? await Promise.all([seasonStats(org.id, season.id), seasonEditions(org.id, season.id)]) : [null, []];
  const [tables, recent, discipline, cover] = await Promise.all([tableSnapshots(eds.filter((e) => e.format !== "knockout" && e.teams > 0).map((e) => e.id)), recentOfficial(org.id), disciplineLog(org.id), officialsCoverage(org.id)]);
  const todo: [number, string, string][] = ([
    [counts.clubs, `club${counts.clubs === 1 ? "" : "s"} asking to join`, `${o}/approvals#clubs`],
    [counts.entries, `competition entr${counts.entries === 1 ? "y" : "ies"} to decide`, `${o}/approvals#entries`],
    [counts.players, `player registration${counts.players === 1 ? "" : "s"} to check`, `${o}/approvals#players`],
    [can("confirm_results") ? counts.results : 0, `result${counts.results === 1 ? "" : "s"} to make official`, `${o}/results`],
    [can("assign_officials") ? cover.games - cover.staffed : 0, `game${cover.games - cover.staffed === 1 ? "" : "s"} without a match official`, `${o}/officials`],
  ] as [number, string, string][]).filter(([n]) => n > 0);
  const waiting = todo.reduce((n, [k]) => n + k, 0);
  const strip = (f: { home: string; away: string; homeAccent: string; awayAccent: string; homeLogo: string | null; awayLogo: string | null }) =>
    ({ home: { name: f.home, accent: f.homeAccent, logoKey: f.homeLogo }, away: { name: f.away, accent: f.awayAccent, logoKey: f.awayLogo } });

  return (
    <div className="grid gap-6">
      <IdentityHero name={org.name} accent="#14160f" logoKey={org.logoKey}
        lines={[ORG_KINDS[org.kind as keyof typeof ORG_KINDS] ?? "Association", org.country, season ? `${season.name}, ${season.startsOn} to ${season.endsOn}` : "No season yet"]}
        actions={<>{season && <HeroLink href={`${o}/seasons/${season.id}`}>Open season</HeroLink>}<HeroLink href={`${o}/approvals`} solid>Approvals{counts.approvals ? ` (${counts.approvals})` : ""}</HeroLink></>} />
      {!season ? (
        <Panel><Empty title="No seasons yet" body="A season holds your leagues and cups for one year: clubs join it, players are registered for it and fixtures are played in it." action={<Link href={`${o}/seasons`} className={btnLime}>Create a season</Link>} /></Panel>
      ) : <>
        <Desk heading={<>{season.name}: {stats!.played} of {stats!.total} matches played <StatusTag status={season.status} /></>}
          side={<>
            <div><p className="text-sm text-black/60">Waiting for a decision</p><p className="font-[family-name:var(--font-display)] text-6xl font-bold leading-none tabular-nums">{waiting}</p></div>
            <div className="flex flex-wrap gap-2"><Link href={`${o}/approvals`} className={btnLime}>Open approvals</Link>{can("confirm_results") && <Link href={`${o}/results`} className={btnGhost}>Results</Link>}</div>
          </>}>
          <div className="mt-3"><Progress done={stats!.played} total={stats!.total} label={`${stats!.played} of ${stats!.total} matches played`} /></div>
          <h3 className="mt-6 text-sm font-medium text-black/60">Coming up</h3>
          {upcoming.length ? <ul className="mt-2 divide-y divide-black/[0.07] overflow-hidden rounded-md ring-1 ring-black/10">{upcoming.map((f) => (
            <li key={f.id}><ScoreStrip {...strip(f)} kickoff={f.kickoffAt}
              below={<div className="flex justify-between gap-3 text-xs text-black/55"><span>{f.competition}{f.venue ? `, ${f.venue}` : ""}</span><Link href={`/competitions/${f.editionId}`} className="font-medium text-black/75 underline">Competition</Link></div>} /></li>))}</ul>
            : <p className="mt-2 text-sm text-black/55">No dated fixtures ahead. They appear here once registration closes and kick-off times are set.</p>}
        </Desk>
        <dl className="-mt-2 grid grid-cols-2 gap-x-6 gap-y-3 border-y border-black/10 py-4 text-sm sm:grid-cols-3 xl:grid-cols-6">
          {([["Member clubs", stats!.clubs], ["Clubs waiting", counts.clubs], ["Registered players", stats!.players], ["Players waiting", counts.players], ["Goals", stats!.goals], ["Games with an official", `${cover.staffed}/${cover.games}`]] as [string, string | number][]).map(([k, v]) => (
            <div key={k}><dt className="text-black/55">{k}</dt><dd className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums">{v}</dd></div>))}
        </dl>

        <section aria-labelledby="comp-h">
          <div className="mb-3 flex items-end justify-between gap-2"><h2 id="comp-h" className="font-[family-name:var(--font-display)] text-3xl font-bold">Competitions</h2>
            <Link href={`${o}/seasons/${season.id}`} className="text-sm text-black/60 hover:text-black hover:underline">Manage the season</Link></div>
          {eds.length ? <div className={`grid gap-4 ${eds.length > 1 ? "lg:grid-cols-2" : ""}`}>{eds.map((e) => {
            const t = tables.find((x) => x.id === e.id);
            return (
              <article key={e.id} className="min-w-0 overflow-hidden rounded-lg bg-white ring-1 ring-black/10">
                <header className="flex flex-wrap items-start justify-between gap-2 border-b-2 border-[#14160f] px-4 pb-2 pt-4">
                  <div className="min-w-0"><Link href={`/competitions/${e.id}`} className="font-[family-name:var(--font-display)] text-2xl font-bold hover:underline">{e.name}</Link>
                    <p className="text-xs text-black/55">{FORMAT[e.format]}, {e.teams}{e.maxTeams ? ` of ${e.maxTeams}` : ""} teams</p></div>
                  <StatusTag status={e.status} />
                </header>
                {t && t.rows.length ? (
                  <table className="w-full text-sm tabular-nums">
                    <thead className="text-xs text-black/50"><tr><th scope="col" className="w-8 py-1.5 pr-1 text-right font-medium">#</th><th scope="col" className="py-1.5 pl-2 text-left font-medium">Team</th><th scope="col" className="px-1.5 text-right font-medium"><abbr title="Played" className="no-underline">P</abbr></th><th scope="col" className="px-1.5 text-right font-medium"><abbr title="Goal difference" className="no-underline">GD</abbr></th><th scope="col" className="px-1.5 text-right font-semibold text-black">Pts</th><th scope="col" className="hidden pl-2 pr-4 text-left font-medium sm:table-cell">Form</th></tr></thead>
                    <tbody>{t.rows.map((r) => (
                      <tr key={r.teamId} className="border-t border-black/[0.06]">
                        <td className="py-2 pr-1 text-right font-[family-name:var(--font-display)] font-bold">{r.position}</td>
                        <td className="py-2 pl-2"><span className="flex min-w-0 items-center gap-2"><Crest side={{ name: r.name, accent: r.accent, logoKey: r.logoKey }} size={20} /><span className="truncate font-medium">{r.name}</span></span></td>
                        <td className="px-1.5 text-right text-black/65">{r.played}</td><td className="px-1.5 text-right text-black/65">{r.difference > 0 ? `+${r.difference}` : r.difference}</td>
                        <td className="px-1.5 text-right font-[family-name:var(--font-display)] text-base font-bold">{r.points}</td>
                        <td className="hidden py-2 pl-2 pr-4 sm:table-cell"><FormGuide form={r.form} /></td>
                      </tr>))}</tbody>
                  </table>) : <p className="px-4 py-4 text-sm text-black/55">{e.format === "knockout" ? "A cup: follow the draw on the competition page." : "The table appears once teams are accepted."}</p>}
                <footer className="flex items-center gap-3 border-t border-black/[0.06] px-4 py-3">
                  <div className="flex-1"><Progress done={e.played} total={e.total} label={`${e.played} of ${e.total} matches played`} /></div>
                  {t && t.size > t.rows.length && <Link href={`/competitions/${e.id}`} className="text-xs font-medium text-black/65 underline">Full table ({t.size})</Link>}
                </footer>
              </article>);
          })}</div> : <Panel><Empty title="No competitions in this season" body="Add your leagues and cups to the season, then open registration so clubs can enter." action={<Link href={`${o}/seasons/${season.id}`} className={btnGhost}>Add competitions</Link>} /></Panel>}
        </section>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <Panel title="Latest official results" pad={false} className="self-start" action={<Link href={`${o}/results`} className="text-sm text-black/60 hover:text-black hover:underline">Results</Link>}>
            {recent.length ? <ul className="divide-y divide-black/[0.07]">{recent.map((f) => (
              <li key={f.id}><ScoreStrip {...strip(f)} homeScore={f.homeScore} awayScore={f.awayScore} winner={f.homeWon ? "home" : f.awayWon ? "away" : null}
                below={<div className="flex justify-between gap-3 text-xs text-black/55"><span>{f.competition}</span>{f.matchId && <Link href={`/matches/${f.matchId}`} className="font-medium text-black/75 underline">Match page</Link>}</div>} /></li>))}</ul>
              : <p className="px-4 py-6 text-center text-sm text-black/55">No official results yet. Officials record them from the match console, or your results staff from Results.</p>}
          </Panel>
          <div className="grid min-w-0 grid-cols-1 content-start gap-6">
            <Panel title="Needs you" pad={false}>
              {todo.length ? <ul className="divide-y divide-black/5">{todo.map(([n, t, href]) => (
                <li key={href}><Link href={href} className="flex min-h-12 items-center gap-3 px-4 py-3 text-sm hover:bg-black/[0.02]"><span className="flex size-7 items-center justify-center rounded-full bg-amber-100 text-xs font-bold tabular-nums text-amber-900">{n}</span><span className="flex-1">{t}</span><ArrowRight className="size-4 text-black/40" /></Link></li>))}</ul>
                : <p className="px-4 py-6 text-center text-sm text-black/55">All caught up. Nothing is waiting for a decision.</p>}
            </Panel>
            <Panel title="Discipline" pad={false} action={<span className="text-xs text-black/55">{discipline.yellow} yellow, {discipline.red} red</span>}>
              {discipline.list.length ? <ul className="divide-y divide-black/5">{discipline.list.map((d) => (
                <li key={d.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span aria-label={d.kind === "red" ? "Red card" : "Yellow card"} role="img" className={`h-5 w-3.5 shrink-0 rounded-[2px] ${d.kind === "red" ? "bg-red-600" : "bg-[#f5d90a]"}`} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{d.player ?? "Player not named"}</span><span className="block truncate text-xs text-black/55">{d.club}, {d.competition}</span></span>
                  <span className="font-[family-name:var(--font-display)] font-bold tabular-nums">{d.minute}</span>
                </li>))}</ul>
                : <p className="px-4 py-6 text-center text-sm text-black/55">No cards yet. Cards logged by match officials appear here.</p>}
              <p className="border-t border-black/5 px-4 py-2 text-xs text-black/50">Suspensions are not tracked on GSN yet; decide them from this record.</p>
            </Panel>
          </div>
        </div>
      </>}
    </div>
  );
}
