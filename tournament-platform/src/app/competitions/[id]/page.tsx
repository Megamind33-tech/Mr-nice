import type { Metadata } from "next";
import Link from "next/link";
import { EventSponsors } from "@/components/gsn/event-sponsors";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { editionEvents } from "@/lib/tickets-data";
import { formatMoney } from "@/lib/billing/rules";
import { Field } from "@/components/form-bits";
import { ActionForm } from "@/components/manager-bits";
import { Select } from "@/components/org-forms";
import { FORMAT, GENDER, StatusPill } from "@/components/org-bits";
import { recordResult } from "@/app/actions/competition";
import { getEditionDetail, orgFor } from "@/lib/org-data";
import { computeStandings, promotionRelegation, type CompetitionRules, type StandingFixture } from "@/lib/governance";
import { BRAND } from "@/lib/brand";
import { Crest, FormGuide, ScoreStrip, type Side } from "@/components/scoreboard";
import { AutoRefresh } from "@/components/auto-refresh";
import { currentRound, formGuide } from "@/lib/form-guide";

export const metadata: Metadata = { title: `Competition | ${BRAND.name}` };

export default function CompetitionPage({ params }: PageProps<"/competitions/[id]">) {
  return (
    <div className="min-h-screen bg-white text-black"><SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16 text-black/60">Loading the competition...</p>}><Body params={params} /></Suspense>
    </div>
  );
}

async function Body({ params }: { params: Promise<{ id: string }> }) {
  await connection(); // live table: always render per request
  const { id } = await params;
  const d = await getEditionDetail(id);
  if (!d || d.e.status === "draft") notFound();
  const [editor, ticketed] = await Promise.all([orgFor(d.o.slug, "confirm_results"), editionEvents(id)]);
  const rules = d.e.rules as CompetitionRules;
  const name = new Map(d.entries.map((x) => [x.entry.teamId, x.club === x.team ? x.club : `${x.club} ${x.team}`]));
  const byTeam = new Map(d.entries.map((x) => [x.entry.teamId, x]));
  const label = (t: string | null) => (t ? name.get(t) ?? "Withdrawn team" : "To be decided");
  const side = (t: string | null): Side => { const x = t ? byTeam.get(t) : undefined; return { name: label(t), accent: x?.accent ?? "#d4d6cc", logoKey: x?.logoKey, href: x ? `/clubs/${x.clubSlug}` : null }; };
  const knockout = d.c.format === "knockout";
  const official = d.fixtures.filter((f) => f.confirmedAt && f.homeTeamId && f.awayTeamId && f.homeScore !== null);
  const table = knockout ? [] : computeStandings(d.entries.map((x) => x.entry.teamId),
    official.map((f) => ({ homeTeamId: f.homeTeamId!, awayTeamId: f.awayTeamId!, homeScore: f.homeScore!, awayScore: f.awayScore!, status: f.status === "forfeit" ? "forfeit" : "played", winnerTeamId: f.winnerTeamId }) as StandingFixture),
    rules, new Map(d.entries.map((x) => [x.entry.teamId, x.entry.pointsDeducted])));
  const played = official.map((f) => ({ round: f.round, homeTeamId: f.homeTeamId!, awayTeamId: f.awayTeamId!, homeScore: f.homeScore!, awayScore: f.awayScore!, winnerTeamId: f.winnerTeamId }));
  const moves = promotionRelegation(table, rules);
  const rounds = [...new Set(d.fixtures.map((f) => f.round))];
  const now = currentRound(d.fixtures);
  const champion = knockout ? d.fixtures.find((f) => f.round === Math.max(...rounds) && f.winnerTeamId)?.winnerTeamId : null;
  const next = d.fixtures.find((f) => f.round === now && !f.confirmedAt && f.homeTeamId && f.awayTeamId);
  const roundName = (r: number) => d.fixtures.find((f) => f.round === r)?.stage ?? `Round ${r}`;
  const done = (r: number) => d.fixtures.filter((f) => f.round === r).every((f) => f.confirmedAt || f.status === "played");

  return (
    <main>
      {d.fixtures.some((f) => f.status === "live" && !f.confirmedAt) && <AutoRefresh seconds={20} />}
      <header className="border-b border-black/10 bg-[#f4f5ef]">
        <div className="mx-auto max-w-6xl px-5 pb-8 pt-10">
          <p className="text-sm text-black/60"><Link href={`/org/${d.o.slug}`} className="hover:underline">{d.o.name}</Link>, season {d.s.name}</p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <h1 className="font-[family-name:var(--font-display)] text-5xl font-bold leading-[0.95] md:text-7xl">{d.c.name}</h1>
            <StatusPill status={d.e.status} />
          </div>
          <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-black/65">
            {[["Sport", d.sport], ["Format", FORMAT[d.c.format]], ["Category", `${GENDER[d.c.gender]}, ${d.c.ageGroup === "open" ? "open age" : d.c.ageGroup}`], ["Teams", String(d.entries.length)], ...(rounds.length ? [["Played", `${official.length} of ${d.fixtures.filter((f) => f.homeTeamId && f.awayTeamId).length}`]] : [])].map(([k, v]) => (
              <div key={k} className="flex gap-1.5"><dt className="text-black/45">{k}</dt><dd className="font-medium text-black/80">{v}</dd></div>))}
          </dl>
          {champion && (
            <div className="mt-6 flex items-center gap-4 border-l-4 border-[#14160f] bg-white px-5 py-4">
              <Crest side={side(champion)} size={44} />
              <p><span className="block text-sm text-black/55">Winners</span><span className="font-[family-name:var(--font-display)] text-3xl font-bold">{label(champion)}</span></p>
            </div>)}
          {next && !champion && (
            <div className="mt-6">
              <p className="mb-2 text-sm font-medium text-black/60">Next up in {roundName(next.round)}{next.venue ? `, at ${next.venue}` : ""}</p>
              <div className="overflow-hidden rounded-md ring-1 ring-black/10">
                <ScoreStrip home={side(next.homeTeamId)} away={side(next.awayTeamId)} kickoff={next.kickoffAt} live={next.status === "live" || !!d.live.get(next.id)}
                  homeScore={next.status === "live" ? next.homeScore : null} awayScore={next.status === "live" ? next.awayScore : null} highlight />
              </div>
            </div>)}
          {editor && <p className="mt-5 text-sm text-black/65">You can record results here. <Link href={`/org/${d.o.slug}/seasons/${d.s.id}`} className="font-semibold text-black underline">Back to the season</Link></p>}
        </div>
      </header>

      {rounds.length > 1 && (
        <nav aria-label="Rounds" className="sticky top-0 z-10 border-b border-black/10 bg-white/95 backdrop-blur">
          <ol className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-5 py-2 text-sm">
            {rounds.map((r) => (
              <li key={r} className="shrink-0"><a href={`#round-${r}`} aria-current={r === now ? "step" : undefined}
                className={`block rounded px-3 py-1.5 font-medium ${r === now ? "bg-[#14160f] text-white" : done(r) ? "text-black/45 hover:bg-black/5" : "text-black/75 hover:bg-black/5"}`}>{roundName(r)}</a></li>))}
          </ol>
        </nav>)}

      {ticketed.length > 0 && <section aria-labelledby="tix-h" className="mx-auto max-w-6xl px-5 pt-8">
        <h2 id="tix-h" className="mb-3 text-lg font-semibold">Tickets</h2>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{ticketed.map((t) => (
          <li key={t.id}><Link href={`/tickets/${t.id}`} className="flex min-h-11 items-center gap-3 rounded-lg border border-black/10 px-4 py-3 text-sm hover:border-black/40">
            <span className="min-w-0 flex-1"><span className="block font-semibold">{t.title}</span><span className="text-black/60">{t.startsAt.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {t.venue}</span></span>
            <span className="font-semibold tabular-nums">{formatMoney(t.priceMinor, t.currency)}</span></Link></li>))}</ul>
      </section>}

      <div className={`mx-auto max-w-6xl px-5 py-10 ${knockout ? "" : "grid gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]"}`}>
        <section className="min-w-0" aria-labelledby="fx-h">
          <h2 id="fx-h" className="font-[family-name:var(--font-display)] text-3xl font-bold">Fixtures and results</h2>
          {d.fixtures.length ? rounds.map((r) => {
            const fx = d.fixtures.filter((f) => f.round === r);
            return (
              <div key={r} id={`round-${r}`} className="mt-6 scroll-mt-16">
                <h3 className="flex items-baseline justify-between gap-3 border-b-2 border-[#14160f] pb-1.5">
                  <span className="font-[family-name:var(--font-display)] text-xl font-bold">{roundName(r)}</span>
                  <span className="text-xs text-black/50">{r === now && !done(r) ? "Current round" : done(r) ? "Complete" : `${fx.length} ${fx.length === 1 ? "match" : "matches"}`}</span>
                </h3>
                <ul className="divide-y divide-black/[0.07] border-b border-black/[0.07]">{fx.map((f) => {
                  const bye = f.status === "played" && (!f.homeTeamId || !f.awayTeamId);
                  const can = editor && f.homeTeamId && f.awayTeamId && (d.e.status === "scheduled" || d.e.status === "in_progress");
                  const liveId = d.live.get(f.id);
                  const inPlay = f.status === "live" && !f.confirmedAt; // run by the match official
                  const links = (liveId || f.matchId || can || (editor && !f.confirmedAt)) && (
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                      {liveId && <Link href={`/live/${liveId}`} className="font-semibold text-red-700 underline">● Watch live</Link>}
                      {editor && f.homeTeamId && f.awayTeamId && !f.confirmedAt && <Link href={`/officiate/${f.id}`} className="font-semibold text-black underline">{inPlay ? "Match console (live)" : "Match console"}</Link>}
                      {f.matchId && <Link href={`/matches/${f.matchId}`} className="text-black/70 underline hover:text-black">Match page, scorers and video</Link>}
                      {can && (
                        <details className="w-full"><summary className="cursor-pointer font-semibold text-black/70">{f.confirmedAt ? "Correct the result" : "Record the result"}</summary>
                          <ActionForm action={recordResult.bind(null, d.o.slug, f.id)} submit="Save result" className="mt-3 grid gap-3 pb-2">
                            <div className="grid grid-cols-2 gap-3"><Field label={label(f.homeTeamId)} name="home" type="number" min="0" required defaultValue={f.homeScore?.toString()} /><Field label={label(f.awayTeamId)} name="away" type="number" min="0" required defaultValue={f.awayScore?.toString()} /></div>
                            {knockout && <Select label="If level, who went through" name="winner" defaultValue={f.winnerTeamId ?? ""} options={[["", "Not level"], [f.homeTeamId!, label(f.homeTeamId)], [f.awayTeamId!, label(f.awayTeamId)]]} />}
                          </ActionForm>
                        </details>)}
                    </div>);
                  return (
                    <li key={f.id}>
                      <ScoreStrip home={side(f.homeTeamId)} away={side(f.awayTeamId)} live={inPlay || (!!liveId && !f.confirmedAt)}
                        homeScore={f.confirmedAt || inPlay ? f.homeScore : null} awayScore={f.confirmedAt || inPlay ? f.awayScore : null} kickoff={f.kickoffAt}
                        winner={f.winnerTeamId ? (f.winnerTeamId === f.homeTeamId ? "home" : "away") : null}
                        centre={bye ? <span className="font-sans text-sm font-semibold text-black/50">Bye</span> : undefined} below={links || undefined} />
                    </li>);
                })}</ul>
              </div>);
          }) : <p className="mt-4 border border-dashed border-black/20 p-6 text-center text-black/60">Fixtures are drawn when the organiser closes registration.</p>}
        </section>

        {!knockout && (
          <section className="min-w-0 lg:sticky lg:top-16 lg:self-start" aria-labelledby="tbl-h">
            <h2 id="tbl-h" className="font-[family-name:var(--font-display)] text-3xl font-bold">Table</h2>
            {table.length ? (
              <div className="mt-6 overflow-x-auto">
                <table className="w-full min-w-[30rem] text-sm tabular-nums">
                  <thead className="border-b-2 border-[#14160f] text-left text-xs text-black/55"><tr>
                    <th scope="col" className="w-8 py-2 pr-2 text-right font-medium">#</th><th scope="col" className="py-2 pl-2 font-medium">Team</th>
                    {[["P", "Played"], ["W", "Won"], ["D", "Drawn"], ["L", "Lost"], ["GD", "Goal difference"]].map(([h, t]) => <th key={h} scope="col" className="px-1.5 py-2 text-right font-medium"><abbr title={t} className="no-underline">{h}</abbr></th>)}
                    <th scope="col" className="px-1.5 py-2 text-right font-semibold text-black">Pts</th><th scope="col" className="hidden py-2 pl-3 font-medium sm:table-cell">Form</th></tr></thead>
                  <tbody>{table.map((r, i) => {
                    const up = moves.promoted.includes(r.teamId), down = moves.relegated.includes(r.teamId);
                    const cut = (up && !moves.promoted.includes(table[i + 1]?.teamId)) || (!down && table[i + 1] && moves.relegated.includes(table[i + 1].teamId));
                    return (
                      <tr key={r.teamId} className={cut ? "border-b-2 border-dashed border-black/30" : "border-b border-black/[0.07]"}>
                        <td className="relative py-2.5 pr-2 text-right font-[family-name:var(--font-display)] text-base font-bold">
                          {(up || down) && <span aria-hidden className={`absolute inset-y-1 left-0 w-1 rounded-full ${up ? "bg-[#7fa80f]" : "bg-red-600/70"}`} />}{r.position}</td>
                        <td className="py-2.5 pl-2"><Link href={`/clubs/${byTeam.get(r.teamId)?.clubSlug}`} className="flex items-center gap-2 font-semibold hover:underline"><Crest side={side(r.teamId)} size={22} /><span className="truncate">{label(r.teamId)}</span></Link>
                          {r.deducted ? <span className="text-xs text-black/55">{r.deducted} point{r.deducted > 1 ? "s" : ""} deducted</span> : null}</td>
                        {[r.played, r.won, r.drawn, r.lost].map((v, k) => <td key={k} className="px-1.5 py-2.5 text-right text-black/70">{v}</td>)}
                        <td className="px-1.5 py-2.5 text-right text-black/70">{r.difference > 0 ? `+${r.difference}` : r.difference}</td>
                        <td className="px-1.5 py-2.5 text-right font-[family-name:var(--font-display)] text-lg font-bold">{r.points}</td>
                        <td className="hidden py-2.5 pl-3 sm:table-cell"><FormGuide form={formGuide(r.teamId, played)} /></td>
                      </tr>);
                  })}</tbody>
                </table>
              </div>
            ) : <p className="mt-4 border border-dashed border-black/20 p-6 text-center text-black/60">The table appears once teams are accepted.</p>}
            {(rules.promotionPlaces > 0 || rules.relegationPlaces > 0) && (
              <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-black/60">
                {rules.promotionPlaces > 0 && <li className="flex items-center gap-1.5"><span aria-hidden className="h-3 w-1 rounded-full bg-[#7fa80f]" />Promotion: top {rules.promotionPlaces}</li>}
                {rules.relegationPlaces > 0 && <li className="flex items-center gap-1.5"><span aria-hidden className="h-3 w-1 rounded-full bg-red-600/70" />Relegation: bottom {rules.relegationPlaces}</li>}
              </ul>)}
          </section>)}
      </div>
      <div className="mx-auto max-w-6xl px-5 pb-12"><EventSponsors kind="competition" id={d.e.id} name={`${d.c.name} ${d.s.name}`} /></div>
    </main>
  );
}
