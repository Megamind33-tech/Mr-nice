import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { ResultForm } from "@/components/workspace/result-form";
import { recordResult } from "@/app/actions/competition";
import { orgFor } from "@/lib/org-data";
import { orgResults } from "@/lib/org-console";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Results | ${BRAND.name}` };
const when = (d: Date | null) => d ? d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "No date set";

export default async function Results({ params }: PageProps<"/org/[slug]/results">) {
  await connection();
  const { slug } = await params;
  const ctx = await orgFor(slug, "view");
  if (!ctx) notFound();
  const { due, recent } = await orgResults(ctx.org.id);
  const can = ctx.can("confirm_results");
  return (
    <>
      <PageHead title="Results" sub="Only results made official here count in the tables. Scores are never changed automatically." />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel title={`Waiting for a result (${due.length})`} pad={false} className="min-w-0">
          {!can && <p className="px-4 pt-3 text-xs text-black/50">Your role can see results but not record them.</p>}
          {due.length ? <ul className="divide-y divide-black/5">{due.map((r) => (
            <li key={r.f.id} className="grid gap-3 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0"><p className="font-medium">{r.home} v {r.away}</p>
                  <p className="text-xs text-black/55">{r.competition} · {r.f.stage ?? `Round ${r.f.round}`} · {when(r.f.kickoffAt)}{r.f.venue ? ` · ${r.f.venue}` : ""}</p></div>
              </div>
              {can && <details className="group"><summary className="cursor-pointer text-sm font-semibold text-black/75 hover:text-black">Record the score</summary>
                <div className="mt-3 max-w-md"><ResultForm action={recordResult.bind(null, slug, r.f.id)} home={r.home ?? "Home"} away={r.away ?? "Away"} homeId={r.f.homeTeamId!} awayId={r.f.awayTeamId!} knockout={r.format === "knockout"} /></div></details>}
            </li>))}</ul>
            : <div className="p-4"><Empty title="No results waiting" body="Games appear here once their kick-off time has passed." /></div>}
        </Panel>
        <Panel title="Latest official results" pad={false} className="min-w-0 self-start">
          {recent.length ? <ul className="divide-y divide-black/5">{recent.map((r) => (
            <li key={r.f.id}><Link href={`/competitions/${r.f.competitionSeasonId}`} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-black/[0.02]">
              <span className="min-w-0 flex-1 truncate">{r.home}</span><b className="tabular-nums">{r.f.homeScore} - {r.f.awayScore}</b><span className="min-w-0 flex-1 truncate text-right">{r.away}</span></Link></li>))}</ul>
            : <p className="px-4 py-6 text-center text-sm text-black/55">No official results yet.</p>}
        </Panel>
      </div>
    </>
  );
}
