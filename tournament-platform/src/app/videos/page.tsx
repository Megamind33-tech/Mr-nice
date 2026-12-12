import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Clapperboard, Search } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { VideoGrid } from "@/components/video-bits";
import { listCompetitions, listVideos } from "@/lib/library";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: `Videos | ${BRAND.name}`, description: "Watch football matches from clubs everywhere. Search by club, opponent or competition." };

type Props = { searchParams: Promise<{ q?: string; sort?: string; n?: string }> };

export default function VideosPage({ searchParams }: Props) {
  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <main className="mx-auto max-w-[96rem] px-5 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><h1 className="mk-h text-5xl md:text-6xl">Videos</h1><p className="mt-2 text-black/60">Match footage from every club. Results with video evidence feed the player market.</p></div>
          <form action="/videos" className="flex w-full max-w-md overflow-hidden rounded-full border border-black/20 focus-within:border-black md:w-auto md:min-w-96">
            <label htmlFor="vq" className="sr-only">Search videos</label>
            <input id="vq" name="q" type="search" placeholder="Search clubs, opponents, competitions" className="min-w-0 flex-1 bg-transparent px-5 py-2.5 outline-none" />
            <button className="flex items-center bg-[#f4f5ef] px-5 hover:bg-[#c9f53b]" aria-label="Search"><Search className="size-5" /></button>
          </form>
        </div>
        <Suspense fallback={<p className="mt-10 text-black/60">Loading videos...</p>}><Library searchParams={searchParams} /></Suspense>
      </main>
    </div>
  );
}

async function Library({ searchParams }: Props) {
  await connection(); // per-request: uses the current time
  const sp = await searchParams;
  const q = (sp.q ?? "").slice(0, 80);
  const sort = sp.sort === "top" ? "top" : "new";
  const step = 24; const n = Math.min(Math.max(Number(sp.n) || step, step), 240);
  const [videos, comps] = await Promise.all([listVideos({ q, sort, limit: n + 1 }), listCompetitions()]);
  const more = videos.length > n; const shown = videos.slice(0, n);
  const u = (o: Record<string, string>) => `/videos?${new URLSearchParams({ ...(q ? { q } : {}), ...(sort === "top" ? { sort } : {}), ...o })}`;
  const chip = (on: boolean) => cn("shrink-0 rounded-lg px-4 py-1.5 text-sm font-semibold", on ? "bg-black text-white" : "bg-[#f4f5ef] hover:bg-black/10");
  return (
    <>
      <nav className="mt-8 flex gap-2 overflow-x-auto pb-1" aria-label="Filters">
        <Link href={q ? `/videos?q=${encodeURIComponent(q)}` : "/videos"} className={chip(sort === "new")}>Latest</Link>
        <Link href={u({ sort: "top" })} className={chip(sort === "top")}>Most watched</Link>
        {comps.map((c) => <Link key={c} href={`/videos?q=${encodeURIComponent(c)}`} className={chip(q === c)}>{c}</Link>)}
        {q && <Link href="/videos" className="shrink-0 px-3 py-1.5 text-sm underline">Clear search &ldquo;{q}&rdquo;</Link>}
      </nav>
      {shown.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-dashed border-black/25 p-14 text-center">
          <Clapperboard className="mx-auto size-10 text-black/40" />
          <p className="mk-h mt-4 text-3xl">{q ? "No videos match your search" : "No videos yet"}</p>
          <p className="mt-2 text-black/60">{q ? "Try a club name, opponent or competition." : "Videos appear here as clubs post results with match footage."}</p>
          {!q && <Link href="/register" className="mt-6 inline-block rounded-xl bg-[#c9f53b] px-6 py-3 font-medium">Register your club free</Link>}
        </div>
      ) : (
        <div className="mt-8"><VideoGrid videos={shown} /></div>
      )}
      {more && <div className="mt-12 text-center"><Link href={u({ n: String(n + step) })} className="rounded-xl bg-[#f4f5ef] px-8 py-3 font-medium hover:bg-[#c9f53b]">Show more</Link></div>}
    </>
  );
}
