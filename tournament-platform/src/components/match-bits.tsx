/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { BadgeCheck, PlayCircle } from "lucide-react";
import type { LibMatch } from "@/lib/library";
import { fmtDay } from "@/components/video-bits";

export function MatchRow({ m }: { m: LibMatch }) {
  const st = m.status === "confirmed" ? "Confirmed" : m.status === "disputed" ? "Disputed" : "Awaiting confirmation";
  return (
    <li className="flex items-center gap-4 p-4 hover:bg-[#f4f5ef] sm:gap-6 sm:p-5">
      <Link href={m.thumb ? `/watch/${m.thumb.id}` : `/matches/${m.id}`} className="group relative hidden aspect-video w-40 shrink-0 overflow-hidden rounded-lg bg-[#f4f5ef] sm:block lg:w-48" aria-label={m.thumb ? "Watch video" : "Match page"}>
        {m.thumb ? (m.thumb.thumbKey ? <img src={`/media/${m.thumb.thumbKey}`} alt="" loading="lazy" className="size-full object-cover" /> : <video src={`/media/${m.thumb.storageKey}#t=1`} preload="metadata" muted playsInline tabIndex={-1} aria-hidden className="pointer-events-none size-full object-cover" />)
          : <span className="flex size-full items-center justify-center text-xs font-semibold text-black/40">No video</span>}
        {m.thumb && <PlayCircle className="absolute inset-0 m-auto size-9 text-white opacity-90 drop-shadow" />}
      </Link>
      <Link href={`/matches/${m.id}`} className="min-w-0 flex-1">
        <span className="flex items-center gap-3 text-lg font-semibold sm:text-xl">
          <span className="min-w-0 truncate">{m.clubName}</span>
          <span className="mk-h shrink-0 rounded-lg bg-black px-3 py-0.5 text-xl text-white">{m.goalsFor} - {m.goalsAgainst}</span>
          <span className="min-w-0 truncate">{m.opponentClubName ?? m.opponent}</span>
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-black/60">
          <span>{fmtDay(m.playedOn)}</span>{m.competition && <span>{m.competition}</span>}{m.venue && <span>{m.venue}</span>}
          <span className="flex items-center gap-1">{m.status === "confirmed" && <BadgeCheck className="size-3.5 text-black" />}{st}</span>
          {m.videoCount > 0 && <span className="font-semibold text-black">{m.videoCount} video{m.videoCount > 1 ? "s" : ""}</span>}
        </span>
      </Link>
    </li>
  );
}
