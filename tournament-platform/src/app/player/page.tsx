import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Check, Circle, Eye, Goal, Heart, Timer } from "lucide-react";
import { Avatar, Bars, Empty, Panel } from "@/components/workspace/ui";
import { SceneHero } from "@/components/gsn/scene-hero";
import { FigureTiles } from "@/components/gsn/figure-tiles";
import { HeroLink } from "@/components/gsn/identity-hero";
import { scene } from "@/lib/scenes";
import { getUser } from "@/lib/auth";
import { getPlayerGameSummary } from "@/lib/analysis-data";
import { followerWeeks, myClips, myMatches, myPlayer, playerStats } from "@/lib/player-studio";
import { parsePlayerSocial, watchThrough } from "@/lib/player-rules";
import { compact } from "@/lib/sponsor";
import { profileCompletion } from "@/lib/player-onboarding";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Player studio | ${BRAND.name}` };
const wk = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function PlayerOverview() {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/join/player");
  const { p } = me;
  const [s, weeks, clips, matches, game] = await Promise.all([playerStats(p.id), followerWeeks(p.id), myClips(p.id), myMatches(p.id, 5), getPlayerGameSummary(p.id)]);
  const wt = watchThrough(s.views, s.completions);
  const social = parsePlayerSocial(p.social);
  const steps: [boolean, string][] = [
    [Boolean(p.photoKey), "Add a profile photo"], [Boolean(p.headline), "Write a one-line headline"], [Boolean(p.bio), "Tell fans about yourself"],
    [Object.keys(social).length > 0, "Link your social accounts"], [Boolean(p.pinnedClipId), "Pin your best clip"],
  ];
  const done = steps.filter(([d]) => d).length;
  const completion = profileCompletion({ name: p.name, photoKey: p.photoKey, position: p.position, dateOfBirth: p.dateOfBirth, gender: p.gender, nationality: p.nationality, locationCity: p.locationCity, heightCm: p.heightCm, preferredFoot: p.preferredFoot, playingLevel: p.playingLevel, playingStatus: p.playingStatus, previousTeams: p.previousTeams, achievements: p.achievements, aspirations: p.aspirations, bio: p.bio, availabilityShown: p.availability !== "unavailable", hasVideo: clips.length > 0 });
  const needsGuardian = Boolean(p.selfRegistered && p.guardianEmail && !p.guardianConfirmedAt);
  const top = [...clips].filter((c) => !c.hidden).sort((a, b) => b.views - a.views).slice(0, 5);
  return (
    <>
      <SceneHero src={scene("goal")} aside={<><HeroLink href={`/players/${p.id}`}>View my channel</HeroLink><HeroLink href="/player/channel" solid>Edit channel</HeroLink></>}>
        <div className="flex items-end gap-4">
          <span className="shrink-0 rounded-full bg-white/90 p-1 [&>*]:size-20"><Avatar name={p.name} src={p.photoKey ? `/media/${p.photoKey}` : null} round /></span>
          <div className="min-w-0">
            {p.shirtNumber != null && <p className="font-[family-name:var(--font-display)] text-2xl font-bold leading-none text-[#c9f53b]">#{p.shirtNumber}</p>}
            <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold leading-none sm:text-6xl">{p.name}</h1>
            <p className="mt-2 text-sm text-white/75">{p.position}, {me.club}</p>
          </div>
        </div>
      </SceneHero>
      <Link href="/player/find-team" className="mt-4 flex min-h-14 items-center justify-between gap-3 bg-[#c9f53b] px-5 py-3 text-base font-extrabold uppercase tracking-wide text-black hover:bg-[#b8e62a]"><span>Find your next team</span><span aria-hidden>&rarr;</span></Link>
      {needsGuardian && <p role="status" className="mt-4 border-l-4 border-black bg-[#c9f53b]/30 px-4 py-3 text-sm"><b>Waiting for your guardian.</b> We emailed {p.guardianName} to confirm your profile. Until they do, your profile is private and nobody can contact you.</p>}
      <div className="mt-4 border border-black/10 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm font-semibold">Profile {completion.percent}% complete{p.publicCode ? <span className="ml-2 font-normal text-black/55">Your player ID: {p.publicCode}</span> : null}</p>
          <Link href="/player/profile" className="text-sm font-semibold underline underline-offset-2">Edit my football profile</Link></div>
        <div className="mt-2 h-2 bg-black/10" role="progressbar" aria-valuenow={completion.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Profile completion"><div className="h-full bg-black" style={{ width: `${completion.percent}%` }} /></div>
        {completion.missing.length > 0 && <p className="mt-2 text-sm text-black/65">Still to add: {completion.missing.slice(0, 4).map((m) => m.label.toLowerCase()).join(", ")}.</p>}
      </div>
      <FigureTiles items={[
        { label: "Followers", value: compact(s.followers), icon: Heart, note: `+${s.new7} this week, +${s.new30} in 30 days` },
        { label: "Clip views", value: compact(s.views), icon: Eye, note: `${s.clips} clip${s.clips === 1 ? "" : "s"}, ${compact(s.likes)} likes` },
        { label: "Watched to the end", value: wt === null ? "-" : `${wt}%`, icon: Timer, note: `${s.watchHours.toFixed(1)} hours watched` },
        { label: "Goals", value: s.goals, icon: Goal, note: `${s.assists} assists in ${s.matches} official match${s.matches === 1 ? "" : "es"}` },
      ]} />
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 grid-cols-1 content-start gap-6">
          <Panel title="New followers per week">
            <Bars label="New followers per week" data={weeks.map((w) => ({ label: wk(w.week), value: w.n, title: `Week of ${wk(w.week)}` }))} />
          </Panel>
          <Panel title="Your best clips" pad={false} action={<Link href="/player/clips" className="text-sm text-black/60 hover:text-black hover:underline">All clips</Link>}>
            {top.length ? <ol className="divide-y divide-black/5">{top.map((c, i) => (
              <li key={c.id} className="flex items-center gap-3 px-4 py-2.5 text-sm"><span className="w-4 text-xs tabular-nums text-black/40">{i + 1}</span>
                <Link href={`/watch/${c.videoId}?t=${c.startSec}`} className="min-w-0 flex-1 truncate font-medium hover:underline">{c.caption}</Link>
                <span className="tabular-nums text-black/70">{compact(c.views)} views</span>{c.id === p.pinnedClipId && <span className="rounded-full bg-[#c9f53b] px-2 py-0.5 text-[11px] font-semibold">Pinned</span>}</li>))}</ol>
              : <div className="p-4"><Empty title="No clips of you yet" body={p.clubId ? "Your club cuts clips from match videos and tags the players in them. Moments found from video analysis are in Your game data." : "Clips appear here when you are tagged in a team or match video. Moments found from video analysis are in My game data."} /></div>}
          </Panel>
        </div>
        <div className="grid min-w-0 grid-cols-1 content-start gap-6">
          {done < steps.length && <Panel title={`Finish your channel (${done}/${steps.length})`}>
            <div className="mb-3 h-1.5 rounded-full bg-black/5"><div className="h-full rounded-full bg-[#c9f53b]" style={{ width: `${(done / steps.length) * 100}%` }} /></div>
            <ul className="grid gap-1.5 text-sm">{steps.map(([d, t]) => <li key={t} className={`flex items-center gap-2 ${d ? "text-black/45 line-through" : ""}`}>{d ? <Check className="size-4 text-emerald-700" /> : <Circle className="size-4 text-black/30" />}{d ? t : <Link href="/player/channel" className="hover:underline">{t}</Link>}</li>)}</ul>
          </Panel>}
          <Panel title="Your game data" action={<Link href="/player/data" className="text-sm text-black/60 hover:text-black hover:underline">Open</Link>}>
            {game.matches + game.sessions > 0 ? (
              <ul className="grid gap-1.5 text-sm">
                {game.latest ? <li>Latest match rating <b className="tabular-nums">{(game.latest.rating / 10).toFixed(1)}</b> v {game.latest.opponent}{game.average !== null && game.matches > 1 ? <>, average <b className="tabular-nums">{(game.average / 10).toFixed(1)}</b> over {game.matches} matches</> : null}</li> : <li>{game.matches} match{game.matches === 1 ? "" : "es"} on video, not rated yet (a rating needs five minutes on the pitch).</li>}
                {game.moments > 0 && <li>{game.moments} moment{game.moments === 1 ? "" : "s"} found for you: goals, shots, assists and key passes.</li>}
                {game.sessions > 0 && <li>{game.sessions} training session{game.sessions === 1 ? "" : "s"}, only you and your club can see them.</li>}
                {game.open > 0 && <li>{game.open} question{game.open === 1 ? "" : "s"} to your coach waiting for an answer.</li>}
              </ul>
            ) : <p className="text-sm text-black/60">{p.clubId ? "Your club has not linked you to a match or training video yet. Once they do, your rating, speed, distance and key moments appear here, and you are told as soon as they do." : "No video of you has been analysed yet. When it has, and you are linked to your figure in it, your rating, speed, distance and key moments appear here."}</p>}
          </Panel>
          <Panel title="Recent matches" pad={false}>
            {matches.length ? <ul className="divide-y divide-black/5">{matches.map((m) => (
              <li key={m.id}><Link href={`/matches/${m.id}`} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-black/[0.02]">
                <span className="w-20 text-xs text-black/50">{m.playedOn}</span><span className="min-w-0 flex-1 truncate">vs {m.opponent} <b className="tabular-nums">{m.goalsFor}-{m.goalsAgainst}</b></span>
                {m.goals > 0 && <span className="text-xs font-semibold">{m.goals} goal{m.goals > 1 ? "s" : ""}</span>}{m.assists > 0 && <span className="text-xs text-black/60">{m.assists} ast</span>}</Link></li>))}</ul>
              : <p className="px-4 py-6 text-center text-sm text-black/55">Matches appear once an official records a result with you in it.</p>}
          </Panel>
        </div>
      </div>
    </>
  );
}
