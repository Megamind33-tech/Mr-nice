import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { BadgeCheck, CalendarDays, Lock, MapPin, ShieldAlert, Trophy } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { DeleteVideoButton, VideoUploader } from "@/components/video-uploader";
import { ChapterForm } from "@/components/watch-bits";
import { removeChapter } from "@/app/actions/video";
import { fmtClock } from "@/lib/time";
import { getPlayback } from "@/lib/library";
import { getUser } from "@/lib/auth";
import { getClubByOwner, getClubNames, getMatch, getMatchPlayers, getMatchVideos, videoIsPublic } from "@/lib/data";
import { ReportButton } from "@/components/report-button";
import { confirmResult, setMatchSheet } from "@/app/actions/match";
import { WsForm } from "@/components/workspace/forms";
import { getDb, schema as S } from "@/db";
import { eq } from "drizzle-orm";
import { getSquad } from "@/lib/data";
import { ageOn } from "@/lib/slug";
import { BRAND } from "@/lib/brand";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: `Match | ${BRAND.name}` };

export default function MatchPage({ params }: Props) {
  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-5xl px-5 py-16 text-black/60">Loading match...</p>}>
        <Match params={params} />
      </Suspense>
    </div>
  );
}

const STATUS = {
  confirmed: { label: "Confirmed by opponent", cls: "bg-[#c9f53b] text-black", icon: BadgeCheck },
  unverified: { label: "Awaiting verification", cls: "bg-black/15 text-black", icon: ShieldAlert },
  disputed: { label: "Disputed by opponent", cls: "bg-black text-white", icon: ShieldAlert },
} as const;

async function Match({ params }: Props) {
  await connection(); // per-request: viewer-specific (scorers form, confirm buttons)
  const { id } = await params;
  const match = await getMatch(id);
  if (!match) notFound();

  const user = await getUser();
  const myClub = user ? await getClubByOwner(user.id) : null;
  const isOwner = myClub?.id === match.clubId;
  const isOpponent = !!myClub && myClub.id === match.opponentClubId;
  const [fixture] = await (await getDb()).select({ editionId: S.fixtures.competitionSeasonId }).from(S.fixtures).where(eq(S.fixtures.matchId, match.id));
  const sheetSquad = fixture && (isOwner || isOpponent) ? await getSquad(myClub!.id) : [];

  const ids = [match.clubId, ...(match.opponentClubId ? [match.opponentClubId] : [])];
  const [names, allVideos, scorers] = await Promise.all([getClubNames(ids), getMatchVideos(match.id), getMatchPlayers(match.id)]);
  const videos = isOwner ? allVideos : allVideos.filter((v) => !v.hidden);
  const underReview = allVideos.some((v) => v.hidden);
  const home = names.get(match.clubId);
  const opp = match.opponentClubId ? names.get(match.opponentClubId) : null;
  const st = STATUS[match.status as keyof typeof STATUS] ?? STATUS.unverified;
  const StIcon = st.icon;

  const canWatch = videoIsPublic(match) || isOwner;
  const chapterSets = isOwner ? await Promise.all(videos.map(async (v) => [v.id, (await getPlayback(v.id)).chapters] as const)) : [];
  const chaptersOf = new Map(chapterSets);
  const visibleScorers = scorers.filter((s) => ageOn(s.dateOfBirth) >= 18 || s.guardianConsent);

  return (
    <main className="mx-auto max-w-5xl px-5 py-12">
      <div className="flex flex-wrap items-center gap-3 text-sm text-black/70">
        {match.competition && <span className="flex items-center gap-1"><Trophy className="size-4 text-black" />{match.competition}</span>}
        <span className="flex items-center gap-1"><CalendarDays className="size-4 text-black" />{new Date(match.playedOn).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</span>
        {match.venue && <span className="flex items-center gap-1"><MapPin className="size-4 text-black" />{match.venue}</span>}
      </div>

      <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-4 border-t-4 border-black bg-[#f4f5ef] p-6 sm:p-10">
        <div className="text-right"><Link href={home ? `/clubs/${home.slug}` : "#"} className="mk-h text-3xl hover:text-black sm:text-5xl">{home?.name}</Link></div>
        <div className="mk-h text-6xl text-black sm:text-8xl">{match.goalsFor}<span className="px-2 text-black/40">-</span>{match.goalsAgainst}</div>
        <div>{opp ? <Link href={`/clubs/${opp.slug}`} className="mk-h text-3xl hover:text-black sm:text-5xl">{opp.name}</Link> : <span className="mk-h text-3xl sm:text-5xl">{match.opponentName}</span>}</div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span className={`mk-h inline-flex items-center gap-2 px-3 py-1.5 text-lg ${st.cls}`}><StIcon className="size-5" />{st.label}</span>
        {videos.length > 0 && <span className="mk-h inline-flex items-center gap-2 border border-black/30 px-3 py-1.5 text-lg text-black"><BadgeCheck className="size-5" />Video evidence</span>}
      </div>

      {isOwner && underReview && <p className="mt-4 border-l-4 border-black bg-black/5 px-4 py-3 text-sm">Some footage on this match is hidden from the public while our team reviews a report.</p>}
      {videos.length > 0 && <ReportButton type="match" id={match.id} className="mt-3 text-black/55" />}

      {fixture && <p className="mt-4 text-sm text-black/65">Official result from the <Link href={`/competitions/${fixture.editionId}`} className="underline">competition</Link>. Corrections go through the organiser.</p>}

      {sheetSquad.length > 0 && (
        <details className="mt-6 border border-black/15 bg-[#f4f5ef] p-5">
          <summary className="cursor-pointer font-semibold">Add your scorers ({myClub!.name})</summary>
          <p className="mt-2 text-sm text-black/60">Goals and assists count in player stats and rankings. Your goals cannot add up to more than your score.</p>
          <div className="mt-4"><WsForm action={setMatchSheet.bind(null, match.id)} submit="Save scorers" saved="Scorers saved.">
            <div className="grid gap-2">{sheetSquad.map((p) => { const cur = scorers.find((s) => s.playerId === p.id); return (
              <div key={p.id} className="grid grid-cols-[1fr_5rem_5rem] items-center gap-2 text-sm"><span>{p.name}</span>
                <label className="sr-only" htmlFor={`g_${p.id}`}>Goals for {p.name}</label><input id={`g_${p.id}`} name={`g_${p.id}`} type="number" min={0} max={20} defaultValue={cur?.goals ?? 0} className="h-9 border border-black/20 bg-white px-2" />
                <label className="sr-only" htmlFor={`a_${p.id}`}>Assists for {p.name}</label><input id={`a_${p.id}`} name={`a_${p.id}`} type="number" min={0} max={20} defaultValue={cur?.assists ?? 0} className="h-9 border border-black/20 bg-white px-2" /></div>); })}
              <p className="grid grid-cols-[1fr_5rem_5rem] gap-2 text-xs text-black/50"><span /><span>Goals</span><span>Assists</span></p></div>
          </WsForm></div>
        </details>
      )}

      {isOpponent && !fixture && match.status === "unverified" && (
        <div className="mt-6 border border-black/30 bg-[#c9f53b]/30 p-5">
          <p className="font-semibold">{home?.name} posted this result against your club. Is it correct?</p>
          <div className="mt-4 flex gap-3">
            <form action={confirmResult.bind(null, match.id, "confirmed")}><button className="mk-h bg-[#c9f53b] px-6 py-2.5 text-lg text-black hover:bg-black hover:text-white">Confirm result</button></form>
            <form action={confirmResult.bind(null, match.id, "disputed")}><button className="mk-h border border-black px-6 py-2.5 text-lg text-red-600 hover:bg-black hover:text-white">Dispute</button></form>
          </div>
        </div>
      )}

      <section className="mt-10">
        <h2 className="mk-h text-4xl">Match video</h2>
        {videos.length === 0 ? (
          <p className="mt-3 text-black/60">No video has been added to this result yet.</p>
        ) : canWatch ? (
          <div className="mt-4 grid gap-6">
            {!videoIsPublic(match) && <p className="flex items-center gap-2 text-sm text-red-600"><Lock className="size-4" />Only your club can see this footage because it includes players under 18 without guardian consent for public video.</p>}
            {videos.map((v) => (
              <div key={v.id}>
                <video controls preload="metadata" className="aspect-video w-full bg-black" src={`/media/${v.storageKey}`} />
                {isOwner && (
                  <div className="mt-4 rounded-xl bg-[#f4f5ef] p-4">
                    <h3 className="mk-h text-xl">Chapters</h3>
                    <p className="mb-3 text-xs text-black/55">Mark key moments so viewers can jump to them. Use minutes and seconds, like 12:30.</p>
                    <ul className="mb-3 grid gap-1 text-sm">{(chaptersOf.get(v.id) ?? []).map((c) => <li key={c.id} className="flex items-center gap-3"><span className="w-14 font-semibold tabular-nums">{fmtClock(c.atSec)}</span><span className="flex-1">{c.label}</span><form action={removeChapter.bind(null, v.id, c.id)}><button className="text-black/50 underline hover:text-red-600">Remove</button></form></li>)}</ul>
                    <ChapterForm videoId={v.id} />
                  </div>
                )}
                <div className="mt-2 flex gap-5 text-sm">{!v.hidden && videoIsPublic(match) && <Link href={`/watch/${v.id}`} className="font-semibold underline">Watch in the video library</Link>}{isOwner && <DeleteVideoButton matchId={match.id} videoId={v.id} />}</div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 flex items-center gap-2 text-black/60"><Lock className="size-4" />This footage is not public because it includes players under 18.</p>
        )}
        {isOwner && videos.length < 3 && (
          <div className="mt-6 max-w-lg"><h3 className="mk-h mb-3 text-2xl">Add video evidence</h3><VideoUploader matchId={match.id} /></div>
        )}
      </section>

      {visibleScorers.length > 0 && (
        <section className="mt-10">
          <h2 className="mk-h text-4xl">Player contributions</h2>
          <ul className="mt-4 divide-y divide-black/10 border border-black/10 bg-[#f4f5ef]">
            {visibleScorers.map((s) => (
              <li key={s.playerId} className="flex items-center gap-4 px-5 py-3">
                <span className="flex-1 font-semibold">{s.name}<span className="ml-2 text-sm text-black/50">{s.position}</span></span>
                {s.goals > 0 && <span className="text-sm">{s.goals} {s.goals === 1 ? "goal" : "goals"}</span>}
                {s.assists > 0 && <span className="text-sm text-black/70">{s.assists} {s.assists === 1 ? "assist" : "assists"}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
