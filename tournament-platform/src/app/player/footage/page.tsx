import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AnalysisUpload } from "@/components/analysis/upload";
import { AutoRefresh } from "@/components/analysis/auto-refresh";
import { listOwnJobs } from "@/lib/analysis-data";
import { STATUS_LABEL, isStatus } from "@/lib/analysis";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { playerMonthlyVideos } from "@/lib/analysis-usage";
import { ageFrom } from "@/lib/player-onboarding-options";
import { myPlayer } from "@/lib/player-studio";

export const metadata: Metadata = { title: `My footage | ${BRAND.name}` };

/** A player's own match or training video, analysed for them alone. Nothing is public and nothing is made until they confirm which figure is them. */
export default async function MyFootage() {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/join/player");
  const jobs = await listOwnJobs(me.p.id);
  const blocked = ageFrom(me.p.dateOfBirth) < 18 && !me.p.guardianConsent;
  const busy = jobs.some((j) => ["queued", "tracking", "project_queued", "projecting"].includes(j.status));
  return (
    <div className="fixed inset-0 z-40 overflow-auto bg-[#04060a] text-white">
      <AutoRefresh active={busy} />
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-white/10 px-4 py-3 lg:px-6">
        <Link href="/player" className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[.16em] text-white/55 hover:text-white"><ArrowLeft className="size-4" />Exit</Link>
        <h1 className="min-w-0 flex-1 truncate text-2xl font-bold uppercase tracking-wide">My footage</h1>
      </header>
      <div className="mx-auto max-w-4xl p-4 lg:p-6">
        <p className="mb-5 border-l-[3px] border-white/20 px-3 text-sm text-white/70">Send a video of you playing. The system follows every figure on the pitch, then <b>you</b> pick which one is you and which side you were on. Only then are numbers made, and only you can see them. Up to {playerMonthlyVideos()} videos a month, one at a time. Built for football.</p>
        {blocked ? <p className="border border-amber-300/40 bg-amber-300/10 p-4 text-sm">Your parent or guardian has to confirm your profile before you can send video.</p> : <AnalysisUpload matches={[]} personal />}
        <h2 className="mb-3 mt-8 text-xl font-bold uppercase tracking-wide">Your videos</h2>
        {jobs.length === 0 ? <p className="border border-dashed border-white/20 p-6 text-center text-sm text-white/60">Nothing sent yet.</p> : (
          <ul className="grid gap-3">{jobs.map((j) => {
            const s = isStatus(j.status) ? j.status : "queued";
            return <li key={j.id}><Link href={`/player/footage/${j.id}`} className="flex min-w-0 flex-wrap items-center justify-between gap-2 border border-white/10 bg-white/[.03] p-4 hover:border-[#c9f53b]/60">
              <span className="min-w-0 break-words font-semibold">{j.title}{j.videoRemovedAt ? " (video deleted)" : ""}</span><span className="text-xs font-bold uppercase tracking-wide text-[#c9f53b]">{STATUS_LABEL[s]}{["tracking", "projecting"].includes(s) ? ` ${Math.round(j.progress * 100)}%` : ""}</span></Link></li>;
          })}</ul>)}
        <p className="mt-6 text-xs text-white/50">You can delete everything, videos included, on <Link href="/player/data" className="underline">My game data</Link>.</p>
      </div>
    </div>
  );
}
