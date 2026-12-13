import Link from "next/link";
import { ArrowRight, Building2, Heart, Megaphone, Trophy, UserRound } from "lucide-react";

/** The ways into GSN, one per kind of member. Shown on the home page and on /join. */
export const DOORS = [
  { who: "I run a club", get: "A free website with a shop, tickets, memberships, live streams and payouts. Live today.", href: "/register", cta: "Register your club", icon: Building2 },
  { who: "I run a league", get: "Seasons, leagues and cups in any sport, with fixtures, officials and official results.", href: "/organisers/register", cta: "Register as an organiser", icon: Trophy },
  { who: "I'm a fan", get: "Join your club's Stand, vote in the GSN Awards, watch clips and back players.", href: "/signup?next=/me", cta: "Join as a fan", icon: Heart },
  { who: "I play", get: "Claim your profile, build a channel with video proof and get seen by clubs.", href: "/signup?next=/player", cta: "Join as a player", icon: UserRound },
  { who: "I'm a brand", get: "Sponsor clubs, players and competitions, with proof of what your money did.", href: "/brands/register", cta: "Register your brand", icon: Megaphone },
] as const;

export function Doors() {
  return (
    <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {DOORS.map((d, i) => { const Icon = d.icon; return (
        <li key={d.who}>
          <Link href={d.href} className={`group flex h-full flex-col rounded-[1.5rem] p-6 transition focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black ${i === 0 ? "bg-black text-white" : "bg-[#f4f5ef] hover:bg-[#ebeee2]"}`}>
            <Icon className={`size-7 ${i === 0 ? "text-[#c9f53b]" : ""}`} aria-hidden />
            <span className="mk-h mt-6 text-3xl">{d.who}</span>
            <span className={`mt-3 flex-1 text-[15px] ${i === 0 ? "text-white/70" : "text-black/60"}`}>{d.get}</span>
            <span className={`mt-6 inline-flex items-center gap-2 font-semibold ${i === 0 ? "text-[#c9f53b]" : ""}`}>{d.cta}<ArrowRight className="size-4 transition group-hover:translate-x-1" aria-hidden /></span>
          </Link></li>); })}
    </ul>
  );
}
