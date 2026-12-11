import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { Field } from "@/components/form-bits";
import { ActionForm } from "@/components/manager-bits";
import { Select } from "@/components/org-forms";
import { FORMAT, GENDER, StatusButtons, StatusPill } from "@/components/org-bits";
import { addEdition, setEditionStatus, setSeasonStatus } from "@/app/actions/org";
import { getCompetitions, getEditions, getSeason, orgFor } from "@/lib/org-data";
import { money } from "@/lib/site-data";
import { nextStatuses, type StatusOf } from "@/lib/governance";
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
  const [editions, comps] = await Promise.all([getEditions(season.id), getCompetitions(ctx.org.id)]);
  const free = comps.filter(({ c }) => !editions.some((e) => e.c.id === c.id));
  const open = season.status !== "completed" && season.status !== "archived";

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
            <ul className="mt-3 divide-y divide-black/10">{editions.map(({ e, c }) => (
              <li key={e.id} className="grid gap-2 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2"><b className="mk-h text-2xl">{c.name}</b><StatusPill status={e.status} /></div>
                <p className="text-sm text-black/60">{FORMAT[c.format]} · {GENDER[c.gender]} · {c.ageGroup === "open" ? "Open age" : c.ageGroup}{e.maxTeams ? ` · up to ${e.maxTeams} teams` : ""} · {e.entryFeeCents ? `${money(e.entryFeeCents, e.currency)} entry` : "Free entry"}</p>
                {ctx.can("manage_competitions") && <StatusButtons next={nextStatuses("competitionSeason", e.status as StatusOf<"competitionSeason">)} act={(to) => setEditionStatus.bind(null, slug, e.id, to as StatusOf<"competitionSeason">)} />}
              </li>))}</ul>
          ) : <p className="mt-3 border border-dashed border-black/20 p-6 text-center text-black/60">No competitions in this season yet.</p>}
        </section>

        {ctx.can("manage_competitions") && open && (
          <section className="border border-black/10 bg-[#f4f5ef] p-6">
            <h2 className="mk-h text-3xl">Add a competition</h2>
            {free.length ? (
              <ActionForm action={addEdition.bind(null, slug, season.id)} submit="Add to season" className="mt-5 grid gap-4">
                <Select label="Competition" name="competitionId" required options={free.map(({ c }) => [c.id, c.name])} />
                <div className="grid gap-4 sm:grid-cols-2"><Field label="Maximum teams" name="maxTeams" type="number" min="2" max="128" /><Field label="Currency" name="currency" defaultValue="USD" required maxLength={3} /></div>
                <Field label="Entry fee (0 for free)" name="fee" placeholder="0" />
                <p className="text-xs text-black/50">Points, tiebreakers and squad size start from the sport&apos;s usual rules.</p>
              </ActionForm>
            ) : <p className="mt-3 text-black/60">Every competition is already in this season. <Link href={`/org/${slug}`} className="font-semibold text-black underline">Create another competition</Link>.</p>}
          </section>)}
      </div>
    </main>
  );
}
