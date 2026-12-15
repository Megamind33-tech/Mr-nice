import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { AnalysisViewer } from "@/components/analysis/viewer";
import { AutoRefresh } from "@/components/analysis/auto-refresh";
import { PageHead } from "@/components/workspace/ui";
import { getTags, jobForUser } from "@/lib/analysis-data";
import { STATUS_LABEL, hasTracking, isStatus } from "@/lib/analysis";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `My footage | ${BRAND.name}` };

export default async function FootageView({ params }: PageProps<"/player/footage/[id]">) {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/player/footage");
  const r = await jobForUser(user.id, (await params).id);
  if (!r || !r.player) notFound();
  const { job, player } = r;
  const status = isStatus(job.status) ? job.status : "queued";
  const busy = ["queued", "tracking", "project_queued", "projecting"].includes(status);
  if (!hasTracking(status)) {
    return (
      <div className="fixed inset-0 z-40 overflow-auto bg-[#04060a] text-white">
        <AutoRefresh active={busy} />
        <header className="flex items-center gap-4 border-b border-white/10 px-4 py-3"><Link href="/player/footage" className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[.16em] text-white/55"><ArrowLeft className="size-4" />Exit</Link><h1 className="truncate text-xl font-bold uppercase">{job.title}</h1></header>
        <div className="grid min-h-[60vh] place-items-center p-6 text-center"><div className="max-w-md"><p className="text-4xl font-bold uppercase">{status === "failed" ? "Could not be analysed" : status === "tracking" ? "Watching the video" : "In the queue"}</p>
          <p className="mt-3 text-white/60">{status === "failed" ? job.error ?? "Try sending it again." : `${STATUS_LABEL[status]}${["tracking", "projecting"].includes(status) ? ` ${Math.round(job.progress * 100)}%` : ""}. This page updates by itself, so you can leave and come back.`}</p></div></div>
      </div>
    );
  }
  const tags = await getTags(job.id);
  return (
    <>
      <AutoRefresh active={busy} />
      <PageHead title={job.title} crumbs={[["My footage", "/player/footage"]]} sub={busy ? STATUS_LABEL[status] : "Pick the figure that is you, then which side you were on. Numbers appear on My game data."} />
      <AnalysisViewer backHref="/player/footage"
        job={{ id: job.id, title: job.title, ownTeam: job.ownTeam, halftimeSec: job.halftimeSec, drawings: (job.drawings as never) ?? [], dismissedEvents: (job.dismissedEvents as string[] | null) ?? [], reportToken: job.reportToken, matchId: null, mapping: (job.mapping as Record<string, string> | null) ?? {}, calibration: job.calibration as never, status }}
        tags={tags.map((t) => ({ id: t.id, startSec: t.startSec, endSec: t.endSec, label: t.label, note: t.note, trackId: t.trackId, shareToken: t.shareToken, playlistToken: t.playlistToken }))}
        squad={[{ id: player.id, name: `${player.name} (you)`, shirt: player.shirtNumber }]}
      />
    </>
  );
}
