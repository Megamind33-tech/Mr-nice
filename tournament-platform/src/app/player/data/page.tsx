import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { PlayerDataProfile } from "@/components/analysis/player-data-profile";
import { setAnalysisPublic, eraseMyVideoData } from "@/app/actions/player-data";
import { getUser } from "@/lib/auth";
import { myPlayer } from "@/lib/player-studio";
import { getPlayerAnalysis, getPlayerChallenges, isAnalysisPublic, getPlayerMoments } from "@/lib/analysis-data";
import { challengeRating } from "@/app/actions/analysis-challenge";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `My game data | ${BRAND.name}` };

/**
 * The player's own measured numbers: every match and every training session on video, with the evidence behind each
 * rating. It lives in the studio rather than on the public profile, so it works for a hidden player or an under-18
 * who is not yet public, and it is the only place a player sees their training.
 */
export default async function PlayerData() {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/me");
  const [measured, moments, asked] = await Promise.all([getPlayerAnalysis(me.p.id, { all: true }), getPlayerMoments(me.p.id), getPlayerChallenges(me.p.id)]);
  const isPublic = await isAnalysisPublic(me.p.id);
  const usable = measured?.lines.some((l) => l.metrics.seconds >= 300) ?? false;
  return (
    <>
      <PageHead title="My game data" sub="Your speed, distance, work rate and rating from match and training video, with the evidence behind each number. Match numbers also appear on your public profile. Training numbers are only ever visible to you and your club." />
      {measured && usable ? (
        <PlayerDataProfile lines={measured.lines} squadMPerMin={measured.squadMPerMin} firstName={me.p.name.split(" ")[0]} clubView own />
      ) : (
        <Empty title="No numbers yet" body="Your numbers appear after a video you played in is analysed and you are linked to your figure in it. Your club can send one, or you can send your own on My footage. You need at least five minutes on the pitch in a video for a rating. Ask your coach if a video you played in has not shown up." />
      )}
      {measured && measured.lines.length > 0 && (
        <div className="mt-8"><Panel title="Think a number is wrong?" pad={false}>
          <p className="px-4 pt-3 text-sm text-black/65">Tell your coach which match and what looks wrong. They are told straight away and will answer here. A rating is evidence from tracking, not a verdict, and a wrong link or a missed ball is easy to fix.</p>
          <ul className="divide-y divide-black/5">{[...measured.lines].reverse().slice(0, 10).map((l) => { const q = asked.get(l.statId); return (
            <li key={l.statId} className="px-4 py-3 text-sm">
              <p className="font-semibold">{l.playedOn} {l.training ? `· ${l.opponent} (training)` : `v ${l.opponent}`} <span className="font-normal text-black/55">{l.needsReview ? "held back for a check" : l.rating !== null ? `rated ${(l.rating / 10).toFixed(1)}` : "not rated"}</span></p>
              {q?.status === "open" && <p className="mt-1 text-black/70">You asked: &ldquo;{q.note}&rdquo;. Waiting for your coach.</p>}
              {q?.status === "answered" && <p className="mt-1 text-black/70">You asked: &ldquo;{q.note}&rdquo;<br /><b>Your coach answered:</b> {q.reply}</p>}
              {q?.status !== "open" && (
                <form action={challengeRating.bind(null, l.statId)} className="mt-2 flex flex-wrap gap-2">
                  <input name="note" required minLength={3} maxLength={300} aria-label={`What looks wrong about ${l.playedOn}`} placeholder="What looks wrong?" className="h-9 min-w-[14rem] flex-1 border border-black/20 bg-white px-3 text-sm" />
                  <button className="h-9 bg-black px-4 text-[12px] font-bold uppercase tracking-wider text-white hover:bg-black/80">Ask my coach</button>
                </form>)}
            </li>); })}</ul>
        </Panel></div>
      )}
      {moments.length > 0 && (
        <div className="mt-8"><Panel title={`Moments from your games (${moments.length})`} pad={false}>
          <ul className="divide-y divide-black/5">{moments.map((m) => (
            <li key={m.id}><Link href={`/player/moments/${m.id}`} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-black/[0.02]">
              <span className="w-20 shrink-0 text-xs text-black/50">{m.playedOn}</span>
              <span className="min-w-0 flex-1 truncate"><b>{m.label}</b> <span className="text-black/60">{m.training ? m.jobTitle : `v ${m.opponent ?? m.jobTitle}`}</span></span>
              {m.source === "coach" && <span className="text-xs text-black/50">coach</span>}{m.training && <span className="text-xs text-black/50">training</span>}
              <span className="font-semibold">Watch</span></Link></li>))}</ul>
        </Panel></div>
      )}
      <div className="mt-8"><Panel title="Words used on this page">
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div><dt className="font-semibold">Rating</dt><dd className="text-black/65">A number out of 10 worked out from what the camera measured. It is evidence, not a verdict, and it can be wrong when the ball or a player was hard to see.</dd></div>
          <div><dt className="font-semibold">Sprint</dt><dd className="text-black/65">A short run at high speed, counted when you pass the sprint speed for long enough.</dd></div>
          <div><dt className="font-semibold">Key pass</dt><dd className="text-black/65">A pass that sets up a shot. An assist is a key pass before a goal.</dd></div>
          <div><dt className="font-semibold">Held back for a check</dt><dd className="text-black/65">The numbers looked too extreme to be right, so nobody sees them until your club checks the video.</dd></div>
        </dl>
      </Panel></div>
      <div className="mt-8"><Panel title="Your data, your choice">
        <form action={setAnalysisPublic} className="flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" name="public" defaultChecked={isPublic} className="size-4" /> Show my match numbers on my public profile and the match card</label>
          <button className="h-9 border border-black/20 px-4 text-[12px] font-bold uppercase tracking-wider hover:bg-black/5">Save</button>
        </form>
        <p className="mt-2 text-xs text-black/55">Your club and you always see your numbers. If you are under 18 they are never public without a parent or guardian&apos;s consent, whatever this says.</p>
        <p className="mt-4 text-sm"><a href="/api/player/data-export" className="font-semibold underline underline-offset-2">Download everything measured about me (JSON)</a></p>
        <details className="mt-4 text-sm"><summary className="cursor-pointer font-semibold text-red-800">Erase my video numbers</summary>
          <form action={eraseMyVideoData} className="mt-2 flex flex-wrap items-center gap-2">
            <p className="w-full text-black/65">This deletes every rating, number, moment and question about you from video, and unlinks you from your club&apos;s videos so they do not come back. The club keeps its videos. It cannot be undone.</p>
            <input name="confirm" aria-label="Type erase to confirm" placeholder="Type erase to confirm" className="h-9 border border-black/20 px-3 text-sm" />
            <button className="h-9 bg-red-800 px-4 text-[12px] font-bold uppercase tracking-wider text-white hover:bg-red-900">Erase</button>
          </form>
        </details>
      </Panel></div>
    </>
  );
}
