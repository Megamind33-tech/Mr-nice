import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Activity, ArrowLeft, Gauge, LayoutGrid, Zap } from "lucide-react";
import { requireSeat } from "@/lib/guard";
import { AnalysisUpload } from "@/components/analysis/upload";
import { AutoRefresh } from "@/components/analysis/auto-refresh";
import { listJobs } from "@/lib/analysis-data";
import { readinessText, type Readiness } from "@/lib/analysis-readiness";
import { retentionDays, usageThisMonth } from "@/lib/analysis-usage";
import { STATUS_LABEL, isStatus } from "@/lib/analysis";
import { getClubMatches } from "@/lib/data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Match analysis | ${BRAND.name}` };
const num = "font-[family-name:var(--font-display)]";
const CARD = "border border-white/[.08] bg-[#0a0e14] shadow-[inset_0_2px_0_rgba(201,245,59,.5)] [clip-path:polygon(0_0,calc(100%-18px)_0,100%_18px,100%_100%,0_100%)]";
const STATE: Record<string, string> = { ready: "bg-emerald-400/15 text-emerald-300", failed: "bg-rose-400/15 text-rose-300", tracked: "bg-sky-400/15 text-sky-300" };
const FEATURES = [[Activity, "Every player tracked"], [Gauge, "Speed and distance"], [LayoutGrid, "Space control"], [Zap, "Pressing and recoveries"]] as const;

export default async function Analysis() {
  await connection();
  const ctx = await requireSeat("squad");
  const [jobs, matches] = await Promise.all([listJobs(ctx.club.id), getClubMatches(ctx.club.id)]);
  const usage = await usageThisMonth(ctx.club.id), keepDays = retentionDays();
  const mine = matches.filter((m) => m.clubId === ctx.club.id).map((m) => ({ id: m.id, label: `${m.playedOn} v ${m.opponentName}` }));
  const busy = jobs.some((j) => ["queued", "tracking", "project_queued", "projecting"].includes(j.status));
  const matchName = new Map(mine.map((m) => [m.id, m.label]));
  return (
    <div className="fixed inset-0 z-40 overflow-auto bg-[#04060a] text-white" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.025) 1px, transparent 1px), radial-gradient(1400px 600px at 15% -15%, rgba(201,245,59,.10), transparent 60%)", backgroundSize: "48px 48px, 48px 48px, auto" }}>
      <AutoRefresh active={busy} />
      <header className="sticky top-0 z-30 flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-white/10 bg-[#04060a]/90 px-4 py-3 backdrop-blur lg:px-6">
        <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[.16em] text-white/55 hover:text-white"><ArrowLeft className="size-4" />Exit</Link>
        <span className="h-6 w-px bg-white/15" />
        <span className="inline-block -skew-x-12 bg-[#c9f53b] px-3 py-1 font-[family-name:var(--font-display)] text-sm font-extrabold uppercase tracking-[.14em] text-black">Match analysis</span>
        <h1 className={`${num} min-w-0 flex-1 truncate text-[28px] font-bold uppercase leading-none tracking-wide sm:text-[34px]`}>{ctx.club.name}</h1>
        <Link href="/dashboard/analysis/ratings" className="border border-[#c9f53b]/60 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[.16em] text-[#c9f53b] hover:bg-[#c9f53b] hover:text-black">Squad ratings</Link>
        <span className="text-[11px] font-bold uppercase tracking-[.16em] text-white/40">{jobs.length} video{jobs.length === 1 ? "" : "s"}</span>
      </header>
      <div className="mx-auto w-full max-w-[1760px] p-3 sm:p-4 lg:p-6">
      <ol className="mb-5 grid gap-3 sm:grid-cols-3">{[["01", "Upload the match video", "Any phone or camera recording works."], ["02", "We watch it for you", "Every player and the ball are followed. You can leave this page."], ["03", "Ask it questions", "Pick what you want to see: attacking, defending, who is working hardest."]].map(([n, t, d]) => (
        <li key={n} className={`${CARD} flex items-start gap-4 p-4`}><span className={`${num} text-[44px] font-bold leading-none text-[#c9f53b]`}>{n}</span><span className="pt-1"><span className="block text-[16px] font-bold">{t}</span><span className="text-[13px] text-white/55">{d}</span></span></li>
      ))}</ol>
      <p className="mb-5 border-l-[3px] border-white/20 px-3 text-xs text-white/60">Built for football. For another sport the system still follows movement (distance, speed, sprints), but passes, shots and the data rating are football measures and should not be trusted there.</p>
      <p className="mb-5 border-l-[3px] border-white/20 px-3 text-xs text-white/60">This month: {usage.videoMinutes} video minutes analysed{usage.capMinutes ? ` of ${usage.capMinutes} (${usage.left} left)` : ""}{usage.realtimeFactor != null ? `, processed in ${usage.realtimeFactor}x the video length` : ""}. Match videos are kept {keepDays} days, then deleted; the numbers stay for good. Player detection model trained on the football-players-detection dataset from Roboflow Universe (CC BY 4.0).</p>
      <section className={`${CARD} p-5 sm:p-6`}>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div><p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[.16em] text-[#c9f53b]"><span className="h-2.5 w-[3px] bg-[#c9f53b]" />New analysis</p><h2 className={`${num} mt-1 text-[38px] font-bold uppercase leading-none tracking-wide`}>Send a video to the analyst</h2></div>
          <ul className="flex flex-wrap gap-2">{FEATURES.map(([Icon, label]) => <li key={label} className="inline-flex items-center gap-1.5 border border-white/10 bg-white/[.04] px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white/70"><Icon className="size-3.5 text-[#c9f53b]" />{label}</li>)}</ul>
        </div>
        <AnalysisUpload matches={mine} />
      </section>

      <h2 className={`${num} mb-3 mt-8 flex items-center gap-2 text-2xl font-bold uppercase tracking-wide`}><span className="h-5 w-[3px] bg-[#c9f53b]" />Your videos{jobs.length > 0 && <span className="text-base text-white/40">{jobs.length}</span>}</h2>
      {!jobs.length ? (
        <p className="border border-dashed border-white/20 bg-white/[.03] px-6 py-10 text-center text-sm text-white/60">No videos yet. Upload a full match or a half to get started.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{jobs.map((j) => {
          const s = isStatus(j.status) ? j.status : "queued";
          const working = ["tracking", "projecting"].includes(s);
          return (
            <li key={j.id}>
              <Link href={`/dashboard/analysis/${j.id}`} className={`${CARD} group block overflow-hidden text-white transition hover:-translate-y-0.5 hover:border-[#c9f53b]/60`}>
                <div className="relative aspect-video overflow-hidden bg-black">
                  <video src={`/api/analysis/${j.id}/video#t=2`} preload="metadata" muted playsInline className="size-full object-cover opacity-90 transition group-hover:scale-[1.03] group-hover:opacity-100" />
                  <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/20" />
                  <span className={`absolute left-3 top-3 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider backdrop-blur ${STATE[s] ?? "bg-amber-400/20 text-amber-200"}`}>{s === "ready" ? "Ready" : s === "failed" ? "Failed" : s === "tracked" ? "Tracked" : working ? `${Math.round(j.progress * 100)}%` : "Queued"}</span>
                  {working && <span className="absolute inset-x-0 bottom-0 h-1 bg-white/15"><span className="block h-full bg-[#c9f53b]" style={{ width: `${Math.round(j.progress * 100)}%` }} /></span>}
                </div>
                <div className="p-4">
                  <p className={`${num} truncate text-2xl font-bold uppercase leading-tight tracking-wide`}>{j.title}</p>
                  <p className="mt-1 truncate text-sm text-white/55">{j.matchId ? matchName.get(j.matchId) ?? "Match" : "Not linked to a match"} · {j.createdAt.toLocaleDateString("en-GB")}</p>
                  <p className="mt-2 text-xs text-white/45">{s === "failed" && j.error ? j.error : STATUS_LABEL[s]}</p>
                  {s === "ready" && j.readiness != null && (() => { const r = readinessText(j.readiness as Readiness); return r.level === "ok" ? null : <p className="mt-2 border-l-[3px] border-amber-300 bg-amber-300/10 px-2 py-1 text-xs font-semibold text-amber-200" title={r.lines.join(" ")}>{r.short}: players are missing out</p>; })()}
                  {j.videoRemovedAt ? <p className="mt-2 text-xs text-white/50">Video deleted after {keepDays} days. Numbers and ratings are kept.</p> : null}
                  {s === "ready" && (() => { const y = j.sync as { ok: boolean; error?: string; note?: string } | null; if (!y) return null; if (!y.ok) return <p className="mt-2 border-l-[3px] border-red-400 bg-red-400/10 px-2 py-1 text-xs font-semibold text-red-300">The numbers did not reach the players. Open the video and save again to retry.</p>; return y.note ? <p className="mt-2 border-l-[3px] border-white/20 px-2 py-1 text-xs text-white/60">{y.note}</p> : null; })()}
                </div>
              </Link>
            </li>
          );
        })}</ul>
      )}
      </div>
    </div>
  );
}
