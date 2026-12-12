import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Search } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { MatchRow } from "@/components/match-bits";
import { listCompetitions, listMatches } from "@/lib/library";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: `Match library | ${BRAND.name}`, description: "Every result posted on the platform, with video where clubs have added it." };

type Props = { searchParams: Promise<{ q?: string; comp?: string; video?: string; confirmed?: string; n?: string }> };

export default function MatchesPage({ searchParams }: Props) {
  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><h1 className="mk-h text-5xl md:text-6xl">Match library</h1><p className="mt-2 max-w-xl text-black/60">Every result posted on {BRAND.name}. Confirmed results were agreed by both clubs. Matches with video can be watched in full.</p></div>
          <form action="/matches" className="flex w-full max-w-md overflow-hidden rounded-full border border-black/20 focus-within:border-black md:w-auto md:min-w-96">
            <label htmlFor="mq" className="sr-only">Search matches</label>
            <input id="mq" name="q" type="search" placeholder="Search clubs, opponents, competitions, venues" className="min-w-0 flex-1 bg-transparent px-5 py-2.5 outline-none" />
            <button className="flex items-center bg-[#f4f5ef] px-5 hover:bg-[#c9f53b]" aria-label="Search"><Search className="size-5" /></button>
          </form>
        </div>
        <Suspense fallback={<p className="mt-10 text-black/60">Loading matches...</p>}><List searchParams={searchParams} /></Suspense>
      </main>
    </div>
  );
}

async function List({ searchParams }: Props) {
  await connection(); // per-request: uses the current time
  const sp = await searchParams;
  const q = (sp.q ?? "").slice(0, 80); const comp = sp.comp ?? ""; const video = sp.video === "1"; const confirmed = sp.confirmed === "1";
  const step = 30; const n = Math.min(Math.max(Number(sp.n) || step, step), 300);
  const [rows, comps] = await Promise.all([listMatches({ q, competition: comp || undefined, withVideo: video, confirmed, limit: n + 1 }), listCompetitions()]);
  const more = rows.length > n; const shown = rows.slice(0, n);
  const u = (o: { comp?: string; video?: boolean; confirmed?: boolean; n?: number }) => {
    const p = new URLSearchParams();
    const c = o.comp ?? comp; if (q) p.set("q", q); if (c) p.set("comp", c);
    if (o.video ?? video) p.set("video", "1"); if (o.confirmed ?? confirmed) p.set("confirmed", "1"); if (o.n) p.set("n", String(o.n));
    return `/matches?${p}`;
  };
  const chip = (on: boolean) => cn("shrink-0 rounded-lg px-4 py-1.5 text-sm font-semibold", on ? "bg-black text-white" : "bg-[#f4f5ef] hover:bg-black/10");
  const month = (d: string) => new Date(d).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const groups = shown.reduce<[string, typeof shown][]>((acc, m) => { const mo = month(m.playedOn); const g = acc.find(([k]) => k === mo); if (g) g[1].push(m); else acc.push([mo, [m]]); return acc; }, []);
  return (
    <>
      <nav className="mt-8 flex gap-2 overflow-x-auto pb-1" aria-label="Filters">
        <Link href={u({ video: !video })} className={chip(video)}>With video</Link>
        <Link href={u({ confirmed: !confirmed })} className={chip(confirmed)}>Confirmed only</Link>
        <span className="mx-1 w-px shrink-0 bg-black/15" />
        <Link href={u({ comp: "" })} className={chip(!comp)}>All competitions</Link>
        {comps.map((c) => <Link key={c} href={u({ comp: c })} className={chip(comp === c)}>{c}</Link>)}
      </nav>
      {shown.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-dashed border-black/25 p-14 text-center"><p className="mk-h text-3xl">No matches found</p><p className="mt-2 text-black/60">Results appear here as clubs post them.</p></div>
      ) : (
        <div className="mt-8">
          {groups.map(([mo, ms]) => (
            <section key={mo}><h2 className="mk-h mb-3 mt-8 text-2xl first:mt-0">{mo}</h2>
              <ul className="overflow-hidden rounded-2xl border border-black/10 [&>li+li]:border-t [&>li+li]:border-black/10">{ms.map((m) => <MatchRow key={m.id} m={m} />)}</ul></section>
          ))}
        </div>
      )}
      {more && <div className="mt-12 text-center"><Link href={u({ n: n + step })} className="rounded-xl bg-[#f4f5ef] px-8 py-3 font-medium hover:bg-[#c9f53b]">Show more</Link></div>}
    </>
  );
}
