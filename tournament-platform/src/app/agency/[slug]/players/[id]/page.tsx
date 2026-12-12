import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Star } from "lucide-react";
import { createScoutReport, requestRepresentation, toggleAgencyShortlist } from "@/app/actions/talent";
import { GrowthSections } from "@/components/growth";
import { ActButton } from "@/components/workspace/forms";
import { RepRequestForm, ScoutReportForm } from "@/components/workspace/talent-forms";
import { Avatar, btnGhost, PageHead, Panel } from "@/components/workspace/ui";
import { getPlayerById } from "@/lib/data";
import { ageOn } from "@/lib/slug";
import { agencyFor, agencyReports, agencyShortlist, growthViewer, playerAgency } from "@/lib/talent-data";
import { AREAS, canRepresent, canScout, POTENTIAL, RECOMMENDATION } from "@/lib/talent";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Player | ${BRAND.name}` };

export default async function AgencyPlayer({ params }: PageProps<"/agency/[slug]/players/[id]">) {
  const { slug, id } = await params;
  const ctx = await agencyFor(slug);
  if (!ctx) notFound();
  const p = await getPlayerById(id); // public-eligible only
  if (!p) notFound();
  const a = ctx.agency;
  const [reports, short, agent, viewer] = await Promise.all([agencyReports(a.id, p.id), agencyShortlist(a.id), playerAgency(p.id), growthViewer(p.id)]);
  const saved = short.some((s) => s.player.id === p.id);
  const ours = agent?.id === a.id;
  return (
    <>
      <PageHead crumbs={[["Player search", `/agency/${slug}/players`], [p.name]]} title={p.name}
        sub={<>{p.position} · Age {ageOn(p.dateOfBirth)} · {p.clubName}{agent ? ` · Agent: ${agent.name}` : ""}{p.openToOffers ? " · Open to offers" : ""}</>}
        actions={<><Link href={`/players/${p.id}`} className={btnGhost} target="_blank">Public profile</Link>
          <ActButton act={toggleAgencyShortlist.bind(null, slug, p.id)}><Star className={`size-4 ${saved ? "fill-current" : ""}`} />{saved ? "Shortlisted" : "Shortlist"}</ActButton></>} />
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="grid min-w-0 grid-cols-1 content-start gap-6">
          <GrowthSections playerId={p.id} privateData={viewer === "agency"} />
          {canScout(a.kind) && (
            <Panel title={`Your reports on ${p.name.split(" ")[0]} (${reports.length})`}>
              {reports.length ? <ul className="grid gap-3">{reports.map(({ r, author }) => (
                <li key={r.id} className="rounded-md border border-black/10 p-3 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2"><b>{r.watchedOn} · {r.context}</b><span className="text-xs font-semibold">{RECOMMENDATION[r.recommendation as keyof typeof RECOMMENDATION]} · {POTENTIAL[r.potential as keyof typeof POTENTIAL]}</span></div>
                  <p className="mt-1 text-xs tabular-nums text-black/60">{(Object.keys(AREAS) as (keyof typeof AREAS)[]).map((k) => `${AREAS[k]} ${r[k]}`).join(" · ")} · by {author ?? "former member"}{r.sharedWithClub ? " · shared with club" : ""}</p>
                  <p className="mt-2"><b>Strengths:</b> {r.strengths}</p><p className="mt-1"><b>To work on:</b> {r.weaknesses}</p><p className="mt-1 whitespace-pre-line">{r.summary}</p>
                </li>))}</ul> : <p className="text-sm text-black/55">No reports yet.</p>}
            </Panel>)}
        </div>
        <div className="grid min-w-0 grid-cols-1 content-start gap-6">
          {canRepresent(a.kind) && (
            <Panel title="Representation">
              {ours ? <p className="text-sm">Your agency represents {p.name}. Their tests and coach reports are shown here.</p>
                : agent ? <p className="text-sm text-black/60">{p.name} is represented by {agent.name}.</p>
                : !a.verifiedAt ? <p className="text-sm text-black/60">You can ask to represent players once your licence is verified.</p>
                : <RepRequestForm action={requestRepresentation.bind(null, slug, p.id)} name={p.name.split(" ")[0]} />}
            </Panel>)}
          {canScout(a.kind) && <Panel title="New scouting report"><ScoutReportForm action={createScoutReport.bind(null, slug, p.id)} /></Panel>}
          <Panel title="Club"><div className="flex items-center gap-3"><Avatar name={p.clubName} /><Link href={`/clubs/${p.clubSlug}`} className="font-semibold hover:underline">{p.clubName}</Link></div></Panel>
        </div>
      </div>
    </>
  );
}
