import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { Field } from "@/components/form-bits";
import { ActionForm } from "@/components/manager-bits";
import { ActionButtons, Select } from "@/components/org-forms";
import { FORMAT, GENDER, QUIET, StatusButtons, StatusPill, VERBS } from "@/components/org-bits";
import { addEdition, setSeasonStatus } from "@/app/actions/org";
import { decideAffiliation, decideEntry } from "@/app/actions/entries";
import { changeEdition, decideRegistration, updateRules } from "@/app/actions/competition";
import { getAffiliations, getCompetitions, getEditions, getSeason, getSeasonEntries, getSeasonRegistrations, orgFor } from "@/lib/org-data";
import { money } from "@/lib/site-data";
import { nextStatuses, type CompetitionRules, type StatusOf } from "@/lib/governance";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Season | ${BRAND.name}` };

export default function SeasonPage({ params }: PageProps<"/org/[slug]/seasons/[id]">) {
  return (
    <div className="min-h-screen bg-white text-black"><SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16 text-black/60">Loading the season...</p>}><Season params={params} /></Suspense>
    </div>
  );
}

async function Season({ params }: { params: Promise<{ slug: string; id: string }> }) {
  await connection(); // private, live data: always render per request
  const { slug, id } = await params;
  const ctx = await orgFor(slug, "view");
  if (!ctx) notFound();
  const season = await getSeason(ctx.org.id, id);
  if (!season) notFound();
  const [editions, comps, clubs, entries, regs] = await Promise.all([
    getEditions(season.id), getCompetitions(ctx.org.id), getAffiliations(ctx.org.id, season.id), getSeasonEntries(ctx.org.id, season.id), getSeasonRegistrations(ctx.org.id, season.id),
  ]);
  const free = comps.filter(({ c }) => !editions.some((e) => e.c.id === c.id));
  const open = season.status !== "completed" && season.status !== "archived";
  const manage = ctx.can("manage_competitions");
  const pendingRegs = regs.filter((r) => r.r.status === "pending");

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <Link href={`/org/${slug}`} className="text-sm text-black/60 hover:text-black hover:underline">{ctx.org.name}</Link>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="mk-h text-5xl md:text-6xl">Season {season.name}</h1><p className="mt-2 text-black/60">{season.startsOn} to {season.endsOn} · ages on {season.ageCutoffOn}</p></div>
        <div className="grid justify-items-end gap-2"><StatusPill status={season.status} />
          {ctx.can("manage_seasons") && <StatusButtons next={nextStatuses("season", season.status as StatusOf<"season">)} act={(to) => setSeasonStatus.bind(null, slug, season.id, to as StatusOf<"season">)} />}</div>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <section className="border border-black/10 bg-[#f4f5ef] p-6">
          <h2 className="mk-h text-3xl">Competitions this season</h2>
          {editions.length ? (
            <ul className="mt-3 divide-y divide-black/10">{editions.map(({ e, c }) => {
              const rules = e.rules as CompetitionRules;
              return (
                <li key={e.id} className="grid gap-2 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2"><Link href={`/competitions/${e.id}`} className="mk-h text-2xl hover:underline">{c.name}</Link><StatusPill status={e.status} /></div>
                  <p className="text-sm text-black/60">{FORMAT[c.format]} · {GENDER[c.gender]} · {c.ageGroup === "open" ? "Open age" : c.ageGroup}{e.maxTeams ? ` · up to ${e.maxTeams} teams` : ""} · {e.entryFeeCents ? `${money(e.entryFeeCents, e.currency)} entry` : "Free entry"}</p>
                  <p className="text-sm text-black/60">{rules.points.win}/{rules.points.draw}/{rules.points.loss} points for win/draw/loss · plays each team {rules.legs === 1 ? "once" : `${rules.legs} times`}</p>
                  {manage && <ActionButtons items={nextStatuses("competitionSeason", e.status as StatusOf<"competitionSeason">).map((to) => ({ label: VERBS[to] ?? to, quiet: QUIET.includes(to), act: changeEdition.bind(null, slug, e.id, to) }))} />}
                  {e.status === "scheduled" && <p className="text-sm text-black/60">Fixtures are drawn. <Link href={`/competitions/${e.id}`} className="font-semibold text-black underline">See fixtures and record results</Link>.</p>}
                  <Entries rows={entries.filter((x) => x.entry.competitionSeasonId === e.id)} max={e.maxTeams} slug={slug} canDecide={manage} />
                  {manage && e.status !== "completed" && e.status !== "cancelled" && (
                    <details className="mt-1"><summary className="cursor-pointer text-sm font-semibold text-black/80">Edit rules</summary>
                      <ActionForm action={updateRules.bind(null, slug, e.id)} submit="Save rules" className="mt-3 grid gap-4">
                        <div className="grid grid-cols-3 gap-4"><Field label="Win" name="win" type="number" min="0" max="10" defaultValue={String(rules.points.win)} required /><Field label="Draw" name="draw" type="number" min="0" max="10" defaultValue={String(rules.points.draw)} required /><Field label="Loss" name="loss" type="number" min="0" max="10" defaultValue={String(rules.points.loss)} required /></div>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field label="Games against each team" name="legs" type="number" min="1" max="4" defaultValue={String(rules.legs)} required hint="Fixed once fixtures are drawn." />
                          <Field label="Matchday squad size" name="maxSquad" type="number" min="1" max="60" defaultValue={String(rules.maxSquad)} required />
                          <Field label="Promotion places" name="promotion" type="number" min="0" max="10" defaultValue={String(rules.promotionPlaces)} required />
                          <Field label="Relegation places" name="relegation" type="number" min="0" max="10" defaultValue={String(rules.relegationPlaces)} required />
                        </div>
                        <Select label="When teams are level on points" name="order" required defaultValue={rules.tiebreakers[1] === "head_to_head" ? "head_to_head" : "difference"} options={[["difference", "Goal difference, then goals scored, then head to head"], ["head_to_head", "Head to head first, then goal difference"]]} />
                      </ActionForm>
                    </details>)}
                </li>);
            })}</ul>
          ) : <p className="mt-3 border border-dashed border-black/20 p-6 text-center text-black/60">No competitions in this season yet.</p>}
        </section>

        {manage && open && (
          <section className="self-start border border-black/10 bg-[#f4f5ef] p-6">
            <h2 className="mk-h text-3xl">Add a competition</h2>
            {free.length ? (
              <ActionForm action={addEdition.bind(null, slug, season.id)} submit="Add to season" className="mt-5 grid gap-4">
                <Select label="Competition" name="competitionId" required options={free.map(({ c }) => [c.id, c.name])} />
                <div className="grid gap-4 sm:grid-cols-2"><Field label="Maximum teams" name="maxTeams" type="number" min="2" max="128" /><Field label="Currency" name="currency" defaultValue="USD" required maxLength={3} /></div>
                <Field label="Entry fee (0 for free)" name="fee" placeholder="0" />
                <p className="text-xs text-black/50">Points, tiebreakers and squad size start from the sport&apos;s usual rules. You can change them after adding.</p>
              </ActionForm>
            ) : <p className="mt-3 text-black/60">Every competition is already in this season. <Link href={`/org/${slug}`} className="font-semibold text-black underline">Create another competition</Link>.</p>}
          </section>)}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section className="border border-black/10 bg-[#f4f5ef] p-6">
          <h2 className="mk-h text-3xl">Clubs this season</h2>
          <p className="mt-1 text-sm text-black/60">Clubs ask to join when they first enter one of your competitions. Approve a club before accepting its entries.</p>
          {clubs.length ? (
            <ul className="mt-3 divide-y divide-black/10">{clubs.map(({ a, club }) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div><Link href={`/clubs/${club.slug}`} className="font-semibold hover:underline">{club.name}</Link>{club.city && <span className="text-sm text-black/60"> · {club.city}</span>}</div>
                <div className="flex flex-wrap items-center gap-3"><StatusPill status={a.status} />
                  {ctx.can("approve_affiliations") && <StatusButtons next={nextStatuses("affiliation", a.status as StatusOf<"affiliation">)} act={(to) => decideAffiliation.bind(null, slug, a.id, to as StatusOf<"affiliation">)} />}</div>
              </li>))}</ul>
          ) : <p className="mt-3 border border-dashed border-black/20 p-6 text-center text-black/60">No clubs yet. Open registration on a competition and clubs can enter from their dashboard.</p>}
        </section>

        <section className="border border-black/10 bg-[#f4f5ef] p-6">
          <h2 className="mk-h text-3xl">Player registrations</h2>
          <p className="mt-1 text-sm text-black/60">{regs.filter((r) => r.r.status === "approved").length} approved · {pendingRegs.length} waiting. Age groups are checked against {season.ageCutoffOn}.</p>
          {regs.length ? (
            <ul className="mt-3 divide-y divide-black/10">{regs.filter((r) => r.r.status !== "ended").map((r) => (
              <li key={r.r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div><b>{r.player}</b><p className="text-sm text-black/60">{r.club} · {r.team} · born {r.dob}{r.r.registrationNumber ? ` · ${r.r.registrationNumber}` : ""}</p></div>
                <div className="flex flex-wrap items-center gap-3"><StatusPill status={r.r.status} />
                  {ctx.can("approve_registrations") && <StatusButtons next={nextStatuses("registration", r.r.status as StatusOf<"registration">)} act={(to) => decideRegistration.bind(null, slug, r.r.id, to as StatusOf<"registration">)} />}</div>
              </li>))}</ul>
          ) : <p className="mt-3 border border-dashed border-black/20 p-6 text-center text-black/60">No players registered yet. Clubs register players from their dashboard once they have entered.</p>}
        </section>
      </div>
    </main>
  );
}

type EntryRow = Awaited<ReturnType<typeof getSeasonEntries>>[number];

function Entries({ rows, max, slug, canDecide }: { rows: EntryRow[]; max: number | null; slug: string; canDecide: boolean }) {
  const live = rows.filter((r) => r.entry.status !== "withdrawn");
  if (!live.length) return <p className="text-sm text-black/50">No entries yet.</p>;
  const accepted = live.filter((r) => r.entry.status === "accepted").length;
  const full = max !== null && accepted >= max;
  return (
    <div className="mt-2 border-t border-black/10 pt-3">
      <p className="text-sm font-semibold text-black/80">Entries · {accepted} accepted{max ? ` of ${max}` : ""}</p>
      <ul className="mt-2 grid gap-2">{live.map((r) => {
        const next = nextStatuses("entry", r.entry.status as StatusOf<"entry">).filter((to) => to !== "withdrawn" && (to !== "accepted" || (r.affiliation === "approved" && !full)));
        return (
          <li key={r.entry.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span><Link href={`/clubs/${r.clubSlug}`} className="font-semibold hover:underline">{r.club}</Link> · {r.team}</span>
            <span className="flex flex-wrap items-center gap-2"><StatusPill status={r.entry.status} />
              {canDecide && r.entry.status === "pending" && r.affiliation !== "approved" && <span className="text-black/55">Approve the club first</span>}
              {canDecide && r.entry.status === "pending" && r.affiliation === "approved" && full && <span className="text-black/55">Full</span>}
              {canDecide && <StatusButtons next={next} act={(to) => decideEntry.bind(null, slug, r.entry.id, to as StatusOf<"entry">)} />}</span>
          </li>);
      })}</ul>
    </div>
  );
}
