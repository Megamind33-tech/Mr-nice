import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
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
  if (!hasTracking(status)) {
    const pct = Math.round(job.progress * 100);
    return (
      <div className="fixed inset-0 z-40 overflow-auto bg-[#04060a] text-white" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.025) 1px, transparent 1px), radial-gradient(1400px 600px at 15% -15%, rgba(201,245,59,.10), transparent 60%)", backgroundSize: "48px 48px, 48px 48px, auto" }}>
        <AutoRefresh active={busy} />
        <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-white/10 px-4 py-3 lg:px-6">
          <Link href="/dashboard/analysis" className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[.16em] text-white/55 hover:text-white"><ArrowLeft className="size-4" />Exit</Link>
          <span className="h-6 w-px bg-white/15" />
          <span className="inline-block -skew-x-12 bg-[#c9f53b] px-3 py-1 font-[family-name:var(--font-display)] text-sm font-extrabold uppercase tracking-[.14em] text-black">Match analysis</span>
          <h1 className="min-w-0 flex-1 truncate font-[family-name:var(--font-display)] text-[28px] font-bold uppercase leading-none tracking-wide sm:text-[34px]">{job.title}</h1>
        </header>
        <div className="grid min-h-[70vh] place-items-center p-6 text-center">
          <div className="w-full max-w-lg border border-white/[.08] bg-[#0a0e14] p-8 shadow-[inset_0_2px_0_rgba(201,245,59,.5)] [clip-path:polygon(0_0,calc(100%-22px)_0,100%_22px,100%_100%,0_100%)]">
            <p className="font-[family-name:var(--font-display)] text-5xl font-bold uppercase leading-none tracking-wide">{status === "failed" ? "Could not be analysed" : status === "tracking" ? "Watching the match" : "In the queue"}</p>
            <p className="mt-3 text-white/60">{status === "failed" ? job.error ?? "Try uploading it again." : `${sub}. This page updates by itself, so you can leave and come back.`}</p>
            {busy && <div className="mt-6 h-1.5 overflow-hidden bg-white/10" role="progressbar" aria-valuenow={pct}><div className={`h-full bg-[#c9f53b] ${pct ? "" : "w-1/3 animate-pulse"}`} style={pct ? { width: `${pct}%` } : undefined} /></div>}
          </div>
        </div>
      </div>
    );
  }
  return (
    <>
      <AutoRefresh active={busy} />
      <PageHead title={job.title} crumbs={[["Match analysis", "/dashboard/analysis"]]} sub={sub} />
        <AnalysisViewer
          job={{ id: job.id, title: job.title, ownTeam: job.ownTeam, halftimeSec: job.halftimeSec, drawings: (job.drawings as never) ?? [], dismissedEvents: (job.dismissedEvents as string[] | null) ?? [], reportToken: job.reportToken, matchId: job.matchId, published: !!job.publishedAt, mapping: (job.mapping as Record<string, string> | null) ?? {}, calibration: job.calibration as never, status }}
          tags={tags.map((t) => ({ id: t.id, startSec: t.startSec, endSec: t.endSec, label: t.label, note: t.note, trackId: t.trackId, shareToken: t.shareToken, playlistToken: t.playlistToken }))}
          squad={squad.map((p) => ({ id: p.id, name: p.name, shirt: p.shirtNumber }))}
        />
    </>
  );
}
