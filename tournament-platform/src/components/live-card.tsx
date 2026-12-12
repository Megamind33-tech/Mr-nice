import Link from "next/link";
import { inkOn } from "@/lib/color";
import { Crest } from "@/components/club-site/blocks";
import { kickoff } from "@/components/club-site/types";

type Row = { m: { id: string; fixtureId?: string | null; title: string; opponent: string; startsAt: Date; status: string; scoreFor: number; scoreAgainst: number; minute: string | null; venue: string | null }; clubName: string; clubSlug: string; accent: string; logoKey: string | null };

export function LiveCard({ r }: { r: Row }) {
  const live = r.m.status === "live";
  return (
    <Link href={`/live/${r.m.id}`} className="group block border border-black/10 bg-[#f4f5ef] p-5 transition hover:border-black" style={{ ["--accent" as string]: r.accent, ["--on-accent" as string]: inkOn(r.accent) }}>
      <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest">
        {live ? <span className="flex items-center gap-2 bg-black text-white px-2 py-1 text-black"><span className="size-2 animate-pulse rounded-full bg-white" />Live {r.m.minute}</span> : <span className="text-black/60">{r.m.status === "ended" ? "Full time" : kickoff(r.m.startsAt)}</span>}
        <span className="text-black/45">{r.clubName}</span>
      </div>
      <div className="mt-5 flex items-center justify-between gap-4">
        <div className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center"><Crest club={{ name: r.clubName, logoKey: r.logoKey, accent: r.accent }} size={56} /><span className="mk-h text-lg leading-tight">{r.clubName}</span></div>
        <div className="mk-h text-5xl">{r.m.status === "scheduled" || r.m.fixtureId ? "vs" : `${r.m.scoreFor} - ${r.m.scoreAgainst}`}</div>
        <div className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center"><span className="flex size-14 items-center justify-center rounded-full border-2 border-black/30 text-lg font-extrabold">{r.m.opponent.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span><span className="mk-h text-lg leading-tight">{r.m.opponent}</span></div>
      </div>
      <p className="mt-4 text-center text-sm font-semibold text-black">{live ? "Watch live" : r.m.status === "ended" ? "Match summary" : "View match"}</p>
    </Link>
  );
}
