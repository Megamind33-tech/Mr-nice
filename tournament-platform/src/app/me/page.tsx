import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { MessagesSquare, Play, Radio } from "lucide-react";
import { FollowToggle } from "@/components/workspace/fan-bits";
import { Avatar, Thumb, ago, fmtViews } from "@/components/video-bits";
import { AutoRefresh } from "@/components/auto-refresh";
import { getUser } from "@/lib/auth";
import { fanFixtures, fanLive, fanResults, followedClubs, followedPlayers, suggestions } from "@/lib/fan";
import { getFeed, getFollowingClips } from "@/lib/feed";
import { listSubscribedVideos, listVideos, videoTitle, type LibVideo } from "@/lib/library";
import { myRooms } from "@/lib/lounge-data";
import { roomSlug } from "@/lib/lounge-rules";
import { scene } from "@/lib/scenes";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Home | ${BRAND.name}` };
const when = (d: Date) => d.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const compact = (n: number) => Intl.NumberFormat("en", { notation: "compact" }).format(n);

/** The fan home, laid out like a video app: what is live, a shelf of vertical clips, match videos, the lounge. */
export default async function FanHome() {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/me");
  const [clubs, players] = await Promise.all([followedClubs(user.id), followedPlayers(user.id)]);
  const ids = clubs.map((c) => c.id);
  const following = clubs.length > 0 || players.length > 0;
  const [live, fixtures, results, followClips, subVideos, sugg, rooms] = await Promise.all([
    fanLive(ids), fanFixtures(ids), fanResults(ids), getFollowingClips(user.id, 14), listSubscribedVideos(user.id, 8),
    suggestions(user.id, ids, players.map((p) => p.id)), myRooms(user.id),
  ]);
  // Never an empty home: without follows (or before they post), show what is popular on GSN and say so.
  const clips = followClips.length ? followClips : await getFeed({ userId: user.id, limit: 14 });
  const videos: LibVideo[] = subVideos.length ? subVideos : await listVideos({ sort: "top", limit: 8 });
  const onAir = live.filter((l) => l.status === "live");
  const soon = live.filter((l) => l.status === "scheduled");
  const top = onAir[0];

  return (
    <div className="mx-auto max-w-[1400px] px-4 pt-4 md:px-6">
      {onAir.length > 0 && <AutoRefresh seconds={20} />}
      <nav aria-label="Jump to" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-3">
        {[["#clips", "Clips"], ["#videos", "Match videos"], ["/live", "Live"], ["#lounge", "Lounge"], ["#fixtures", "Fixtures"]].map(([href, label]) => (
          <Link key={href} href={href} className="shrink-0 rounded-lg bg-white/10 px-3 py-1.5 text-sm font-semibold hover:bg-white/20">{label}</Link>))}
      </nav>

      {/* Lead: a live match when one of your clubs is on air, otherwise the clips feed. */}
      <section className="relative isolate overflow-hidden rounded-2xl">
        {/* eslint-disable-next-line @next/next/no-img-element -- static scene */}
        <img src={scene(top ? "stands" : "goal")} alt="" className="absolute inset-0 -z-10 size-full object-cover" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-black via-black/70 to-black/10" />
        <div className="flex min-h-64 flex-col justify-end gap-3 p-5 sm:min-h-80 sm:p-8">
          {top ? <>
            <span className="flex w-fit items-center gap-1.5 rounded-full bg-red-600 px-2.5 py-1 text-xs font-bold"><Radio className="size-3.5" />Live now</span>
            <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold leading-none sm:text-6xl">{top.club} v {top.opponent}</h1>
            <p className="text-sm text-white/75">{top.fixtureId ? "Official score on the match page" : `${top.scoreFor} - ${top.scoreAgainst}${top.minute ? `, ${top.minute}'` : ""}`}</p>
            <div className="flex flex-wrap gap-2">
              <Link href={`/live/${top.id}`} className="inline-flex h-11 items-center gap-2 rounded-full bg-[#c9f53b] px-5 font-semibold text-black"><Play className="size-4 fill-current" />Watch</Link>
              <Link href={`/lounge/${roomSlug(`live:${top.id}`)}`} className="inline-flex h-11 items-center gap-2 rounded-full bg-white/15 px-5 font-semibold backdrop-blur hover:bg-white/25"><MessagesSquare className="size-4" />Match lounge</Link>
            </div>
          </> : <>
            <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold leading-none sm:text-6xl">{following ? "Your football, in one feed" : "Goals, saves and skills"}</h1>
            <p className="max-w-lg text-sm text-white/75">{following ? `Clips and matches from ${clubs.length} club${clubs.length === 1 ? "" : "s"} and ${players.length} player${players.length === 1 ? "" : "s"} you follow.` : "Swipe through clips from grassroots and league football. Follow clubs and players to make this page yours."}</p>
            <div><Link href="/feed" className="inline-flex h-11 items-center gap-2 rounded-full bg-[#c9f53b] px-5 font-semibold text-black"><Play className="size-4 fill-current" />Start watching</Link></div>
          </>}
        </div>
      </section>

      {onAir.length > 1 && <ul className="mt-4 flex gap-3 overflow-x-auto">{onAir.slice(1).map((l) => (
        <li key={l.id} className="shrink-0"><Link href={`/live/${l.id}`} className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm hover:bg-white/20"><span className="size-2 animate-pulse rounded-full bg-red-500 motion-reduce:animate-none" />{l.club} v {l.opponent}</Link></li>))}</ul>}

      <section id="clips" className="mt-8 scroll-mt-20">
        <Shelf title="Clips" note={followClips.length ? "From who you follow" : "Popular on GSN"} href="/feed" link="Open the feed" />
        {clips.length ? <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">{clips.map((c) => (
          <li key={c.id} className="w-40 shrink-0 snap-start sm:w-44">
            <Link href={`/feed?c=${c.id}`} className="group block">
              <div className="relative aspect-[9/16] overflow-hidden rounded-xl bg-[#1c1f17]">
                {/* eslint-disable-next-line @next/next/no-img-element -- uploaded poster */}
                {c.poster && <img src={`/media/${c.poster}`} alt="" className="size-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none" />}
                <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />
                <p className="absolute inset-x-2.5 bottom-2.5 line-clamp-3 text-sm font-semibold leading-snug">{c.caption}</p>
              </div>
              <p className="mt-1.5 truncate text-xs text-white/60">{c.clubName}, {compact(c.views)} views</p>
            </Link>
          </li>))}</ul> : <Empty>No clips on GSN yet. They appear as soon as clubs cut them from match videos.</Empty>}
      </section>

      <section id="videos" className="mt-8 scroll-mt-20">
        <Shelf title="Match videos" note={subVideos.length ? "From your clubs" : "Most watched on GSN"} href="/videos" link="All videos" />
        {videos.length ? <div className="grid gap-x-4 gap-y-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{videos.map((v) => (
          <article key={v.id}>
            <Link href={`/watch/${v.id}`} className="block"><Thumb v={v} /></Link>
            <div className="mt-3 flex gap-3">
              <Link href={`/channel/${v.clubSlug}`} aria-label={v.clubName}><Avatar name={v.clubName} logo={v.clubLogo} accent={v.clubAccent} /></Link>
              <div className="min-w-0 text-sm">
                <Link href={`/watch/${v.id}`} className="line-clamp-2 font-semibold leading-snug hover:underline">{videoTitle(v)}</Link>
                <p className="mt-1 truncate text-white/55">{v.clubName}</p>
                <p className="text-white/55">{fmtViews(v.views)}, {ago(v.playedOn)}</p>
              </div>
            </div>
          </article>))}</div> : <Empty>No match videos yet.</Empty>}
      </section>

      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section id="lounge" className="scroll-mt-20 rounded-2xl bg-[#15170f] p-5">
          <Shelf title="Fan Lounge" note="Talk football with other fans" href="/lounge" link="Open the lounge" />
          <ul className="grid grid-cols-1 gap-1">{rooms.slice(0, 5).map((r) => (
            <li key={r.key}><Link href={`/lounge/${roomSlug(r.key)}`} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-white/5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full text-black" style={{ background: r.accent ?? "#c9f53b" }}><MessagesSquare className="size-4" /></span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{r.title}</span><span className="block text-xs text-white/55">{r.live ? "Live now" : r.sub}</span></span>
              <span className="text-xs text-white/55">{r.today ? `${r.today} today` : "Quiet"}</span></Link></li>))}</ul>
        </section>
        <section id="fixtures" className="scroll-mt-20 rounded-2xl bg-[#15170f] p-5">
          <Shelf title="Fixtures and results" note={following ? "Your clubs" : "Follow a club to see its games"} />
          {soon.length + fixtures.length + results.length ? <ul className="grid grid-cols-1 gap-1 text-sm">
            {soon.map((l) => <li key={l.id}><Link href={`/live/${l.id}`} className="block rounded-lg px-2 py-2 hover:bg-white/5"><span className="block text-xs text-white/55">{when(l.startsAt)}, streamed</span><span className="font-semibold">{l.club} v {l.opponent}</span></Link></li>)}
            {fixtures.slice(0, 4).map((f) => <li key={f.id}><Link href={`/competitions/${f.editionId}`} className="block rounded-lg px-2 py-2 hover:bg-white/5"><span className="block text-xs text-white/55">{f.kickoffAt ? when(f.kickoffAt) : "Date to be set"}, {f.competition}</span><span className="font-semibold">{f.home} v {f.away}</span></Link></li>)}
            {results.slice(0, 4).map((r) => <li key={r.id}><Link href={`/matches/${r.id}`} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-white/5"><span className="min-w-0 flex-1 truncate">{r.club} v {r.opponent}</span><b className="font-[family-name:var(--font-display)] text-lg tabular-nums">{r.goalsFor} - {r.goalsAgainst}</b></Link></li>)}
          </ul> : <p className="py-4 text-sm text-white/55">No games to show yet.</p>}
        </section>
      </div>

      {(sugg.clubs.length > 0 || sugg.players.length > 0) && <section className="mt-10">
        <Shelf title="Follow to make this yours" note="Clubs and players on GSN" />
        <ul className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">{[
          ...sugg.clubs.slice(0, 6).map((c) => ({ id: c.id, kind: "club" as const, name: c.name, sub: `${compact(c.followers)} followers`, href: `/clubs/${c.slug}`, img: c.logoKey })),
          ...sugg.players.slice(0, 6).map((p) => ({ id: p.id, kind: "player" as const, name: p.name, sub: p.club, href: `/players/${p.id}`, img: p.photoKey })),
        ].map((s) => (
          <li key={s.kind + s.id} className="flex w-40 shrink-0 flex-col items-center gap-2 rounded-2xl bg-white p-4 text-center text-[#14160f]">
            {/* eslint-disable-next-line @next/next/no-img-element -- uploaded image */}
            {s.img ? <img src={`/media/${s.img}`} alt="" className="size-16 rounded-full object-cover" />
              : <span className="flex size-16 items-center justify-center rounded-full bg-[#e8ebdf] text-lg font-bold text-black/60">{s.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</span>}
            <Link href={s.href} className="line-clamp-2 text-sm font-semibold leading-tight hover:underline">{s.name}</Link>
            <span className="truncate text-xs text-black/55">{s.sub}</span>
            <FollowToggle kind={s.kind} id={s.id} name={s.name} following={false} />
          </li>))}</ul>
      </section>}
    </div>
  );
}

function Shelf({ title, note, href, link }: { title: string; note?: string; href?: string; link?: string }) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div className="min-w-0"><h2 className="font-[family-name:var(--font-display)] text-2xl font-bold leading-none sm:text-3xl">{title}</h2>{note && <p className="mt-1 text-sm text-white/55">{note}</p>}</div>
      {href && <Link href={href} className="shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold text-white/80 ring-1 ring-white/20 hover:bg-white hover:text-black">{link}</Link>}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl bg-white/5 p-6 text-center text-sm text-white/60">{children}</p>;
}
