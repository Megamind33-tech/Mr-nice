import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { requireSeat } from "@/lib/guard";
import { getUser } from "@/lib/auth";
import { trainingScope } from "@/lib/club-studio";
import { getSquadRatings } from "@/lib/analysis-data";

export const metadata: Metadata = { title: "Squad ratings from video" };

const fmt = (n: number | null, d = "–") => (n === null ? d : String(n));
const rate = (t: number | null) => (t === null ? "–" : (t / 10).toFixed(1));

export default async function SquadRatings() {
  await connection();
  const seat = await requireSeat("squad");
  const user = await getUser();
  const scope = user ? await trainingScope(user.id, seat.club.id) : { all: false as const, teamIds: [] as string[] };
  const rows = await getSquadRatings(seat.club.id, scope.all ? null : scope.teamIds);
  return (
    <div className="fixed inset-0 z-40 overflow-auto bg-[#04060a] text-white">
      <header className="sticky top-0 z-30 flex items-center gap-6 border-b border-white/10 bg-[#04060a]/90 px-4 py-3 backdrop-blur lg:px-6">
        <Link href="/dashboard/analysis" className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[.16em] text-white/55 hover:text-white"><ArrowLeft className="size-4" />Analysis</Link>
        <h1 className="text-sm font-black uppercase tracking-[.18em] text-[#c9f53b]">Squad ratings from video</h1>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 lg:px-6">
        <p className="max-w-2xl text-sm text-white/65">Ratings come from tracked movement and ball involvement, never from opinion. Match and training are kept apart: only match numbers reach the public profile and match card. Training stays inside the club{scope.all ? "" : ", and you see the players on your team"}.</p>
        {rows.length === 0 ? (
          <p className="mt-8 border border-white/10 bg-white/[.03] p-6 text-sm text-white/70">No player numbers yet. They appear here once a video is processed, your team is picked and figures are linked to players.</p>
        ) : (
          <div className="mt-6 overflow-x-auto border border-white/10">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-white/[.05] text-[11px] uppercase tracking-[.14em] text-white/55">
                <tr><th className="px-3 py-2">Player</th><th className="px-3 py-2">Matches</th><th className="px-3 py-2">Match rating</th><th className="px-3 py-2">Sessions</th><th className="px-3 py-2">Training rating</th><th className="px-3 py-2">Avg km/h</th><th className="px-3 py-2">Km / game</th><th className="px-3 py-2">Top km/h</th><th className="px-3 py-2">Sprints</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.playerId} className="border-t border-white/10">
                    <td className="px-3 py-2"><Link href={`/players/${r.playerId}`} className="font-bold hover:text-[#c9f53b]">{r.shirt ? `${r.shirt} · ` : ""}{r.name}</Link><div className="text-xs text-white/50">{r.position}</div>{r.needCheck > 0 && <div className="mt-0.5 text-xs font-bold text-amber-300">{r.needCheck} appearance{r.needCheck === 1 ? "" : "s"} held back: numbers look wrong, check who is linked to this player</div>}</td>
                    <td className="px-3 py-2 tabular-nums">{r.matches}</td>
                    <td className="px-3 py-2 font-black tabular-nums text-[#c9f53b]">{rate(r.matchRating)}</td>
                    <td className="px-3 py-2 tabular-nums">{r.sessions}</td>
                    <td className="px-3 py-2 font-black tabular-nums text-sky-300">{rate(r.trainingRating)}</td>
                    <td className="px-3 py-2 tabular-nums">{fmt(r.kmh)}</td><td className="px-3 py-2 tabular-nums">{fmt(r.distanceKm)}</td>
                    <td className="px-3 py-2 tabular-nums">{fmt(r.topKmh)}</td><td className="px-3 py-2 tabular-nums">{fmt(r.sprints)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-xs text-white/45">Goalkeepers are rated on shots faced, goals let in, clean sheets and use of the ball rather than running. Players seen for under five minutes are not rated, and a goalkeeper needs the ball tracked. Running averages use appearances of five minutes or more.</p>
      </main>
    </div>
  );
}
