"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { togglePlayerFollow } from "@/app/actions/clips";

/** Follow a player (any signed-in account). */
export function FollowPlayerButton({ playerId, following, count, signedIn }: { playerId: string; following: boolean; count: number; signedIn: boolean }) {
  const [on, setOn] = useState(following);
  const [n, setN] = useState(count);
  const [pending, start] = useTransition();
  if (!signedIn) return <Link href={`/signup?next=/players/${playerId}`} className="mk-h rounded-xl bg-[#c9f53b] px-5 py-2.5 text-lg text-black hover:bg-white">Follow · {n}</Link>;
  return (
    <button type="button" disabled={pending} aria-pressed={on} onClick={() => start(async () => { setOn(!on); setN((x) => x + (on ? -1 : 1)); const r = await togglePlayerFollow(playerId); if (r !== null) setOn(r); })}
      className={on ? "mk-h rounded-xl border border-current px-5 py-2.5 text-lg" : "mk-h rounded-xl bg-[#c9f53b] px-5 py-2.5 text-lg text-black hover:bg-white"}>
      {on ? "Following" : "Follow"} · {n}
    </button>
  );
}
