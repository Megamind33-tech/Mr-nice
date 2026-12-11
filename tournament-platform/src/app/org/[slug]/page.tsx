import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { Field } from "@/components/form-bits";
import { ActionForm } from "@/components/manager-bits";
import { Select } from "@/components/org-forms";
import { AGE_GROUPS, FORMAT, GENDER, StatusButtons, StatusPill } from "@/components/org-bits";
import { createCompetition, createSeason, setSeasonStatus } from "@/app/actions/org";
import { getCompetitions, getSeasons, getSports, orgFor, ORG_KINDS } from "@/lib/org-data";
import { nextStatuses, type StatusOf } from "@/lib/governance";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Organiser HQ | ${BRAND.name}` };

export default function OrgPage({ params }: PageProps<"/org/[slug]">) {
  return (
    <div className="min-h-screen bg-white text-black"><SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16 text-black/60">Loading your organisation...</p>}><Org params={params} /></Suspense>
    </div>
  );
}

async function Org({ params }: { params: Promise<{ slug: string }> }) {
  await connection(); // private, live data: always render per request
  const { slug } = await params;
  const ctx = await orgFor(slug, "view");
  if (!ctx) notFound();
  const { org, can } = ctx;
  const [seasons, comps, sports] = await Promise.all([getSeasons(org.id), getCompetitions(org.id), getSports()]);
  const year = new Date().getFullYear();

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <p className="mk-h text-lg text-black">Organiser HQ · {ORG_KINDS[org.kind as keyof typeof ORG_KINDS] ?? org.kind}</p>
      <div className="flex flex-wrap items-end justify-between gap-4"><h1 className="mk-h text-5xl md:text-6xl">{org.name}</h1>
        <Link href={`/org/${slug}/members`} className="mk-h border border-black/50 px-5 py-2.5 text-lg hover:border-black hover:text-black">Members</Link>
        <Link href={`/org/${slug}/production`} className="mk-h border border-black/50 px-5 py-2.5 text-lg hover:border-black hover:text-black">Match recording</Link></div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <section className="border border-black/10 bg-[#f4f5ef] p-6">
          <h2 className="mk-h text-3xl">Seasons</h2>
          {seasons.length ? (
            <ul className="mt-3 divide-y divide-black/10">{seasons.map((s) => (
              <li key={s.id} className="grid gap-2 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2"><Link href={`/org/${slug}/seasons/${s.id}`} className="mk-h text-2xl hover:underline">{s.name}</Link><StatusPill status={s.status} /></div>
                <p className="text-sm text-black/60">{s.startsOn} to {s.endsOn} · ages on {s.ageCutoffOn}</p>
                {can("manage_seasons") && <StatusButtons next={nextStatuses("season", s.status as StatusOf<"season">)} act={(to) => setSeasonStatus.bind(null, slug, s.id, to as StatusOf<"season">)} />}
              </li>))}</ul>
          ) : <p className="mt-3 border border-dashed border-black/20 p-6 text-center text-black/60">No seasons yet. Add your first season below.</p>}
          {can("manage_seasons") && <>
            <h3 className="mk-h mt-6 text-2xl">Add a season</h3>
            <ActionForm action={createSeason.bind(null, slug)} submit="Add season" className="mt-3 grid gap-4">
              <Field label="Name" name="name" placeholder={`${year}/${String(year + 1).slice(2)}`} required />
              <div className="grid gap-4 sm:grid-cols-2"><Field label="Starts" name="startsOn" type="date" required /><Field label="Ends" name="endsOn" type="date" required /></div>
              <Field label="Age cutoff date" name="ageCutoffOn" type="date" required defaultValue={`${year}-01-01`} hint="Age groups such as U17 are measured on this date." />
            </ActionForm></>}
        </section>

        <section className="border border-black/10 bg-[#f4f5ef] p-6">
          <h2 className="mk-h text-3xl">Competitions</h2>
          {comps.length ? (
            <ul className="mt-3 divide-y divide-black/10">{comps.map(({ c, sport }) => (
              <li key={c.id} className="py-4"><b>{c.name}</b>
                <p className="text-sm text-black/60">{sport} · {FORMAT[c.format]} · {GENDER[c.gender]} · {c.ageGroup === "open" ? "Open age" : c.ageGroup}{c.tier ? ` · Division ${c.tier}` : ""}</p></li>))}</ul>
          ) : <p className="mt-3 border border-dashed border-black/20 p-6 text-center text-black/60">No competitions yet. Add your leagues and cups below, then add them to a season.</p>}
          {can("manage_competitions") && <>
            <h3 className="mk-h mt-6 text-2xl">Add a competition</h3>
            <ActionForm action={createCompetition.bind(null, slug)} submit="Add competition" className="mt-3 grid gap-4">
              <Field label="Name" name="name" placeholder="Super League" required />
              <div className="grid gap-4 sm:grid-cols-2">
                <Select label="Sport" name="sportId" required defaultValue={org.sportId ?? sports[0]?.id} options={sports.map((s) => [s.id, s.name])} />
                <Select label="Format" name="format" required defaultValue="league" options={Object.entries(FORMAT)} />
                <Select label="Who plays" name="gender" required defaultValue="men" options={Object.entries(GENDER)} />
                <Select label="Age group" name="ageGroup" required defaultValue="open" options={AGE_GROUPS} />
              </div>
              <Field label="Division" name="tier" type="number" min="1" max="20" hint="1 for the top division. Leave empty for a cup." />
            </ActionForm></>}
        </section>
      </div>
    </main>
  );
}
