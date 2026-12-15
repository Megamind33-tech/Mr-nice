import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { requireSeat } from "@/lib/guard";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { AnalysisUpload } from "@/components/analysis/upload";
import { AutoRefresh } from "@/components/analysis/auto-refresh";
import { listJobs } from "@/lib/analysis-data";
import { STATUS_LABEL, isStatus } from "@/lib/analysis";
import { getClubMatches } from "@/lib/data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Match analysis | ${BRAND.name}` };
const TONE: Record<string, string> = { ready: "bg-emerald-100 text-emerald-900", failed: "bg-red-100 text-red-800", tracked: "bg-sky-100 text-sky-900" };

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
      <Panel title="Send a video for analysis" className="mb-6"><AnalysisUpload matches={mine} /></Panel>
      {!jobs.length ? <Empty title="No videos yet" body="Upload a full match or a half. Wide footage from a high fixed camera works best." /> : (
        <div className="overflow-x-auto rounded-lg border border-black/10 bg-white">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b border-black/10 bg-[#fafbf7] text-left text-xs text-black/55"><tr><th className="px-4 py-2.5 font-medium">Video</th><th className="px-3 py-2.5 font-medium">Match</th><th className="px-3 py-2.5 font-medium">Status</th><th className="px-3 py-2.5 font-medium">Added</th></tr></thead>
            <tbody className="divide-y divide-black/5">{jobs.map((j) => {
              const s = isStatus(j.status) ? j.status : "queued";
              const working = ["tracking", "projecting"].includes(s);
              return (
                <tr key={j.id}>
                  <td className="px-4 py-3"><Link href={`/dashboard/analysis/${j.id}`} className="font-semibold hover:underline">{j.title}</Link></td>
                  <td className="px-3 py-3 text-black/60">{j.matchId ? matchName.get(j.matchId) ?? "Match" : "-"}</td>
                  <td className="px-3 py-3"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${TONE[s] ?? "bg-amber-100 text-amber-900"}`}>{STATUS_LABEL[s]}{working ? ` ${Math.round(j.progress * 100)}%` : ""}</span>{s === "failed" && j.error && <p className="mt-1 text-xs text-black/55">{j.error}</p>}</td>
                  <td className="px-3 py-3 text-black/55">{j.createdAt.toLocaleDateString("en-GB")}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
