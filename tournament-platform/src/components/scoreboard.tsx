import Link from "next/link";
import type { ReactNode } from "react";
import { inkFor, type Outcome } from "@/lib/form-guide";

/**
 * Broadcast-style match pieces shared by fixtures, results and the club desk.
 * Club colour carries identity (a bar at each team's outer edge and the crest);
 * lime is kept for "live" and "next up" only. Scores and times use the condensed display face.
 */

export type Side = { name: string; accent?: string | null; logoKey?: string | null; href?: string | null };

export function Crest({ side, size = 32 }: { side: Side; size?: number }) {
  const bg = side.accent || "#14160f";
  const initials = side.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return side.logoKey
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={`/media/${side.logoKey}`} alt="" width={size} height={size} className="shrink-0 rounded-full bg-white object-cover ring-1 ring-black/10" style={{ width: size, height: size }} />
    : <span aria-hidden className="flex shrink-0 items-center justify-center rounded-full font-[family-name:var(--font-display)] font-bold" style={{ width: size, height: size, background: bg, color: inkFor(bg), fontSize: size * 0.4 }}>{initials}</span>;
}

/** Last results as lettered squares, oldest first; the letter carries the meaning, colour only supports it. */
export function FormGuide({ form, size = "sm" }: { form: Outcome[]; size?: "sm" | "lg" }) {
  if (!form.length) return <span className="text-xs text-black/40">No games yet</span>;
  const tone = { W: "bg-[#14160f] text-white", D: "bg-black/10 text-black/70", L: "bg-white text-black/55 ring-1 ring-inset ring-black/15" };
  const word = { W: "won", D: "drew", L: "lost" };
  const box = size === "lg" ? "size-8 text-base" : "size-5 text-[11px]";
  return (
    <span className="inline-flex gap-1" aria-label={`Last ${form.length}: ${form.map((o) => word[o]).join(", ")}`}>
      {form.map((o, i) => <span key={i} aria-hidden className={`flex items-center justify-center rounded-[3px] font-[family-name:var(--font-display)] font-bold ${box} ${tone[o]}`}>{o}</span>)}
    </span>
  );
}

function Team({ side, align, won, lost }: { side: Side; align: "home" | "away"; won: boolean; lost: boolean }) {
  const name = <span className={`min-w-0 line-clamp-2 break-words ${won ? "font-semibold text-black" : lost ? "text-black/50" : "font-medium text-black/85"}`}>{side.name}</span>;
  const body = (
    <span className={`flex min-w-0 items-center gap-2.5 ${align === "home" ? "flex-row-reverse text-right" : ""}`}>
      <Crest side={side} size={26} />{name}
    </span>
  );
  return side.href ? <Link href={side.href} className="min-w-0 hover:underline">{body}</Link> : body;
}

/**
 * One fixture as a scoreboard line: home | score or kick-off | away.
 * `centre` overrides the middle (for "Bye"); `below` holds links and editor tools.
 */
export function ScoreStrip({ home, away, homeScore, awayScore, winner, kickoff, live, centre, below, highlight }: {
  home: Side; away: Side; homeScore?: number | null; awayScore?: number | null; winner?: "home" | "away" | null;
  kickoff?: Date | null; live?: boolean; centre?: ReactNode; below?: ReactNode; highlight?: boolean;
}) {
  const played = homeScore != null && awayScore != null;
  const w = winner ?? (played ? (homeScore! > awayScore! ? "home" : homeScore! < awayScore! ? "away" : null) : null);
  const mid = centre ?? (played
    ? <span className="flex items-baseline gap-1.5 tabular-nums"><span className={w === "away" ? "text-black/45" : ""}>{homeScore}</span><span className="text-black/25">–</span><span className={w === "home" ? "text-black/45" : ""}>{awayScore}</span></span>
    : kickoff
      ? <span className="flex flex-col items-center leading-none"><span className="text-[1.35rem] tabular-nums">{kickoff.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })}</span><span className="mt-1 font-sans text-[11px] font-medium text-black/50">{kickoff.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}</span></span>
      : <span className="font-sans text-xs font-medium text-black/45">Date to be set</span>);
  return (
    <div className={`relative ${highlight ? "bg-[#c9f53b]/15" : "bg-white"}`}>
      <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ background: home.accent || "#14160f" }} />
      <span aria-hidden className="absolute inset-y-0 right-0 w-1" style={{ background: away.accent || "#14160f" }} />
      <div className="grid grid-cols-[minmax(0,1fr)_5.5rem_minmax(0,1fr)] items-center gap-3 px-4 py-3 sm:gap-5 sm:px-6">
        <Team side={home} align="home" won={w === "home"} lost={w === "away"} />
        <span className="flex flex-col items-center justify-center font-[family-name:var(--font-display)] text-[1.75rem] font-bold leading-none text-black">
          {mid}
          {live && !played && <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#14160f] px-2 py-0.5 font-sans text-[10px] font-semibold text-[#c9f53b]"><span className="size-1.5 animate-pulse rounded-full bg-[#c9f53b] motion-reduce:animate-none" />Live</span>}
        </span>
        <Team side={away} align="away" won={w === "away"} lost={w === "home"} />
      </div>
      {below && <div className="border-t border-black/[0.06] px-4 py-2 text-sm sm:px-6">{below}</div>}
    </div>
  );
}
