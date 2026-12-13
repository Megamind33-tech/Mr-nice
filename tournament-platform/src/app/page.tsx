import { Suspense } from "react";
import { connection } from "next/server";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Award, BadgeCheck, Building2, Coins, Heart, Megaphone, Radio, ShieldCheck, Trophy, UserRound, Users } from "lucide-react";
import { sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { BRAND } from "@/lib/brand";
import { PlayerTile } from "@/components/player-tile";
import { getLeaderboard } from "@/lib/data";
import { getLiveFeed } from "@/lib/site-data";
import { currentEdition } from "@/lib/awards-server";
import { STAGE_LABEL } from "@/lib/awards";
import { MkHeader, MkFooter } from "@/components/marketing";

import team from "../../public/img/team.jpg";
import girl from "../../public/img/girl-ball.jpg";
import womens from "../../public/img/womens-match.jpg";
import fans from "../../public/img/crowd-10463656.jpg";
import dust from "../../public/img/dust-pitch.jpg";

const Mk = ({ children }: { children: React.ReactNode }) => <span className="mk-mark">{children}</span>;

/**
 * The home page has one job: turn a visitor into a member of the network. Everyone picks the door that fits them
 * and joins free in one step. Every number shown is live; nothing is a placeholder.
 */
const DOORS = [
  { who: "I'm a fan", get: "Join your club's Stand, vote in the GSN Awards, watch clips and back players.", href: "/signup?next=/me", cta: "Join as a fan", icon: Heart },
  { who: "I play", get: "Claim your profile, build a channel with video proof and get seen by clubs.", href: "/signup?next=/player", cta: "Join as a player", icon: UserRound },
  { who: "I run a club", get: "A free website with a shop, tickets, memberships and payouts. Live today.", href: "/register", cta: "Register your club", icon: Building2 },
  { who: "I organise competitions", get: "Seasons, leagues, cups, fixtures and official results for your association.", href: "/organisers/register", cta: "Register as an organiser", icon: Trophy },
  { who: "I'm a brand", get: "Sponsor clubs, players and competitions, with proof of what your money did.", href: "/brands/register", cta: "Register your brand", icon: Megaphone },
] as const;

export default function Home() {
  return (
    <main className="mk bg-white text-black">
      <MkHeader />

      {/* HERO: the network, and the five doors into it */}
      <section id="join" className="mx-auto max-w-[90rem] scroll-mt-20 px-5 pb-16 pt-14 md:pt-20">
        <div className="grid items-end gap-8 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <h1 className="mk-h text-5xl sm:text-7xl md:text-[5.5rem]">Football&apos;s home, for <Mk>everyone</Mk> in it</h1>
            <p className="mt-6 max-w-2xl text-lg text-black/60 md:text-xl">{BRAND.name} connects fans, players, clubs, organisers and brands in one network. Fans keep their clubs alive, players get seen, clubs get paid. Joining is free, with no card needed.</p>
          </div>
          <Suspense fallback={<div className="h-24" />}><Pulse /></Suspense>
        </div>

        <h2 className="sr-only">Choose how you join</h2>
        <ul className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {DOORS.map((d, i) => { const Icon = d.icon; return (
            <li key={d.who}>
              <Link href={d.href} className={`group flex h-full flex-col rounded-[1.5rem] p-6 transition focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black ${i === 0 ? "bg-black text-white" : "bg-[#f4f5ef] hover:bg-[#ebeee2]"}`}>
                <Icon className={`size-7 ${i === 0 ? "text-[#c9f53b]" : ""}`} aria-hidden />
                <span className="mk-h mt-6 text-3xl">{d.who}</span>
                <span className={`mt-3 flex-1 text-[15px] ${i === 0 ? "text-white/70" : "text-black/60"}`}>{d.get}</span>
                <span className={`mt-6 inline-flex items-center gap-2 font-semibold ${i === 0 ? "text-[#c9f53b]" : ""}`}>{d.cta}<ArrowRight className="size-4 transition group-hover:translate-x-1" aria-hidden /></span>
              </Link></li>); })}
        </ul>
        <p className="mt-4 text-sm text-black/50">Already a member? <Link href="/login" className="font-semibold text-black underline">Sign in</Link></p>
      </section>

      <Suspense fallback={null}><AwardsBand /></Suspense>
      <Suspense fallback={null}><LiveNow /></Suspense>

      {/* FANS: the reason to join first */}
      <section id="fans" className="px-4"><div className="mx-auto grid max-w-[90rem] gap-10 rounded-[2rem] bg-black p-8 text-white md:p-14 lg:grid-cols-2">
        <div>
          <h2 className="mk-h text-5xl md:text-6xl">Fans at the <span className="mk-lime">top</span> of the game</h2>
          <p className="mt-6 max-w-lg text-lg text-white/65">Clubs survive when their fans stand behind them. On {BRAND.name} you don&apos;t just watch: you belong, you decide and you see where your money goes.</p>
          <Link href="/signup?next=/me" className="mt-10 inline-flex items-center gap-3 rounded-xl bg-[#c9f53b] px-7 py-4 text-lg font-medium text-black hover:bg-white">Join as a fan, free <ArrowRight className="size-5" aria-hidden /></Link>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {[
            { i: Users, t: "Join your club's Stand", b: "Get a member number that's yours for good. The first members are listed as founders." },
            { i: BadgeCheck, t: "Vote on what fans decide", b: "Kits, songs, the club's charity, which project to fund next. Never who plays: that stays with the coaches." },
            { i: Award, t: "Nominate and vote in the GSN Awards", b: "Players, clubs and moments of the year, chosen by fans with a jury." },
            { i: Coins, t: "Pay with Grands", b: "Top up once, then pay for clips, passes and support with no payment fee and 5% off." },
          ].map(({ i: Icon, t, b }) => <li key={t} className="rounded-2xl bg-white/5 p-5"><Icon className="size-6 text-[#c9f53b]" aria-hidden /><h3 className="mt-4 text-lg font-semibold">{t}</h3><p className="mt-2 text-sm text-white/60">{b}</p></li>)}
        </ul>
      </div></section>

      {/* PLAYERS */}
      <section id="players" className="mx-auto grid max-w-[90rem] items-center gap-10 px-5 py-20 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2 className="mk-h text-5xl md:text-6xl">Get <Mk>seen</Mk>. Get signed. Get paid.</h2>
          <p className="mt-6 max-w-lg text-lg text-black/60">Claim your profile, post your clips and let results with video do the talking. Clubs find you, fans follow you, and bonuses reach you directly.</p>
          <ul className="mt-8 grid max-w-xl gap-3 text-[15px]">
            {["A profile and channel, ranked by confirmed results", "Clubs approach free agents directly, with your consent", "Bonuses and fan support paid out to you", "Under-18s stay protected: guardian consent before anything goes public"].map((x) => <li key={x} className="flex gap-3"><BadgeCheck className="mt-0.5 size-5 shrink-0" aria-hidden />{x}</li>)}
          </ul>
          <Link href="/signup?next=/player" className="mt-10 inline-flex items-center gap-3 rounded-xl bg-black px-7 py-4 text-lg font-medium text-white hover:bg-[#c9f53b] hover:text-black">Join as a player <ArrowRight className="size-5" aria-hidden /></Link>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem]"><Image src={girl} alt="A young player with a football" fill sizes="(min-width:1024px) 45vw, 100vw" className="object-cover object-[50%_35%]" /></div>
      </section>

      <Suspense fallback={null}><TopPlayers /></Suspense>

      {/* CLUBS */}
      <section id="clubs" className="mx-auto grid max-w-[90rem] items-center gap-10 px-5 py-20 lg:grid-cols-2 lg:gap-16">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] lg:order-1"><Image src={team} alt="A football team posing on a pitch" fill sizes="(min-width:1024px) 45vw, 100vw" className="object-cover object-[50%_40%]" /></div>
        <div className="lg:order-2">
          <h2 className="mk-h text-5xl md:text-6xl">Your club, <Mk>funded by its fans</Mk></h2>
          <p className="mt-6 max-w-lg text-lg text-black/60">Register and your club website is live straight away. Sell kits and tickets, run memberships and campaigns, stream matches, and get paid out through {BRAND.name}.</p>
          <ul className="mt-8 grid max-w-xl gap-3 text-[15px]">
            {["Free website with shop, tickets and donations", "The Stand: memberships, founders' wall and members' votes", "Campaigns where money is released on proof", "Squad, results, live matches and payouts in one place"].map((x) => <li key={x} className="flex gap-3"><BadgeCheck className="mt-0.5 size-5 shrink-0" aria-hidden />{x}</li>)}
          </ul>
          <Link href="/register" className="mt-10 inline-flex items-center gap-3 rounded-xl bg-[#c9f53b] px-7 py-4 text-lg font-medium hover:bg-black hover:text-white">Register your club free <ArrowRight className="size-5" aria-hidden /></Link>
        </div>
      </section>

      {/* ORGANISERS AND BRANDS */}
      <section className="mx-auto grid max-w-[90rem] gap-4 px-5 pb-20 lg:grid-cols-2">
        {[
          { img: dust, t: "Organisers and associations", b: "Seasons, leagues and cups with fixtures, officials and official results that feed club and player ratings.", href: "/organisers/register", cta: "Register as an organiser" },
          { img: womens, t: "Brands and sponsors", b: "Back clubs, players and competitions. See every activation and what your money paid for.", href: "/brands/register", cta: "Register your brand" },
        ].map((x) => (
          <article key={x.t} className="relative isolate overflow-hidden rounded-[2rem] p-8 text-white md:p-12">
            <Image src={x.img} alt="" fill sizes="(min-width:1024px) 45vw, 100vw" className="-z-20 object-cover" /><div className="absolute inset-0 -z-10 bg-black/70" />
            <h2 className="mk-h text-4xl md:text-5xl">{x.t}</h2><p className="mt-4 max-w-md text-white/75">{x.b}</p>
            <Link href={x.href} className="mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 font-medium text-black hover:bg-[#c9f53b]">{x.cta}<ArrowRight className="size-4" aria-hidden /></Link>
          </article>))}
      </section>

      {/* TRUST */}
      <section className="mx-auto max-w-[90rem] px-5 pb-20">
        <h2 className="mk-h text-4xl md:text-5xl">Built so fans can <Mk>trust it</Mk></h2>
        <ul className="mt-8 grid gap-3 md:grid-cols-3">
          {[
            ["Money you can follow", "Payments count only when the provider confirms them. Campaign money is released on proof, and every receipt is kept."],
            ["No betting, no tokens", "Grands have a fixed price and can't be traded. Predictions never carry money. Nothing here is a gamble."],
            ["Young players protected", "Under-18s need guardian consent before their profile or video goes public, and fans can't message them directly."],
          ].map(([t, b]) => <li key={t} className="rounded-2xl bg-[#f4f5ef] p-6"><ShieldCheck className="size-6" aria-hidden /><h3 className="mt-4 text-lg font-semibold">{t}</h3><p className="mt-2 text-[15px] text-black/60">{b}</p></li>)}
        </ul>
      </section>

      {/* LAST CALL */}
      <section className="relative isolate mx-4 mb-4 overflow-hidden rounded-[2rem]">
        <Image src={fans} alt="" fill sizes="100vw" className="-z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-black/75" />
        <div className="mx-auto max-w-4xl px-5 py-24 text-center text-white">
          <h2 className="mk-h text-5xl md:text-7xl">Take your <span className="mk-lime">place</span></h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-white/75">Free to join, whoever you are in the game. Pick your door and you&apos;re in.</p>
          <Link href="#join" className="mt-10 inline-flex items-center gap-3 rounded-xl bg-[#c9f53b] px-9 py-4 text-lg font-medium text-black hover:bg-white">Choose how you join <ArrowRight className="size-5" aria-hidden /></Link>
        </div>
      </section>

      <MkFooter />

      {/* Phone: the join action is always one tap away */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-white/95 p-3 backdrop-blur sm:hidden">
        <Link href="#join" className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#c9f53b] text-base font-semibold text-black">Join {BRAND.name} free <ArrowRight className="size-4" aria-hidden /></Link>
      </div>
      <div className="h-20 sm:hidden" aria-hidden />
    </main>
  );
}

/** Live figures from the network. A figure is shown only once it is above zero: no made-up numbers. */
async function Pulse() {
  await connection();
  const db = await getDb();
  const r = await db.execute(sql`select (select count(*) from ${S.clubs} where ${S.clubs.suspended} = false)::int as clubs,
    (select count(*) from ${S.players} where ${S.players.userId} is not null)::int as players,
    (select count(*) from ${S.matches} where ${S.matches.status} = 'confirmed')::int as matches,
    (select count(*) from ${S.clubMembers} where ${S.clubMembers.status} = 'active')::int as members`);
  const row = ((Array.isArray(r) ? r : (r as unknown as { rows: unknown[] }).rows) as Record<string, number>[])[0] ?? {};
  const items = ([["clubs", "clubs"], ["players", "players with profiles"], ["members", "club members"], ["matches", "confirmed results"]] as const).filter(([k]) => Number(row[k]) > 0);
  if (!items.length) return null;
  return (
    <dl className="grid grid-cols-2 gap-x-8 gap-y-5" aria-label="The network today">
      {items.map(([k, label]) => <div key={k}><dt className="text-sm text-black/50">{label}</dt><dd className="mk-h text-4xl tabular-nums">{Number(row[k]).toLocaleString("en-US")}</dd></div>)}
    </dl>
  );
}

/** Shown only while the GSN Awards are taking nominations or votes, or have just announced winners. */
async function AwardsBand() {
  await connection();
  const e = await currentEdition();
  if (!e || !["nominations", "voting", "results"].includes(e.stage)) return null;
  const cta = e.stage === "nominations" ? "Nominate now" : e.stage === "voting" ? "Vote now" : "See the winners";
  return (
    <section className="px-4 pb-6"><div className="mx-auto flex max-w-[90rem] flex-wrap items-center justify-between gap-6 rounded-[2rem] p-8 md:p-10" style={{ background: "#0b3a2c", color: "#f4efe2" }}>
      <div><p className="font-semibold" style={{ color: "#d9ad4a" }}>{STAGE_LABEL[e.stage]}</p><h2 className="mk-h mt-1 text-4xl md:text-5xl">{e.name}</h2></div>
      <Link href={`/awards/${e.slug}`} className="inline-flex min-h-12 items-center gap-2 px-6 text-lg font-bold" style={{ background: "#d9ad4a", color: "#072a20" }}>{cta}<ArrowRight className="size-5" aria-hidden /></Link>
    </div></section>
  );
}

async function LiveNow() {
  await connection();
  const live = await getLiveFeed("live", 4);
  if (!live.length) return null;
  return (
    <section className="mx-auto max-w-[90rem] px-5 pb-16" aria-labelledby="live-now">
      <h2 id="live-now" className="mk-h flex items-center gap-3 text-3xl"><Radio className="size-6 text-red-600" aria-hidden />Live now</h2>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{live.map(({ m, clubName, clubSlug }) => (
        <li key={m.id}><Link href={`/clubs/${clubSlug}/live`} className="block rounded-2xl bg-[#f4f5ef] p-5 hover:bg-[#ebeee2]"><span className="text-sm text-black/50">{clubName}</span><span className="mt-1 block font-semibold">{m.title}</span><span className="text-sm text-black/60">v {m.opponent}</span></Link></li>))}</ul>
    </section>
  );
}

async function TopPlayers() {
  await connection();
  const top = (await getLeaderboard({ limit: 4 })).filter((p) => p.points > 0);
  if (!top.length) return null;
  return (
    <section className="px-4 pb-6"><div className="mx-auto max-w-[90rem] rounded-[2rem] bg-black p-8 text-white md:p-14">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><h2 className="mk-h text-4xl md:text-5xl">Top players <span className="mk-lime">right now</span></h2><Link href="/players" className="font-semibold text-[#c9f53b] underline">See every player</Link></div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{top.map((p, i) => <PlayerTile key={p.id} p={p} rank={i + 1} />)}</div>
    </div></section>
  );
}
