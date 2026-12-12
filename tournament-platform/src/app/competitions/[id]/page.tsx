import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { Field } from "@/components/form-bits";
import { ActionForm } from "@/components/manager-bits";
import { Select } from "@/components/org-forms";
import { FORMAT, GENDER, StatusPill } from "@/components/org-bits";
import { recordResult } from "@/app/actions/competition";
import { getEditionDetail, orgFor } from "@/lib/org-data";
import { computeStandings, promotionRelegation, type CompetitionRules, type StandingFixture } from "@/lib/governance";
import { BRAND } from "@/lib/brand";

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
  const editor = await orgFor(d.o.slug, "confirm_results");
  const rules = d.e.rules as CompetitionRules;
  const name = new Map(d.entries.map((x) => [x.entry.teamId, x.club === x.team ? x.club : `${x.club} ${x.team}`]));
  const slugOf = new Map(d.entries.map((x) => [x.entry.teamId, x.clubSlug]));
  const label = (t: string | null) => (t ? name.get(t) ?? "Withdrawn team" : "To be decided");
  const knockout = d.c.format === "knockout";
  const official = d.fixtures.filter((f) => f.confirmedAt && f.homeTeamId && f.awayTeamId && f.homeScore !== null);
  const table = knockout ? [] : computeStandings(d.entries.map((x) => x.entry.teamId),
    official.map((f) => ({ homeTeamId: f.homeTeamId!, awayTeamId: f.awayTeamId!, homeScore: f.homeScore!, awayScore: f.awayScore!, status: f.status === "forfeit" ? "forfeit" : "played", winnerTeamId: f.winnerTeamId }) as StandingFixture),
    rules, new Map(d.entries.map((x) => [x.entry.teamId, x.entry.pointsDeducted])));
  const moves = promotionRelegation(table, rules);
  const rounds = [...new Set(d.fixtures.map((f) => f.round))];
  const champion = knockout ? d.fixtures.find((f) => f.round === Math.max(...rounds) && f.winnerTeamId)?.winnerTeamId : null;

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <p className="text-sm text-black/60">{d.o.name} · Season {d.s.name}</p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="mk-h text-5xl md:text-6xl">{d.c.name}</h1>
          <p className="mt-2 text-black/60">{d.sport} · {FORMAT[d.c.format]} · {GENDER[d.c.gender]} · {d.c.ageGroup === "open" ? "Open age" : d.c.ageGroup} · {d.entries.length} teams</p></div>
        <StatusPill status={d.e.status} />
      </div>
      {editor && <p className="mt-4 border-l-4 border-black bg-[#c9f53b]/30 px-4 py-3 text-sm">You can record results for this competition. <Link href={`/org/${d.o.slug}/seasons/${d.s.id}`} className="font-semibold underline">Back to the season</Link></p>}
      {champion && <p className="mk-h mt-6 bg-black px-5 py-4 text-2xl text-white">Winners: {label(champion)}</p>}

      <div className={knockout ? "mt-10" : "mt-10 grid gap-8 lg:grid-cols-[1.1fr_1fr]"}>
        {!knockout && (
          <section className="min-w-0">
            <h2 className="mk-h text-3xl">Table</h2>
            {table.length ? (
              <div className="mt-4 overflow-x-auto border border-black/10">
                <table className="w-full min-w-[34rem] text-sm">
                  <thead className="bg-[#f4f5ef] text-left text-black/60"><tr>{["#", "Team", "P", "W", "D", "L", "F", "A", "Diff", "Pts"].map((h) => <th key={h} scope="col" className={h === "Team" ? "px-3 py-2" : "px-2 py-2 text-right"}>{h}</th>)}</tr></thead>
                  <tbody>{table.map((r) => (
                    <tr key={r.teamId} className={moves.promoted.includes(r.teamId) ? "border-t border-black/10 bg-[#c9f53b]/25" : moves.relegated.includes(r.teamId) ? "border-t border-black/10 bg-black/5" : "border-t border-black/10"}>
                      <td className="px-2 py-2 text-right">{r.position}</td>
                      <td className="px-3 py-2 font-semibold"><Link href={`/clubs/${slugOf.get(r.teamId)}`} className="hover:underline">{label(r.teamId)}</Link>{r.deducted ? <span className="font-normal text-black/55"> (−{r.deducted})</span> : null}</td>
                      {[r.played, r.won, r.drawn, r.lost, r.scoreFor, r.scoreAgainst, r.difference].map((v, i) => <td key={i} className="px-2 py-2 text-right">{v}</td>)}
                      <td className="px-2 py-2 text-right font-bold">{r.points}</td>
                    </tr>))}</tbody>
                </table>
              </div>
            ) : <p className="mt-4 border border-dashed border-black/20 p-6 text-center text-black/60">The table appears once teams are accepted.</p>}
            {(rules.promotionPlaces > 0 || rules.relegationPlaces > 0) && <p className="mt-2 text-xs text-black/55">Highlighted: promotion places ({rules.promotionPlaces}); shaded: relegation places ({rules.relegationPlaces}).</p>}
          </section>)}

        <section className="min-w-0">
          <h2 className="mk-h text-3xl">Fixtures and results</h2>
          {d.fixtures.length ? rounds.map((r) => {
            const fx = d.fixtures.filter((f) => f.round === r);
            return (
              <div key={r} className="mt-5">
                <h3 className="mk-h text-xl">{fx[0].stage ?? `Round ${r}`}</h3>
                <ul className="mt-2 divide-y divide-black/10 border border-black/10">{fx.map((f) => {
                  const bye = f.status === "played" && (!f.homeTeamId || !f.awayTeamId);
                  const can = editor && f.homeTeamId && f.awayTeamId && (d.e.status === "scheduled" || d.e.status === "in_progress");
                  return (
                    <li key={f.id} className="grid gap-3 p-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className={f.winnerTeamId && f.winnerTeamId === f.homeTeamId ? "font-bold" : ""}>{label(f.homeTeamId)}</span>
                        <span className="mk-h shrink-0 text-lg">{bye ? "Bye" : f.homeScore !== null ? `${f.homeScore} – ${f.awayScore}` : "v"}</span>
                        <span className={f.winnerTeamId && f.winnerTeamId === f.awayTeamId ? "text-right font-bold" : "text-right"}>{label(f.awayTeamId)}</span>
                      </div>
                      {(d.live.get(f.id) || f.matchId) && <div className="flex gap-4 text-sm">
                        {d.live.get(f.id) && <Link href={`/live/${d.live.get(f.id)}`} className="font-semibold text-red-700 underline">● Watch live</Link>}
                        {f.matchId && <Link href={`/matches/${f.matchId}`} className="underline">Match page, scorers and video</Link>}</div>}
                      {can && (
                        <details><summary className="cursor-pointer text-sm font-semibold text-black/70">{f.confirmedAt ? "Correct the result" : "Record the result"}</summary>
                          <ActionForm action={recordResult.bind(null, d.o.slug, f.id)} submit="Save result" className="mt-3 grid gap-3">
                            <div className="grid grid-cols-2 gap-3"><Field label={label(f.homeTeamId)} name="home" type="number" min="0" required defaultValue={f.homeScore?.toString()} /><Field label={label(f.awayTeamId)} name="away" type="number" min="0" required defaultValue={f.awayScore?.toString()} /></div>
                            {knockout && <Select label="If level, who went through" name="winner" defaultValue={f.winnerTeamId ?? ""} options={[["", "Not level"], [f.homeTeamId!, label(f.homeTeamId)], [f.awayTeamId!, label(f.awayTeamId)]]} />}
                          </ActionForm>
                        </details>)}
                    </li>);
                })}</ul>
              </div>);
          }) : <p className="mt-4 border border-dashed border-black/20 p-6 text-center text-black/60">Fixtures are drawn when the organiser closes registration.</p>}
        </section>
      </div>
    </main>
  );
}
