"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toggleClubFollow, togglePlayerFollow } from "@/app/actions/clips";
import { btnGhost, btnPrimary } from "./ui";

/** Follow or unfollow a club or player, then refresh the page. */
export function FollowToggle({ kind, id, name, following }: { kind: "club" | "player"; id: string; name: string; following: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} aria-label={`${following ? "Unfollow" : "Follow"} ${name}`} className={following ? btnGhost : btnPrimary}
      onClick={() => start(async () => { await (kind === "club" ? toggleClubFollow(id) : togglePlayerFollow(id)); router.refresh(); })}>
      {pending ? "..." : following ? "Following" : "Follow"}
    </button>
  );
}

type Clip = { id: string; caption: string; poster: string | null; clubName: string; views: number; likes: number };

/** A row of vertical clip cards that open in the feed. */
export function ClipRow({ clips }: { clips: Clip[] }) {
  return (
    <ul className="flex gap-3 overflow-x-auto pb-1">{clips.map((c) => (
      <li key={c.id} className="w-36 shrink-0">
        <Link href={`/feed?c=${c.id}`} className="block overflow-hidden rounded-lg bg-[#14160f] text-white hover:opacity-90">
          <div className="flex aspect-[9/16] items-end bg-cover bg-center p-2.5" style={c.poster ? { backgroundImage: `linear-gradient(to top, rgba(0,0,0,.85), transparent 60%), url(/media/${c.poster})` } : undefined}>
            <span className="line-clamp-3 text-xs font-semibold">{c.caption}</span></div></Link>
        <p className="mt-1 truncate text-xs text-black/55">{c.clubName} · {Intl.NumberFormat("en", { notation: "compact" }).format(c.views)} views</p>
      </li>))}</ul>
  );
}
