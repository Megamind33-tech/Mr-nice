import Link from "next/link";
import { ArrowRight, Building2, Heart, Megaphone, Trophy, UserRound } from "lucide-react";

/** The ways into GSN, one per kind of member. Shown on the home page and on /join. */
export const DOORS = [
  { who: "I run a club", get: "A free website with a shop, tickets, memberships, live streams and payouts. Live today.", href: "/register", cta: "Register your club", icon: Building2 },
  { who: "I run a league", get: "Seasons, leagues and cups in any sport, with fixtures, officials and official results.", href: "/organisers/register", cta: "Register as an organiser", icon: Trophy },
  { who: "I'm a fan", get: "Join your club's Stand, vote in the GSN Awards, watch clips and back players.", href: "/signup?next=/me", cta: "Join as a fan", icon: Heart },
  { who: "I play", get: "No club needed. Build your football profile, find a team and get seen.", href: "/join/player", cta: "Create my player profile", icon: UserRound },
  { who: "I run a community or amateur team", get: "Free for community, amateur, university and academy teams. Publish trials and find players.", href: "/join/team", cta: "Register your team", icon: Building2 },
  { who: "I'm a brand", get: "Sponsor clubs, players and competitions, with proof of what your money did.", href: "/brands/register", cta: "Register your brand", icon: Megaphone },
] as const;

export function Doors() {
  return (
    <ul className="mt-10 border-b border-black/10">
      {DOORS.map((d) => { const Icon = d.icon; return (
        <li key={d.who}>
          <Link href={d.href} className="group grid items-center gap-3 border-t border-black/10 py-6 transition hover:bg-[#f2efe8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black md:grid-cols-[3rem_1fr_1.4fr_auto] md:gap-8 md:px-3">
            <Icon className="size-7" aria-hidden />
            <span className="mk-h text-3xl">{d.who}</span>
            <span className="text-[15px] text-black/60">{d.get}</span>
            <span className="inline-flex items-center gap-2 font-semibold">{d.cta}<ArrowRight className="size-4 transition group-hover:translate-x-1" aria-hidden /></span>
          </Link></li>); })}
    </ul>
  );
}
