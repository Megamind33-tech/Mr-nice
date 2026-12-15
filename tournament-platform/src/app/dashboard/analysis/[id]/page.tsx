import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireSeat } from "@/lib/guard";
import { PageHead } from "@/components/workspace/ui";
import { AnalysisViewer } from "@/components/analysis/viewer";
import { AutoRefresh } from "@/components/analysis/auto-refresh";
import { getJob, getTags } from "@/lib/analysis-data";
import { STATUS_LABEL, hasTracking, isStatus } from "@/lib/analysis";
import { getSquad } from "@/lib/data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Match analysis | ${BRAND.name}` };

export default async function AnalysisView({ params }: PageProps<"/dashboard/analysis/[id]">) {
  await connection();
  const ctx = await requireSeat("squad");
  const job = await getJob(ctx.club.id, (await params).id);
  if (!job) notFound();
  const status = isStatus(job.status) ? job.status : "queued";
  const busy = ["queued", "tracking", "project_queued", "projecting"].includes(status);
  const [tags, squad] = hasTracking(status) ? await Promise.all([getTags(job.id), getSquad(ctx.club.id)]) : [[], []];
  const sub = busy ? `${STATUS_LABEL[status]}${["tracking", "projecting"].includes(status) ? ` ${Math.round(job.progress * 100)}%` : ""}${job.message ? `. ${job.message}` : ""}`
    : status === "failed" ? `Failed. ${job.error ?? ""}` : job.error ? `Last measuring attempt failed: ${job.error}` : STATUS_LABEL[status];
  return (
    <>
      <AutoRefresh active={busy} />
      <PageHead title={job.title} crumbs={[["Match analysis", "/dashboard/analysis"]]} sub={sub} />
      {!hasTracking(status) ? (
        <div className="grid min-h-[320px] place-items-center rounded-[22px] bg-[#07090d] p-8 text-center text-white ring-1 ring-white/10">
          <div className="max-w-md"><p className="font-[family-name:var(--font-display)] text-4xl font-bold uppercase tracking-wide">{status === "failed" ? "Could not be analysed" : "In the queue"}</p>
            <p className="mt-2 text-white/60">{status === "failed" ? job.error ?? "Try uploading it again." : "The analysis worker picks videos up in order. This page updates by itself."}</p>
            {busy && <div className="mx-auto mt-6 h-1.5 w-48 overflow-hidden rounded-full bg-white/10"><div className="h-full w-1/3 animate-pulse rounded-full bg-[#c9f53b]" /></div>}</div>
        </div>
      ) : (
        <AnalysisViewer
          job={{ id: job.id, title: job.title, ownTeam: job.ownTeam, halftimeSec: job.halftimeSec, mapping: (job.mapping as Record<string, string> | null) ?? {}, calibration: job.calibration as never, status }}
          tags={tags.map((t) => ({ id: t.id, startSec: t.startSec, endSec: t.endSec, label: t.label, note: t.note, trackId: t.trackId, shareToken: t.shareToken }))}
          squad={squad.map((p) => ({ id: p.id, name: p.name, shirt: p.shirtNumber }))}
        />
      )}
    </>
  );
}
