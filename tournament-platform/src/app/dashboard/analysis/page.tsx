import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Activity, Gauge, LayoutGrid, Zap } from "lucide-react";
import { requireSeat } from "@/lib/guard";
import { PageHead } from "@/components/workspace/ui";
import { AnalysisUpload } from "@/components/analysis/upload";
import { AutoRefresh } from "@/components/analysis/auto-refresh";
import { listJobs } from "@/lib/analysis-data";
import { STATUS_LABEL, isStatus } from "@/lib/analysis";
import { getClubMatches } from "@/lib/data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Match analysis | ${BRAND.name}` };
const num = "font-[family-name:var(--font-display)]";
const STATE: Record<string, string> = { ready: "bg-emerald-400/15 text-emerald-300", failed: "bg-rose-400/15 text-rose-300", tracked: "bg-sky-400/15 text-sky-300" };
const FEATURES = [[Activity, "Every player tracked"], [Gauge, "Speed and distance"], [LayoutGrid, "Space control"], [Zap, "Pressing and recoveries"]] as const;

export default async function Analysis() {
  await connection();
  const ctx = await requireSeat("squad");
  const [jobs, matches] = await Promise.all([listJobs(ctx.club.id), getClubMatches(ctx.club.id)]);
  const mine = matches.filter((m) => m.clubId === ctx.club.id).map((m) => ({ id: m.id, label: `${m.playedOn} v ${m.opponentName}` }));
  const busy = jobs.some((j) => ["queued", "tracking", "project_queued", "projecting"].includes(j.status));
  const matchName = new Map(mine.map((m) => [m.id, m.label]));
  return (
    <>
      <AutoRefresh active={busy} />
      <PageHead title="Match analysis" sub="Upload a match video. The system tracks every player and the ball, then you explore attack, defence, speed, space and pressing on the video itself." />
      <ol className="mb-5 grid gap-3 sm:grid-cols-3">{[["1", "Upload the match video", "Any phone or camera recording works."], ["2", "We watch it for you", "Every player and the ball are followed. You can leave this page."], ["3", "Ask it questions", "Pick what you want to see: attacking, defending, who is working hardest."]].map(([n, t, d]) => (
        <li key={n} className="flex gap-3 rounded-2xl border border-black/10 bg-white p-4"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-black text-sm font-bold text-[#c9f53b]">{n}</span><span><span className="block text-[15px] font-bold">{t}</span><span className="text-[13px] text-black/60">{d}</span></span></li>
      ))}</ol>
      <section className="overflow-hidden rounded-[22px] bg-[#07090d] p-5 text-white ring-1 ring-white/10 sm:p-6" style={{ backgroundImage: "radial-gradient(900px 400px at 0% -20%, rgba(201,245,59,.10), transparent 60%), radial-gradient(700px 400px at 100% 0%, rgba(56,189,248,.09), transparent 55%)" }}>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-[11px] font-semibold uppercase tracking-[.16em] text-[#c9f53b]">New analysis</p><h2 className={`${num} text-[34px] font-bold uppercase leading-none tracking-wide`}>Send a video to the analyst</h2></div>
          <ul className="flex flex-wrap gap-2">{FEATURES.map(([Icon, label]) => <li key={label} className="inline-flex items-center gap-1.5 rounded-full bg-white/[.07] px-3 py-1.5 text-xs font-semibold text-white/75 ring-1 ring-white/10"><Icon className="size-3.5 text-[#c9f53b]" />{label}</li>)}</ul>
        </div>
        <AnalysisUpload matches={mine} />
      </section>

      <h2 className={`${num} mb-3 mt-8 text-2xl font-bold uppercase tracking-wide`}>Your videos{jobs.length > 0 && <span className="ml-2 text-base text-black/40">{jobs.length}</span>}</h2>
      {!jobs.length ? (
        <p className="rounded-2xl border border-dashed border-black/20 bg-white/60 px-6 py-10 text-center text-sm text-black/60">No videos yet. Upload a full match or a half to get started.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{jobs.map((j) => {
          const s = isStatus(j.status) ? j.status : "queued";
          const working = ["tracking", "projecting"].includes(s);
          return (
            <li key={j.id}>
              <Link href={`/dashboard/analysis/${j.id}`} className="group block overflow-hidden rounded-2xl bg-[#0b0e13] text-white shadow-lg ring-1 ring-black/10 transition hover:-translate-y-0.5 hover:shadow-2xl hover:ring-[#c9f53b]/60">
                <div className="relative aspect-video overflow-hidden bg-black">
                  <video src={`/api/analysis/${j.id}/video#t=2`} preload="metadata" muted playsInline className="size-full object-cover opacity-90 transition group-hover:scale-[1.03] group-hover:opacity-100" />
                  <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/20" />
                  <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider backdrop-blur ${STATE[s] ?? "bg-amber-400/20 text-amber-200"}`}>{s === "ready" ? "Ready" : s === "failed" ? "Failed" : s === "tracked" ? "Tracked" : working ? `${Math.round(j.progress * 100)}%` : "Queued"}</span>
                  {working && <span className="absolute inset-x-0 bottom-0 h-1 bg-white/15"><span className="block h-full bg-[#c9f53b]" style={{ width: `${Math.round(j.progress * 100)}%` }} /></span>}
                </div>
                <div className="p-4">
                  <p className={`${num} truncate text-2xl font-bold uppercase leading-tight tracking-wide`}>{j.title}</p>
                  <p className="mt-1 truncate text-sm text-white/55">{j.matchId ? matchName.get(j.matchId) ?? "Match" : "Not linked to a match"} · {j.createdAt.toLocaleDateString("en-GB")}</p>
                  <p className="mt-2 text-xs text-white/45">{s === "failed" && j.error ? j.error : STATUS_LABEL[s]}</p>
                </div>
              </Link>
            </li>
          );
        })}</ul>
      )}
    </>
  );
}
