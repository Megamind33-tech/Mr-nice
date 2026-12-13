import { connection } from "next/server";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { BadgeCheck, CalendarDays, MapPin, ShieldAlert, Trophy } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { PayToWatch, SupportForm } from "@/components/support-form";
import { activePass, videoAccess } from "@/lib/media-data";
import { formatMoney } from "@/lib/billing/rules";
import { eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { Avatar, VideoCard, fmtDay, fmtViews } from "@/components/video-bits";
import { CommentForm, ShareButton, ViewPing } from "@/components/watch-bits";
import { VideoPlayer } from "@/components/video-player";
import { LikeButton, SubscribeButton, Comments } from "@/components/engage";
import { getUser } from "@/lib/auth";
import { getSquad, getClubByOwner } from "@/lib/data";
import { ReportButton } from "@/components/report-button";
import { getMatchPlayers } from "@/lib/data";
import { clubVideoStats, countComments, getComments, getLikes, getPlayback, getSubscription, getVideo, listVideos, videoTitle, videosForMatch } from "@/lib/library";
import { ageOn } from "@/lib/slug";
import { BRAND } from "@/lib/brand";
import { ActionForm } from "@/components/manager-bits";
import { Field } from "@/components/form-bits";
import { createClip, deleteClip } from "@/app/actions/clips";
import { getVideoClips } from "@/lib/feed";
import { CLIP_MAX_SEC, CLIP_MIN_SEC, formatTime } from "@/lib/clip-rules";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string; c?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await connection(); // per-request data
  const v = await getVideo((await params).id);
  return { title: v ? `${videoTitle(v)} | ${BRAND.name}` : `Video | ${BRAND.name}` };
}

export default function WatchPage({ params, searchParams }: Props) {
  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-[96rem] px-5 py-16 text-black/60">Loading video...</p>}><Watch params={params} searchParams={searchParams} /></Suspense>
    </div>
  );
}

async function Watch({ params, searchParams }: Props) {
  await connection(); // per-request data
  const { id } = await params;
  const sp = await searchParams;
  const startAt = Math.max(0, Math.min(Number(sp.t) || 0, 6 * 3600));
  const csort = sp.c === "top" ? "top" : "new";
  const v = await getVideo(id);
  if (!v) notFound();
  const user = await getUser();
  const myClub = user ? await getClubByOwner(user.id) : null;
  const [{ currency: clubCurrency, passPrice, passDays }] = await (await getDb()).select({ currency: S.clubs.currency, passPrice: S.clubs.videoPassPriceMinor, passDays: S.clubs.videoPassDays }).from(S.clubs).where(eq(S.clubs.id, v.clubId));
  const [scorers, siblings, more, stats, playback, likes, sub, comments, commentCount] = await Promise.all([
    getMatchPlayers(v.matchId), videosForMatch(v.matchId), listVideos({ clubId: v.clubId, excludeId: v.id, limit: 12 }), clubVideoStats(v.clubId),
    getPlayback(v.id), getLikes(v.id, user?.id), getSubscription(v.clubId, user?.id), getComments(v.id, { userId: user?.id, sort: csort }), countComments(v.id),
  ]);
  const others = siblings.filter((s) => s.id !== v.id);
  const sameClubIds = new Set([...others, ...more].map((x) => x.id));
  const recent = (await listVideos({ excludeId: v.id, limit: 12 })).filter((x) => !sameClubIds.has(x.id));
  const upNext = [...others, ...more, ...recent].slice(0, 14);
  const visible = scorers.filter((s) => ageOn(s.dateOfBirth) >= 18 || s.guardianConsent);
  const confirmed = v.status === "confirmed";
  const canPlay = await videoAccess(v, user);
  const myPass = user && v.priceMinor !== null ? await activePass(v.clubId, user.id) : null;

  return (
    <main className="mx-auto grid max-w-[96rem] gap-8 px-5 py-6 lg:grid-cols-[1fr_24rem] xl:grid-cols-[1fr_26rem]">
      <div className="min-w-0">
        {!canPlay && v.priceMinor !== null ? <PayToWatch videoId={v.id} title={videoTitle(v)} clubName={v.clubName} priceMinor={v.priceMinor} currency={clubCurrency} poster={v.thumbKey ? `/media/${v.thumbKey}` : undefined} pass={passPrice !== null && passDays ? { clubId: v.clubId, priceMinor: passPrice, days: passDays } : null} /> : <>
        <VideoPlayer videoId={v.id} poster={v.thumbKey ? `/media/${v.thumbKey}` : undefined} original={{ key: v.storageKey, mime: v.mime, height: v.sourceHeight }} renditions={playback.renditions} chapters={playback.chapters} startAt={startAt || undefined} />
        <ViewPing id={v.id} /></>}
        {v.priceMinor !== null && canPlay && myClub?.id !== v.clubId && <p className="mt-2 text-xs text-black/55">{myPass?.endsAt ? `Your ${v.clubName} season pass runs until ${fmtDay(myPass.endsAt.toISOString().slice(0, 10))}.` : `You paid ${formatMoney(v.priceMinor, clubCurrency)} to watch this video.`}</p>}
        <h1 className="mk-h mt-4 text-2xl md:text-3xl" style={{ letterSpacing: "-0.02em" }}>{videoTitle(v)}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <Link href={`/channel/${v.clubSlug}`} className="flex items-center gap-3"><Avatar name={v.clubName} logo={v.clubLogo} accent={v.clubAccent} size={44} />
            <span><span className="flex items-center gap-1 font-semibold">{v.clubName}{confirmed && <BadgeCheck className="size-4" aria-label="Result confirmed by opponent" />}</span><span className="block text-xs text-black/55">{stats.n} video{stats.n === 1 ? "" : "s"} · {fmtViews(stats.views)}</span></span></Link>
          <SubscribeButton clubId={v.clubId} videoId={v.id} count={sub.count} subscribed={sub.subscribed} signedIn={!!user} own={myClub?.id === v.clubId} />
          <Link href={`/channel/${v.clubSlug}`} className="rounded-full bg-[#f4f5ef] px-5 py-2 text-sm font-semibold hover:bg-black/10">Visit channel</Link>
          <Link href={`/clubs/${v.clubSlug}`} className="rounded-full bg-[#f4f5ef] px-5 py-2 text-sm font-semibold hover:bg-black/10">Club website</Link>
          <span className="ml-auto flex flex-wrap items-center gap-3"><LikeButton videoId={v.id} count={likes.count} liked={likes.liked} signedIn={!!user} /><ShareButton /></span>
        </div>

        <section className="mt-5 rounded-2xl bg-[#f4f5ef] p-5 text-[15px]">
          <p className="font-semibold">{fmtViews(v.views)} · Played {fmtDay(v.playedOn)}</p>
          <div className="mt-3 flex items-center gap-4"><span className="mk-h text-3xl">{v.clubName}</span><span className="mk-h rounded-lg bg-black px-3 py-1 text-2xl text-white">{v.goalsFor} - {v.goalsAgainst}</span><span className="mk-h text-3xl">{v.opponent}</span></div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-black/70">
            {v.competition && <span className="flex items-center gap-1"><Trophy className="size-4" />{v.competition}</span>}
            <span className="flex items-center gap-1"><CalendarDays className="size-4" />{fmtDay(v.playedOn)}</span>
            {v.venue && <span className="flex items-center gap-1"><MapPin className="size-4" />{v.venue}</span>}
            {!confirmed && <span className="flex items-center gap-1"><ShieldAlert className="size-4" />{v.status === "disputed" ? "Result disputed by opponent" : "Result awaiting confirmation"}</span>}
          </div>
          {v.description && <p className="mt-4 whitespace-pre-line">{v.description}</p>}
          {visible.length > 0 && (
            <div className="mt-4"><h2 className="font-semibold">Player contributions</h2>
              <ul className="mt-1 grid gap-x-6 sm:grid-cols-2">{visible.map((s) => <li key={s.playerId} className="flex justify-between border-b border-black/10 py-1.5"><Link href={`/players/${s.playerId}`} className="hover:underline">{s.name}</Link><span className="text-black/60">{[s.goals ? `${s.goals} goal${s.goals > 1 ? "s" : ""}` : "", s.assists ? `${s.assists} assist${s.assists > 1 ? "s" : ""}` : ""].filter(Boolean).join(", ")}</span></li>)}</ul></div>
          )}
          <div className="mt-4 flex flex-wrap gap-5 text-sm"><Link href={`/matches/${v.matchId}`} className="font-semibold underline">Full match page</Link><ReportButton type="match" id={v.matchId} className="text-black/55" /></div>
        </section>

        {myClub?.id !== v.clubId && <div className="mt-6"><SupportForm kind="video" id={v.id} name={v.clubName} currency={clubCurrency} back={`/watch/${v.id}`} ownerUserId={null} /></div>}
        {myClub?.id === v.clubId && canPlay && <ClipMaker videoId={v.id} clubId={v.clubId} startAt={startAt} />}
        <ClipStrip videoId={v.id} own={myClub?.id === v.clubId} />

        <section className="mt-8" aria-label="Comments">
          <div className="mb-4 flex items-center gap-5"><h2 className="mk-h text-xl">{commentCount} comment{commentCount === 1 ? "" : "s"}</h2>
            <nav className="flex gap-1 text-sm" aria-label="Sort comments"><Link href={`/watch/${v.id}`} className={`inline-flex min-h-9 items-center px-2 ${csort === "new" ? "font-semibold underline" : "text-black/55 hover:text-black"}`}>Newest</Link><Link href={`/watch/${v.id}?c=top`} className={`inline-flex min-h-9 items-center px-2 ${csort === "top" ? "font-semibold underline" : "text-black/55 hover:text-black"}`}>Top</Link></nav></div>
          {user ? <CommentForm videoId={v.id} /> : <p className="mb-6 rounded-xl bg-[#f4f5ef] px-4 py-3 text-sm"><Link href="/login" className="font-semibold underline">Sign in</Link> or <Link href="/register" className="font-semibold underline">register your club free</Link> to comment.</p>}
          <Comments comments={comments} videoId={v.id} viewerId={user?.id} videoOwnerId={myClub?.id === v.clubId ? user?.id : undefined} />
        </section>
      </div>

      <aside aria-label="More videos" className="min-w-0">
        <h2 className="mk-h mb-4 text-xl">{others.length ? "Also from this match and club" : "Up next"}</h2>
        {upNext.length === 0 ? <p className="text-sm text-black/55">No other videos yet.</p> : <div className="grid gap-4">{upNext.map((x) => <VideoCard key={x.id} v={x} compact />)}</div>}
        <Link href="/videos" className="mt-6 inline-block text-sm font-semibold underline">Browse all videos</Link>
      </aside>
    </main>
  );
}

/** For the club that posted the video: cut a 5 to 60 second clip for the feed and tag players. */
async function ClipMaker({ videoId, clubId, startAt }: { videoId: string; clubId: string; startAt: number }) {
  await connection(); // per-request data
  const squad = await getSquad(clubId);
  return (
    <details className="mt-6 rounded-2xl border border-black/10 p-5">
      <summary className="mk-h cursor-pointer text-xl">Make a clip for the feed</summary>
      <ActionForm action={createClip.bind(null, videoId)} submit="Post clip" className="mt-4 grid gap-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Start" name="start" required placeholder="12:30" defaultValue={startAt ? formatTime(startAt) : undefined} hint="Minutes:seconds. Tip: open this page with ?t= at the moment." />
          <Field label="End" name="end" required placeholder="12:50" defaultValue={startAt ? formatTime(startAt + 15) : undefined} hint={`${CLIP_MIN_SEC} to ${CLIP_MAX_SEC} seconds after the start.`} />
        </div>
        <Field label="Caption" name="caption" required placeholder="Top-corner free kick in the 89th minute" maxLength={150} />
        {squad.length > 0 && (
          <fieldset className="grid gap-2"><legend className="text-sm font-semibold text-black/80">Players in this clip</legend>
            <div className="flex flex-wrap gap-x-5 gap-y-2">{squad.map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="players" value={p.id} className="size-4 accent-black" />{p.name}</label>))}</div>
            <p className="text-xs text-black/50">Clips with under-18s stay out of the feed until a guardian has consented.</p>
          </fieldset>)}
      </ActionForm>
    </details>
  );
}

async function ClipStrip({ videoId, own }: { videoId: string; own: boolean }) {
  await connection(); // per-request data
  const clips = await getVideoClips(videoId, own);
  if (!clips.length) return null;
  return (
    <section className="mt-6" aria-label="Clips from this video">
      <h2 className="mk-h text-xl">Clips from this match</h2>
      <ul className="mt-3 flex gap-3 overflow-x-auto pb-2">{clips.map((c) => (
        <li key={c.id} className="w-40 shrink-0">
          <Link href={`/feed?c=${c.id}`} className="block overflow-hidden rounded-xl bg-black text-white hover:opacity-90">
            <div className="flex aspect-[9/16] items-end bg-cover bg-center p-3" style={c.poster ? { backgroundImage: `linear-gradient(to top, rgba(0,0,0,.8), transparent 60%), url(/media/${c.poster})` } : undefined}>
              <span className="line-clamp-3 text-sm font-semibold">{c.caption}</span></div></Link>
          <p className="mt-1 text-xs text-black/55">{formatTime(c.startSec)} to {formatTime(c.endSec)} · {c.views} views</p>
          {!c.isPublic && <p className="mk-h mt-1 inline-block bg-black/10 px-2 py-0.5 text-sm uppercase">Not in feed</p>}
          {own && <form action={deleteClip.bind(null, c.id)}><button className="text-xs text-black/55 underline hover:text-red-600">Delete clip</button></form>}
        </li>))}</ul>
    </section>
  );
}
