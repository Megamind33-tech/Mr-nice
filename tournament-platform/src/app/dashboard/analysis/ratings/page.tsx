import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { requireSeat } from "@/lib/guard";
import { getUser } from "@/lib/auth";
import { trainingScope } from "@/lib/club-studio";
import { getCalibrationData, getOpenChallenges, getSquadRatings } from "@/lib/analysis-data";
import { calibration, MIN_PAIRS } from "@/lib/rating-calibration";
import { answerChallenge, rateAsCoach } from "@/app/actions/analysis-challenge";

export const metadata: Metadata = { title: "Squad ratings from video" };

const fmt = (n: number | null, d = "–") => (n === null ? d : String(n));
const rate = (t: number | null) => (t === null ? "–" : (t / 10).toFixed(1));

export default async function SquadRatings() {
  await connection();
  const seat = await requireSeat("squad");
  const user = await getUser();
  const scope = user ? await trainingScope(user.id, seat.club.id) : { all: false as const, teamIds: [] as string[] };
  const [rows, asked, calib] = await Promise.all([getSquadRatings(seat.club.id, scope.all ? null : scope.teamIds), getOpenChallenges(seat.club.id), user ? getCalibrationData(seat.club.id, user.id) : { pairs: [], todo: [] }]);
  const cal = calibration(calib.pairs);
  return (
    <div className="fixed inset-0 z-40 overflow-auto bg-[#04060a] text-white">
      <header className="sticky top-0 z-30 flex items-center gap-6 border-b border-white/10 bg-[#04060a]/90 px-4 py-3 backdrop-blur lg:px-6">
        <Link href="/dashboard/analysis" className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[.16em] text-white/55 hover:text-white"><ArrowLeft className="size-4" />Analysis</Link>
        <h1 className="text-sm font-black uppercase tracking-[.18em] text-[#c9f53b]">Squad ratings from video</h1>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-6 lg:px-6">
        <p className="max-w-2xl text-sm text-white/65">Ratings come from tracked movement and ball involvement, never from opinion. Match and training are kept apart: only match numbers reach the public profile and match card. Training stays inside the club{scope.all ? "" : ", and you see the players on your team"}.</p>
        <section className="mt-8 border border-white/10 bg-white/[.03] p-4" aria-labelledby="cal-h">
          <h2 id="cal-h" className="text-sm font-black uppercase tracking-[.16em] text-[#c9f53b]">Check the ratings against your own eye</h2>
          <p className="mt-2 max-w-2xl text-sm text-white/65">Give your own rating (1 to 10) for players from recent matches. Players and the public never see yours. Once about {MIN_PAIRS} are in, this shows how closely the system agrees with coaches, and whether its weights need changing.</p>
          <p className={`mt-3 border-l-[3px] px-3 py-2 text-sm font-semibold ${cal.verdict.level === "good" ? "border-[#c9f53b] text-[#c9f53b]" : cal.verdict.level === "need-more" ? "border-white/30 text-white/80" : "border-amber-300 text-amber-200"}`}>{cal.verdict.text}</p>
          {cal.n > 0 && <p className="mt-2 text-xs text-white/55">{cal.n} coach ratings · average gap {cal.meanDiff} (system minus coach) · average distance {cal.meanAbsDiff} · {cal.within1}% within one point{cal.byGroup.length > 0 && ` · ${cal.byGroup.map((g) => `${g.group} ${g.meanDiff > 0 ? "+" : ""}${g.meanDiff} (${g.n})`).join(", ")}`}</p>}
          {calib.todo.length > 0 && <ul className="mt-3 divide-y divide-white/10">{calib.todo.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2 text-sm">
              <span className="min-w-0 flex-1"><b>{t.name}</b> <span className="text-white/55">{t.position} · v {t.opponent} · {t.playedOn}</span></span>
              <span className="text-white/55">{t.mine != null ? `System ${(t.system / 10).toFixed(1)}` : "System rating hidden until you rate"}</span>
              <form action={rateAsCoach.bind(null, t.id)} className="flex items-center gap-2">
                <input name="rating" type="number" step="0.1" min="1" max="10" required defaultValue={t.mine != null ? (t.mine / 10).toFixed(1) : undefined} aria-label={`Your rating of ${t.name} against ${t.opponent}`} className="h-9 w-20 border border-white/20 bg-[#10141b] px-2 text-sm text-white [color-scheme:dark]" />
                <button className="h-9 border border-[#c9f53b]/60 px-3 text-[12px] font-bold uppercase tracking-wider text-[#c9f53b] hover:bg-[#c9f53b] hover:text-black">{t.mine != null ? "Update" : "Save"}</button>
              </form>
            </li>))}</ul>}
        </section>
        {asked.length > 0 && (
          <section className="mt-6 border border-amber-300/50 bg-amber-300/[.06] p-4">
            <h2 className="text-sm font-black uppercase tracking-[.16em] text-amber-200">Players questioning their numbers ({asked.length})</h2>
            <ul className="mt-3 grid gap-4">{asked.map((q) => (
              <li key={q.id} className="text-sm">
                <p><b>{q.player}</b> · <Link href={`/dashboard/analysis/${q.jobId}`} className="text-[#c9f53b] hover:underline">{q.jobTitle}</Link></p>
                <p className="mt-1 text-white/80">&ldquo;{q.note}&rdquo;</p>
                <form action={answerChallenge.bind(null, q.id)} className="mt-2 flex flex-wrap gap-2">
                  <input name="reply" required minLength={2} maxLength={300} aria-label={`Your answer to ${q.player}`} placeholder="What you checked or changed" className="h-9 min-w-[16rem] flex-1 border border-white/15 !bg-[#10141b] px-3 text-sm !text-white [color-scheme:dark]" />
                  <button className="h-9 bg-[#c9f53b] px-4 text-[12px] font-bold uppercase tracking-wider text-black hover:bg-[#d8ff55]">Answer</button>
                </form>
              </li>))}</ul>
            <p className="mt-3 text-xs text-white/55">If the figure was linked to the wrong player, fix it in the video first; the numbers update by themselves. Then say what you did.</p>
          </section>
        )}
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
                    <td className="px-3 py-2 font-black tabular-nums text-[#c9f53b]">{rate(r.matchRating)}{r.matchRating === null && r.noRatingWhy && <div className="max-w-[14rem] text-[11px] font-normal leading-snug text-white/55">{r.noRatingWhy}</div>}</td>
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
      </div>
    </div>
  );
}
