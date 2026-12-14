import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getUser } from "@/lib/auth";
import { unreadCount } from "@/lib/notify";
import { logout } from "@/app/actions/auth";
import { ArrowRight, ArrowUpRight, Bell, ChevronDown, LogOut, User } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

import Image from "next/image";
import logoOnDark from "../../public/brand/gsn-logo-on-dark.png";

export const LIME = "#c9f53b";

/** The GSN logo (Global Sports Network). Every place it is drawn has a dark background, so the white-lettered version is used. */
export function MkLogo({ className }: { className?: string }) {
  return <Image src={logoOnDark} alt={`${BRAND.name}: ${BRAND.fullName}`} priority className={cn("h-11 w-auto", className)} />;
}

type Item = { t: string; d: string; href: string };
const MENUS: { label: string; items: Item[] }[] = [
  { label: "Products", items: [
    { t: "For clubs", d: "Website, shop, tickets, memberships and payouts", href: "/for/clubs" },
    { t: "For leagues and associations", d: "Seasons, fixtures, officials and results", href: "/for/organisers" },
    { t: "For fans", d: "Watch, belong and have a say", href: "/for/fans" },
    { t: "For players", d: "A profile backed by results and video", href: "/for/players" },
    { t: "For brands", d: "Sponsor clubs, players and competitions", href: "/for/brands" },
    { t: "Transfer market", d: "Members: offers, counter-offers and player consent", href: "/transfers" },
    { t: "Marketplace", d: "Members: merch, services and second-hand gear", href: "/market" },
    { t: "Agents and scouts", d: "Licensed agents and scouting reports", href: "/agencies/register" },
  ] },
  { label: "Competitions", items: [
    { t: "Events", d: "Fixtures, tournaments, live streams and tickets", href: "/events" },
    { t: "Tickets", d: "Match and event tickets from every club", href: "/tickets" },
    { t: "Tournaments", d: "Cups and leagues, brackets and fixtures", href: "/tournaments" },
    { t: "Match library", d: "Every result, with video", href: "/matches" },
    { t: "Club ratings", d: "Elo ranking from confirmed results", href: "/clubs" },
    { t: "Run your own", d: "Open a tournament for any level", href: "/tournaments/new" },
    { t: "For associations", d: "Seasons, leagues and cups for governing bodies", href: "/organisers/register" },
  ] },
  { label: "Community", items: [
    { t: "Clips", d: "Swipe through goals, saves and skills", href: "/feed" },
    { t: "Videos", d: "Watch matches from every club", href: "/videos" },
    { t: "Subscriptions", d: "New videos from channels you follow", href: "/subscriptions" },
    { t: "All clubs", d: "Every registered club", href: "/clubs" },
    { t: "Top players", d: "Ranked by verified results", href: "/players" },
    { t: "Live now", d: "Matches being played", href: "/live" },
    { t: "GSN Awards", d: "Nominate and vote for the year's best", href: "/awards" },
  ] },
  { label: "Company", items: [
    { t: "Pricing", d: "Free to start, Premium to grow", href: "/pricing" },
    { t: "Partners and sponsors", d: "Put your brand beside the clubs", href: "/for/brands" },
    { t: "Terms of service", d: "The rules for using GSN", href: "/terms" },
    { t: "Privacy policy", d: "What we collect and why", href: "/privacy" },
    { t: "Credits", d: "Photographers and open source", href: "/credits" },
  ] },
];

const CTA = "inline-flex items-center gap-2 rounded-xl bg-[#c9f53b] px-4 py-2.5 sm:px-5 text-[15px] font-medium text-black hover:bg-white";
function Guest() {
  return (
    <>
      <Link href="/join" className={CTA}>Join free <ArrowRight className="size-4" /></Link>
      <Link href="/login" aria-label="Sign in" className="flex size-10 items-center justify-center rounded-full bg-white text-black hover:bg-[#c9f53b]"><User className="size-5" /></Link>
    </>
  );
}
async function Auth() {
  await connection(); // per visitor: never prerendered
  const user = await getUser();
  if (!user) return <Guest />;
  const unread = await unreadCount(user.id);
  return (
    <>
      <Link href="/notifications" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} className="relative flex size-10 items-center justify-center rounded-full hover:bg-white/10"><Bell className="size-5" />{unread > 0 && <span className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-[#c9f53b] px-1 text-[11px] font-bold text-black">{unread > 99 ? "99+" : unread}</span>}</Link>
      <Link href="/dashboard" className={CTA}>Dashboard <ArrowRight className="hidden size-4 sm:block" /></Link>
      <form action={logout}><button aria-label="Sign out" className="flex size-10 items-center justify-center rounded-xl text-[15px] text-white/80 hover:text-[#c9f53b] sm:w-auto sm:px-3"><LogOut className="size-5 sm:hidden" /><span className="hidden sm:inline">Sign out</span></button></form>
    </>
  );
}

export function MkHeader() {
  return (
    <header className="mk relative z-40 bg-black text-white">
      <div className="mx-auto flex h-16 max-w-[90rem] items-center gap-4 px-5 lg:gap-8">
        <Link href="/" aria-label={`${BRAND.name} home`}><MkLogo className="h-14" /></Link>
        <nav className="hidden items-center lg:flex" aria-label="Main">
          {MENUS.map((m) => (
            <div key={m.label} className="group relative">
              <button className="flex h-16 items-center gap-1 px-4 text-[15px] hover:text-[#c9f53b] focus-visible:text-[#c9f53b]">{m.label}<ChevronDown className="size-3.5 opacity-60" /></button>
              <div className="invisible absolute left-0 top-full w-80 translate-y-1 rounded-2xl bg-white p-2 text-black opacity-0 shadow-2xl transition group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100">
                {m.items.map((i) => (
                  <Link key={i.t} href={i.href} className="block rounded-xl px-4 py-3 hover:bg-[#f4f5ef]"><span className="block text-[15px] font-semibold">{i.t}</span><span className="block text-sm text-black/55">{i.d}</span></Link>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <Suspense fallback={null}><RegionChip /></Suspense>
          <Suspense fallback={<Guest />}><Auth /></Suspense>
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto border-t border-white/10 px-3 text-sm lg:hidden" aria-label="Mobile">
        {[["Clips", "/feed"], ["Videos", "/videos"], ["Matches", "/matches"], ["Clubs", "/clubs"], ["Live", "/live"], ["Player market", "/players"], ["Tournaments", "/tournaments"], ["Marketplace", "/market"]].map(([n, h]) => <Link key={n} href={h} className="flex min-h-11 items-center whitespace-nowrap px-2 text-white/80 hover:text-white">{n}</Link>)}
      </nav>
    </header>
  );
}

/** The visitor's country and currency, linking to where they change it. */
async function RegionChip() {
  await connection();
  const { visitorRegion } = await import("@/lib/region");
  const r = await visitorRegion();
  return <Link href="/region" className="hidden h-9 items-center rounded-full px-3 text-xs text-white/75 ring-1 ring-white/20 hover:text-white sm:inline-flex" title="Country and region">{r.country || "Intl"} · {r.currency}</Link>;
}

/** Dot-matrix icon: 3x3 grid, listed cells are dark. */
export function DotIcon({ on }: { on: number[] }) {
  return (
    <span className="grid size-10 grid-cols-3 gap-1.5" aria-hidden>
      {Array.from({ length: 9 }, (_, i) => <i key={i} className={cn("size-2 rounded-full", on.includes(i) ? "bg-black" : "bg-black/15")} />)}
    </span>
  );
}

export function Feature({ icon, children }: { icon: number[]; children: React.ReactNode }) {
  return (
    <div className="flex min-h-48 flex-col justify-between rounded-2xl bg-[#f4f5ef] p-5">
      <DotIcon on={icon} />
      <p className="mt-8 text-[15px] leading-snug">{children}</p>
    </div>
  );
}

export function BtnPair({ a = "Find out more", ah = "/register", b = "Register free", bh = "/register" }: { a?: string; ah?: string; b?: string; bh?: string }) {
  return (
    <div className="mt-3 grid grid-cols-2 gap-3">
      <Link href={ah} className="flex h-28 flex-col justify-between rounded-xl bg-black p-4 text-white"><span>{a}</span><ArrowUpRight className="ml-auto size-4" /></Link>
      <Link href={bh} className="flex h-28 flex-col justify-between rounded-xl bg-[#c9f53b] p-4 text-black"><span>{b}</span><ArrowUpRight className="ml-auto size-4 rotate-90" /></Link>
    </div>
  );
}

const COLS: [string, [string, string][]][] = [
  ["For you", [["Clubs", "/for/clubs"], ["Leagues and associations", "/for/organisers"], ["Fans", "/for/fans"], ["Players", "/for/players"], ["Brands", "/for/brands"], ["Transfer market", "/transfers"], ["Marketplace", "/market"]]],
  ["Competitions", [["Events", "/events"], ["Tickets", "/tickets"], ["Tournaments", "/tournaments"], ["Match library", "/matches"], ["Club ratings", "/clubs"], ["Run a tournament", "/tournaments/new"]]],
  ["Community", [["Videos", "/videos"], ["All clubs", "/clubs"], ["Top players", "/players"], ["Live now", "/live"]]],
  ["Company", [["Pricing", "/pricing"], ["GSN Awards", "/awards"], ["Join free", "/join"], ["Sign in", "/login"], ["Terms", "/terms"], ["Privacy", "/privacy"], ["Credits", "/credits"]]],
];

export function MkFooter() {
  return (
    <footer className="mk bg-black text-white">
      <div className="mx-auto grid max-w-[90rem] gap-10 px-5 py-16 sm:grid-cols-2 lg:grid-cols-5">
        <div><MkLogo /><p className="mt-4 max-w-xs text-sm text-white/55">The digital network for clubs, leagues and federations in every sport: websites, fan revenue, live streams, sponsorship and payouts.</p></div>
        {COLS.map(([h, items]) => (
          <div key={h}><h3 className="text-sm font-semibold text-[#c9f53b]">{h}</h3>
            <ul className="mt-3 text-sm text-white/70">{items.map(([n, l]) => <li key={n}><Link href={l} className="inline-flex min-h-9 items-center hover:text-white">{n}</Link></li>)}</ul></div>
        ))}
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-white/45"><Link href="/region" className="mr-3 underline hover:text-white">Country and region</Link>© 2027 {BRAND.fullName}. <Link href="/terms" className="mx-2 underline hover:text-white">Terms</Link><Link href="/privacy" className="mr-2 underline hover:text-white">Privacy</Link><Link href="/credits" className="underline hover:text-white">Credits</Link></div>
    </footer>
  );
}
