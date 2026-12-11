/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import type { RankedPlayer } from "@/lib/data";
import { ageOn } from "@/lib/slug";
import { inkOn } from "@/lib/color";

const POS: Record<string, string> = { GK: "Goalkeeper", DEF: "Defender", MID: "Midfielder", FWD: "Forward" };
export const initials = (n: string) => n.split(/\s+/).map((x) => x[0]).slice(0, 2).join("").toUpperCase();

export function PlayerTile({ p, rank }: { p: RankedPlayer; rank?: number }) {
  return (
    <Link href={`/players/${p.id}`} className="group block overflow-hidden border border-white/10 text-white bg-[#17101c] transition hover:-translate-y-1 hover:border-[#00ff85]">
      <div className="relative flex h-56 items-end overflow-hidden p-4" style={{ background: `linear-gradient(135deg, ${p.accent}, #0d0710 85%)` }}>
        {p.photoKey && <><img src={`/media/${p.photoKey}`} alt={p.name} className="absolute inset-0 h-full w-full object-cover" /><span className="absolute inset-0 bg-gradient-to-t from-[#17101c] via-transparent to-black/30" /></>}
        <span className="display absolute -right-2 -top-3 text-[9rem] leading-none opacity-15" style={{ color: inkOn(p.accent) }}>{p.shirtNumber ?? initials(p.name)}</span>
        {!p.photoKey && <span className="display flex size-16 items-center justify-center rounded-full bg-black/40 text-3xl backdrop-blur">{initials(p.name)}</span>}
        {rank && <span className="display absolute left-4 top-3 text-4xl text-white/90">#{rank}</span>}
        {p.openToOffers && <span className="display absolute right-3 top-3 bg-[#00ff85] px-2 py-0.5 text-sm text-[#2a0a33]">Open to offers</span>}
      </div>
      <div className="p-5">
        <div className="display text-3xl leading-none">{p.name}</div>
        <div className="mt-1 text-sm text-white/60">{POS[p.position]} · Age {ageOn(p.dateOfBirth)} · {p.clubName}</div>
        <div className="mt-4 grid grid-cols-4 gap-2 border-t border-white/10 pt-4 text-center">
          <Stat v={p.points % 1 ? p.points.toFixed(1) : p.points} l="Points" hot />
          <Stat v={p.goals} l="Goals" /><Stat v={p.assists} l="Assists" /><Stat v={p.clips} l="Clips" />
        </div>
        {p.clips > 0 && <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-[#00ff85]"><BadgeCheck className="size-4" />Video verified</div>}
      </div>
    </Link>
  );
}

function Stat({ v, l, hot }: { v: number | string; l: string; hot?: boolean }) {
  return <div><div className={`display text-2xl ${hot ? "text-[#00ff85]" : ""}`}>{v}</div><div className="text-[10px] font-bold uppercase tracking-widest text-white/45">{l}</div></div>;
}
