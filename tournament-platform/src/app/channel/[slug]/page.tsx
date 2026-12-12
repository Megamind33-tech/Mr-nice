import { connection } from "next/server";
/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { Avatar, VideoGrid, fmtViews } from "@/components/video-bits";
import { clubBySlug, clubVideoStats, getSubscription, listMatches, listVideos } from "@/lib/library";
import { SubscribeButton } from "@/components/engage";
import { getUser } from "@/lib/auth";
import { getClubByOwner } from "@/lib/data";
import { MatchRow } from "@/components/match-bits";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ tab?: string; sort?: string }> };

export const metadata: Metadata = { title: `Channel | ${BRAND.name}` };

export default function Channel(props: Props) {
  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-7xl px-5 py-16 text-black/60">Loading channel...</p>}><Body {...props} /></Suspense>
    </div>
  );
}

async function Body({ params, searchParams }: Props) {
  await connection(); // per-request data
  const { slug } = await params; const sp = await searchParams;
  const club = await clubBySlug(slug);
  if (!club) notFound();
  const tab = sp.tab === "matches" ? "matches" : "videos"; const sort = sp.sort === "top" ? "top" : "new";
  const user = await getUser();
  const [stats, sub, mine] = await Promise.all([clubVideoStats(club.id), getSubscription(club.id, user?.id), user ? getClubByOwner(user.id) : null]);
  const tabCls = (on: boolean) => cn("border-b-2 px-1 pb-3 font-semibold", on ? "border-black" : "border-transparent text-black/55 hover:text-black");
  return (
    <>
      <div className="relative h-40 overflow-hidden md:h-56" style={{ background: club.accent }}>
        {club.heroKey && <img src={`/media/${club.heroKey}`} alt="" className="size-full object-cover" />}
      </div>
      <main className="mx-auto max-w-7xl px-5">
        <div className="-mt-10 flex flex-wrap items-end gap-5">
          <span className="rounded-full bg-white p-1"><Avatar name={club.name} logo={club.logoKey} accent={club.accent} size={96} /></span>
          <div className="pb-1"><h1 className="mk-h text-3xl md:text-4xl">{club.name}</h1>
            <p className="text-sm text-black/60">{stats.n} video{stats.n === 1 ? "" : "s"} · {fmtViews(stats.views)}{club.tagline ? ` · ${club.tagline}` : ""}</p></div>
          <span className="mb-1 ml-auto flex items-center gap-3"><SubscribeButton clubId={club.id} count={sub.count} subscribed={sub.subscribed} signedIn={!!user} own={mine?.id === club.id} /><Link href={`/clubs/${club.slug}`} className="rounded-full bg-black px-5 py-2 text-sm font-semibold text-white hover:bg-[#c9f53b] hover:text-black">Club website</Link></span>
        </div>
        <nav className="mt-6 flex gap-8 border-b border-black/10" aria-label="Channel">
          <Link href={`/channel/${club.slug}`} className={tabCls(tab === "videos")}>Videos</Link>
          <Link href={`/channel/${club.slug}?tab=matches`} className={tabCls(tab === "matches")}>Matches</Link>
        </nav>
        {tab === "videos" ? <Videos clubId={club.id} slug={club.slug} sort={sort} /> : <Matches clubId={club.id} />}
      </main>
    </>
  );
}

async function Videos({ clubId, slug, sort }: { clubId: string; slug: string; sort: "new" | "top" }) {
  await connection(); // per-request data
  const videos = await listVideos({ clubId, sort, limit: 48 });
  const chip = (on: boolean) => cn("rounded-lg px-4 py-1.5 text-sm font-semibold", on ? "bg-black text-white" : "bg-[#f4f5ef] hover:bg-black/10");
  return (
    <div className="py-8">
      <div className="mb-6 flex gap-2"><Link href={`/channel/${slug}`} className={chip(sort === "new")}>Latest</Link><Link href={`/channel/${slug}?sort=top`} className={chip(sort === "top")}>Most watched</Link></div>
      {videos.length ? <VideoGrid videos={videos.map((v) => v)} /> : <p className="rounded-2xl border border-dashed border-black/25 p-12 text-center text-black/60">This club has not published any match videos yet.</p>}
    </div>
  );
}

async function Matches({ clubId }: { clubId: string }) {
  await connection(); // per-request data
  const ms = await listMatches({ clubId, limit: 50 });
  return <div className="py-8">{ms.length ? <ul className="divide-y divide-black/10 rounded-2xl border border-black/10">{ms.map((m) => <MatchRow key={m.id} m={m} />)}</ul> : <p className="rounded-2xl border border-dashed border-black/25 p-12 text-center text-black/60">No matches posted yet.</p>}</div>;
}
