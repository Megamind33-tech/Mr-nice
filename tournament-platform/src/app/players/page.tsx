import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { BadgeCheck } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { PlayerTile } from "@/components/player-tile";
import { getLeaderboard } from "@/lib/data";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: `Player market | ${BRAND.name}`, description: "The best players ranked by verified match results and video evidence." };

type Props = { searchParams: Promise<{ pos?: string; open?: string }> };

export default function PlayersPage({ searchParams }: Props) {
  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-5 py-14">
        <h1 className="mk-h text-6xl md:text-7xl">Player market</h1>
        <p className="mt-3 max-w-2xl text-lg text-black/70">Players ranked by goals and assists from matches with video evidence. Watch the footage, then contact the club.</p>
        <Suspense fallback={<p className="mt-10 text-black/60">Loading players...</p>}><Board searchParams={searchParams} /></Suspense>
      </main>
    </div>
  );
}

const POSITIONS = [["", "All positions"], ["GK", "Goalkeepers"], ["DEF", "Defenders"], ["MID", "Midfielders"], ["FWD", "Forwards"]];

async function Board({ searchParams }: Props) {
  await connection(); // per-request: uses the current time
  const sp = await searchParams;
  const pos = POSITIONS.some(([c]) => c === sp.pos) ? sp.pos : "";
  const open = sp.open === "1";
  const players = await getLeaderboard({ position: pos || undefined, openOnly: open });
  const href = (p: string, o: boolean) => `/players?${new URLSearchParams({ ...(p ? { pos: p } : {}), ...(o ? { open: "1" } : {}) })}`;

  return (
    <>
      <div className="mt-8 flex flex-wrap items-center gap-2" role="navigation" aria-label="Filters">
        {POSITIONS.map(([c, l]) => (
          <Link key={c} href={href(c, open)} className={cn("border px-4 py-2 text-sm font-semibold", (pos ?? "") === c ? "border-black bg-[#c9f53b] text-black" : "border-black/25 text-black/75 hover:border-white")}>{l}</Link>
        ))}
        <Link href={href(pos ?? "", !open)} className={cn("ml-auto flex items-center gap-2 border px-4 py-2 text-sm font-semibold", open ? "border-black bg-[#c9f53b]/30 text-black" : "border-black/25 text-black/75 hover:border-white")}>
          <BadgeCheck className="size-4" />Open to offers only
        </Link>
      </div>
      {players.length === 0 ? (
        <div className="mt-10 border border-dashed border-black/25 p-12 text-center">
          <p className="mk-h text-3xl">No players here yet</p>
          <p className="mt-2 text-black/60">Players appear once their club posts results with video evidence.</p>
        </div>
      ) : (
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {players.map((p, i) => <li key={p.id}><PlayerTile p={p} rank={i + 1} /></li>)}
        </ul>
      )}
      <div className="mt-12 border border-black/15 bg-[#f4f5ef] p-6 text-sm text-black/70">
        <b className="text-black">How points work.</b> 3 points per goal and 2 per assist, counted only in matches with video evidence. Full value once the opponent confirms the result, half until then, none if disputed. Players under 18 appear only with guardian consent.
      </div>
    </>
  );
}
