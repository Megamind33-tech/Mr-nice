import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireSeat } from "@/lib/guard";
import { Empty, PageHead } from "@/components/workspace/ui";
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
  return (
    <>
      <AutoRefresh active={busy} />
      <PageHead title={job.title} crumbs={[["Match analysis", "/dashboard/analysis"]]} sub={busy ? `${STATUS_LABEL[status]}${["tracking", "projecting"].includes(status) ? ` ${Math.round(job.progress * 100)}%` : ""}${job.message ? `. ${job.message}` : ""}` : status === "failed" ? `Failed. ${job.error ?? ""}` : job.error ? `Last measuring attempt failed: ${job.error}` : STATUS_LABEL[status]} />
      {!hasTracking(status) ? (
        <Empty title={status === "failed" ? "This video could not be analysed" : "Your video is in the queue"} body={status === "failed" ? job.error ?? "Try uploading it again." : "The analysis worker picks videos up in order. This page updates by itself."} />
      ) : (
        <AnalysisViewer
          job={{ id: job.id, title: job.title, ownTeam: job.ownTeam, mapping: (job.mapping as Record<string, string> | null) ?? {}, calibration: job.calibration as never, status }}
          tags={tags.map((t) => ({ id: t.id, startSec: t.startSec, endSec: t.endSec, label: t.label, note: t.note, trackId: t.trackId }))}
          squad={squad.map((p) => ({ id: p.id, name: p.name, shirt: p.shirtNumber }))}
        />
      )}
    </>
  );
}
