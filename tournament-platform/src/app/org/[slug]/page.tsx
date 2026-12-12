import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { btnGhost, btnLime, Empty, PageHead, Panel } from "@/components/workspace/ui";
import { Desk, Progress, StatRow } from "@/components/workspace/desk";
import { ScoreStrip } from "@/components/scoreboard";
import { StatusTag } from "@/components/workspace/org-ui";
import { FORMAT } from "@/components/org-bits";
import { orgFor } from "@/lib/org-data";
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
  const todo: [number, string, string][] = ([
    [counts.clubs, `club${counts.clubs === 1 ? "" : "s"} asking to join`, `${o}/approvals#clubs`],
    [counts.entries, `competition entr${counts.entries === 1 ? "y" : "ies"} to decide`, `${o}/approvals#entries`],
    [counts.players, `player registration${counts.players === 1 ? "" : "s"} to check`, `${o}/approvals#players`],
    [can("confirm_results") ? counts.results : 0, `result${counts.results === 1 ? "" : "s"} to make official`, `${o}/results`],
  ] as [number, string, string][]).filter(([n]) => n > 0);

  return (
    <>
      <PageHead title={org.name} sub={season ? <span className="inline-flex flex-wrap items-center gap-2">Season {season.name} <StatusTag status={season.status} /> {season.startsOn} to {season.endsOn}</span> : "Set up your first season to start."}
        actions={<>{season && <Link href={`${o}/seasons/${season.id}`} className={btnGhost}>Open season</Link>}<Link href={`${o}/approvals`} className={btnLime}>Approvals{counts.approvals ? ` (${counts.approvals})` : ""}</Link></>} />
      {!season ? (
        <Panel><Empty title="No seasons yet" body="A season holds your leagues and cups for one year: clubs join it, players are registered for it and fixtures are played in it." action={<Link href={`${o}/seasons`} className={btnLime}>Create a season</Link>} /></Panel>
      ) : <>
        <Desk heading={<>{season.name}: {stats!.played} of {stats!.total} matches played</>}
          side={<>
            <div><p className="text-sm text-black/60">Waiting for a decision</p><p className="font-[family-name:var(--font-display)] text-6xl font-bold leading-none tabular-nums">{todo.reduce((n, [k]) => n + k, 0)}</p></div>
            <div className="flex flex-wrap gap-2"><Link href={`${o}/approvals`} className={btnLime}>Open approvals</Link>{can("confirm_results") && <Link href={`${o}/results`} className={btnGhost}>Results</Link>}</div>
          </>}>
          <div className="mt-3"><Progress done={stats!.played} total={stats!.total} label={`${stats!.played} of ${stats!.total} matches played`} /></div>
          <h3 className="mt-6 text-sm font-medium text-black/60">Coming up</h3>
          {upcoming.length ? <ul className="mt-2 divide-y divide-black/[0.07] overflow-hidden rounded-md ring-1 ring-black/10">{upcoming.map((f) => (
            <li key={f.id}><ScoreStrip home={{ name: f.home, accent: f.homeAccent, logoKey: f.homeLogo }} away={{ name: f.away, accent: f.awayAccent, logoKey: f.awayLogo }} kickoff={f.kickoffAt}
              below={<div className="flex justify-between gap-3 text-xs text-black/55"><span>{f.competition}{f.venue ? `, ${f.venue}` : ""}</span><Link href={`/competitions/${f.editionId}`} className="font-medium text-black/75 underline">Competition</Link></div>} /></li>))}</ul>
            : <p className="mt-2 text-sm text-black/55">No dated fixtures ahead. They appear here once registration closes and kick-off times are set.</p>}
        </Desk>
        <StatRow items={[["Member clubs", stats!.clubs], ["Registered players", stats!.players], ["Competitions", stats!.competitions], ["Goals", stats!.goals], ["Goals a game", stats!.played ? (stats!.goals / stats!.played).toFixed(1) : "0"]]} />
        <div className="mt-6 grid gap-6 xl:grid-cols-[1.3fr_1fr]">
          <div className="grid min-w-0 content-start gap-6">
            <Panel title="Competitions this season" pad={false} action={<Link href={`${o}/seasons/${season.id}`} className="text-sm text-black/60 hover:text-black hover:underline">Manage</Link>}>
              {eds.length ? <ul className="divide-y divide-black/5">{eds.map((e) => (
                <li key={e.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Link href={`/competitions/${e.id}`} className="font-semibold hover:underline">{e.name}</Link><StatusTag status={e.status} /></div>
                    <p className="text-xs text-black/55">{FORMAT[e.format]} · {e.teams}{e.maxTeams ? ` of ${e.maxTeams}` : ""} teams</p></div>
                  <div className="flex items-center gap-2 text-xs text-black/60 sm:w-48">
                    <div className="h-1.5 flex-1 rounded-full bg-black/5" role="img" aria-label={`${e.played} of ${e.total} matches played`}><div className="h-full rounded-full bg-[#14160f]" style={{ width: `${e.total ? (e.played / e.total) * 100 : 0}%` }} /></div>
                    <span className="tabular-nums">{e.played}/{e.total}</span></div>
                </li>))}</ul>
                : <div className="p-4"><Empty title="No competitions in this season" body="Add your leagues and cups to the season, then open registration so clubs can enter." action={<Link href={`${o}/seasons/${season.id}`} className={btnGhost}>Add competitions</Link>} /></div>}
            </Panel>
          </div>
          <Panel title="Needs you" pad={false} className="min-w-0 self-start">
            {todo.length ? <ul className="divide-y divide-black/5">{todo.map(([n, t, href]) => (
              <li key={href}><Link href={href} className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-black/[0.02]"><span className="flex size-7 items-center justify-center rounded-full bg-amber-100 text-xs font-bold tabular-nums text-amber-900">{n}</span><span className="flex-1">{t}</span><ArrowRight className="size-4 text-black/40" /></Link></li>))}</ul>
              : <p className="px-4 py-6 text-center text-sm text-black/55">All caught up. Nothing is waiting for a decision.</p>}
          </Panel>
        </div>
      </>}
    </>
  );
}
