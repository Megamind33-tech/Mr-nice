import { Suspense } from "react";
import { connection } from "next/server";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowLeftRight, Award, BadgeCheck, Coins, Heart, Lock, Radio, ShieldCheck, Shirt, Store, Users } from "lucide-react";
import { sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { BRAND } from "@/lib/brand";
import { PlayerTile } from "@/components/player-tile";
import { getLeaderboard } from "@/lib/data";
import { getLiveFeed, money } from "@/lib/site-data";
import { currentEdition } from "@/lib/awards-server";
import { STAGE_LABEL } from "@/lib/awards";
import { MkHeader, MkFooter } from "@/components/marketing";
import { Doors } from "@/components/doors";

import team from "../../public/img/team.jpg";
import girl from "../../public/img/girl-ball.jpg";
import womens from "../../public/img/womens-match.jpg";
import fans from "../../public/img/crowd-10463656.jpg";
import dust from "../../public/img/dust-pitch.jpg";
import stadium from "../../public/img/scene/match-eswatini.jpg";
import netball from "../../public/img/sports/netball.jpg";
import basketball from "../../public/img/sports/basketball.jpg";
import rugby from "../../public/img/sports/rugby.jpg";
import volleyball from "../../public/img/sports/volleyball.jpg";

/** The sports GSN runs competitions for today (see SPORT_PROFILES). Only these are named, so nothing is promised that isn't built. */
const SPORTS = [
  { name: "Football", img: stadium, pos: "50% 40%" },
  { name: "Netball", img: netball, pos: "50% 35%" },
  { name: "Basketball", img: basketball, pos: "50% 50%" },
  { name: "Rugby", img: rugby, pos: "50% 50%" },
  { name: "Volleyball", img: volleyball, pos: "50% 30%" },
] as const;
import stands from "../../public/img/scene/fan-shirt.jpg";

const Mk = ({ children }: { children: React.ReactNode }) => <span className="mk-mark">{children}</span>;

/**
 * The home page has one job: turn a visitor into a member of the network. Everyone picks the door that fits them
 * and joins free in one step. Every number shown is live; nothing is a placeholder.
 */


export default function Home() {
  return (
    <main className="mk bg-white text-black">
      <MkHeader />

      {/* HERO: every sport, and what a club gets the moment it joins */}
      <section className="relative isolate overflow-hidden bg-[#06101f] text-white">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_15%_20%,rgba(27,138,58,.28),transparent_55%),radial-gradient(ellipse_at_90%_90%,rgba(20,45,110,.55),transparent_60%)]" />
        <div className="mx-auto grid max-w-[90rem] items-center gap-12 px-5 pb-14 pt-14 md:pt-20 lg:grid-cols-[1.05fr_1fr] lg:pb-20">
          <div>
            <p className="flex flex-wrap gap-2" aria-label="Sports on GSN">{SPORTS.map((x) => <span key={x.name} className="rounded-full border border-white/20 px-3 py-1 text-sm font-medium text-white/85">{x.name}</span>)}</p>
            <h1 className="mk-h mt-7 text-5xl sm:text-7xl md:text-[5.5rem]">Every sport. <span className="text-[#5fd17a]">One network.</span></h1>
            <p className="mt-6 max-w-xl text-lg text-white/75 md:text-xl">{BRAND.fullName} gives clubs, leagues and associations their website, shop, tickets, live streams, memberships and payouts in one place, and gives their fans and players a home. Start free today.</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/register" className="inline-flex min-h-14 items-center gap-3 rounded-xl bg-[#c9f53b] px-8 text-lg font-semibold text-black hover:bg-white">Put your club on {BRAND.name}, free <ArrowRight className="size-5" aria-hidden /></Link>
              <Link href="/signup?next=/me" className="inline-flex min-h-14 items-center gap-2 rounded-xl border border-white/30 px-7 text-lg font-medium hover:border-white hover:bg-white/10"><Heart className="size-5" aria-hidden />Join as a fan</Link>
            </div>
            <p className="mt-4 text-sm text-white/55">No card needed. Run a league or association? <Link href="/organisers/register" className="font-semibold text-white underline">Register as an organiser</Link></p>
            <Suspense fallback={<div className="mt-10 h-16" />}><Pulse /></Suspense>
          </div>
          <ul className="grid h-[26rem] grid-cols-6 grid-rows-2 gap-3 sm:h-[32rem]" aria-label="Sports on the network">
            {SPORTS.map((x, i) => (
              <li key={x.name} className={`relative overflow-hidden rounded-2xl ${["col-span-4","col-span-2","col-span-2","col-span-2","col-span-2"][i]} ${i === 0 ? "" : ""}`}>
                <Image src={x.img} alt={`${x.name} on ${BRAND.name}`} fill priority={i < 2} sizes="(min-width:1024px) 30vw, 60vw" className="object-cover" style={{ objectPosition: x.pos }} />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3 pt-10 text-sm font-semibold">{x.name}</span>
              </li>))}
          </ul>
        </div>
        <div className="border-t border-white/10 bg-black/25">
          <ul className="mx-auto grid max-w-[90rem] gap-3 px-5 py-5 md:grid-cols-3" aria-label="Inside the network">
            {[
              { i: Shirt, t: "Official replica kits", b: "Clubs sell their own shirts and merchandise.", href: "#shop", tag: "Open to all" },
              { i: Store, t: "Marketplace", b: "Gear, coaching and services for every sport.", href: "/market", tag: "Members" },
              { i: ArrowLeftRight, t: "Transfer market", b: "Offers between clubs, with the player's consent.", href: "/transfers", tag: "Members" },
            ].map(({ i: Icon, t, b, href, tag }) => (
              <li key={t}><Link href={href} className="group flex items-center gap-4 rounded-2xl p-3 transition hover:bg-white/5">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 text-[#c9f53b]"><Icon className="size-5" aria-hidden /></span>
                <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2 font-semibold">{t}
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${tag === "Members" ? "bg-white/10 text-white/80" : "bg-[#c9f53b]/15 text-[#c9f53b]"}`}>{tag === "Members" && <Lock className="size-3" aria-hidden />}{tag}</span></span>
                  <span className="block text-sm text-white/60">{b}</span></span>
              </Link></li>))}
          </ul>
        </div>
      </section>

      {/* THE DOORS: pick who you are and join in one step */}
      <section id="join" className="mx-auto max-w-[90rem] scroll-mt-20 px-5 py-16">
        <h2 className="mk-h text-4xl md:text-5xl">Who are you <Mk>on GSN</Mk>?</h2>
        <Doors />
        <p className="mt-4 text-sm text-black/50">Already a member? <Link href="/login" className="font-semibold text-black underline">Sign in</Link></p>
      </section>

      <Suspense fallback={null}><AwardsBand /></Suspense>
      <Suspense fallback={null}><LiveNow /></Suspense>

      {/* REPLICA KITS: the club shops */}
      <section id="shop" className="px-4 pb-6"><div className="relative isolate mx-auto grid max-w-[90rem] items-center gap-10 overflow-hidden rounded-[2rem] bg-[#0d1210] p-8 text-white md:p-14 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <Shirt className="size-8 text-[#c9f53b]" aria-hidden />
          <h2 className="mk-h mt-5 text-5xl md:text-6xl">Wear the <span className="mk-lime">real</span> shirt</h2>
          <p className="mt-5 max-w-lg text-lg text-white/70">Official replica kits for every sport, sold by the clubs themselves in their own shops on {BRAND.name}. Every shirt you buy pays the club, and a player&apos;s own shirt pays the player too.</p>
          <Link href="/clubs" className="mt-9 inline-flex min-h-14 items-center gap-3 rounded-xl bg-[#c9f53b] px-7 text-lg font-semibold text-black hover:bg-white">Find your club&apos;s shop <ArrowRight className="size-5" aria-hidden /></Link>
        </div>
        <Suspense fallback={<div className="aspect-[4/3]" />}><Kits /></Suspense>
      </div></section>

      {/* MEMBERS ONLY: marketplace and transfer market */}
      <section className="mx-auto grid max-w-[90rem] gap-4 px-5 py-16 lg:grid-cols-2">
        {[
          { i: Store, t: "The marketplace", b: "Buy and sell boots and kit, book coaches, physios, video analysts and kit makers. Clubs on GSN get member discounts.", next: "/market", cta: "Open the marketplace" },
          { i: ArrowLeftRight, t: "The transfer market", b: "Clubs make offers and counter-offers in the open, and nothing moves without the player saying yes. Free agents are listed for clubs to find.", next: "/transfers", cta: "Open the transfer market" },
        ].map(({ i: Icon, t, b, next, cta }) => (
          <article key={t} className="flex flex-col rounded-[2rem] border border-black/10 p-8 md:p-10">
            <div className="flex items-center justify-between"><Icon className="size-8" aria-hidden /><span className="inline-flex items-center gap-1.5 rounded-full bg-black px-3 py-1 text-sm font-semibold text-white"><Lock className="size-3.5" aria-hidden />Members only</span></div>
            <h2 className="mk-h mt-6 text-4xl">{t}</h2>
            <p className="mt-4 max-w-lg flex-1 text-[17px] text-black/60">{b}</p>
            <div className="mt-8 flex flex-wrap items-center gap-4"><Link href={`/signup?next=${next}`} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-black px-6 font-semibold text-white hover:bg-[#c9f53b] hover:text-black">Join free to open it <ArrowRight className="size-4" aria-hidden /></Link>
              <Link href={next} className="font-semibold underline">{cta}</Link></div>
          </article>))}
      </section>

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
        <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem]"><Image src={girl} alt="A young player" fill sizes="(min-width:1024px) 45vw, 100vw" className="object-cover object-[50%_35%]" /></div>
      </section>

      <Suspense fallback={null}><TopPlayers /></Suspense>

      {/* CLUBS */}
      <section id="clubs" className="mx-auto grid max-w-[90rem] items-center gap-10 px-5 py-20 lg:grid-cols-2 lg:gap-16">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] lg:order-1"><Image src={team} alt="A team posing on their pitch" fill sizes="(min-width:1024px) 45vw, 100vw" className="object-cover object-[50%_40%]" /></div>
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
          <Link href="/join" className="mt-10 inline-flex items-center gap-3 rounded-xl bg-[#c9f53b] px-9 py-4 text-lg font-medium text-black hover:bg-white">Choose how you join <ArrowRight className="size-5" aria-hidden /></Link>
        </div>
      </section>

      <MkFooter />

      {/* Phone: the join action is always one tap away */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-white/95 p-3 backdrop-blur sm:hidden">
        <Link href="/join" className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#c9f53b] text-base font-semibold text-black">Join {BRAND.name} free <ArrowRight className="size-4" aria-hidden /></Link>
      </div>
      <div className="h-20 sm:hidden" aria-hidden />
    </main>
  );
}

/** Live figures from the network. A figure is shown only once it reaches 25, so the hero never shows a small number; nothing is made up. */
async function Pulse() {
  await connection();
  const db = await getDb();
  const r = await db.execute(sql`select (select count(*) from ${S.clubs} where ${S.clubs.suspended} = false and ${S.clubs.isExample} = false)::int as clubs,
    (select count(*) from ${S.players} where ${S.players.userId} is not null)::int as players,
    (select count(*) from ${S.matches} where ${S.matches.status} = 'confirmed' and ${S.matches.clubId} not in (select ${S.clubs.id} from ${S.clubs} where ${S.clubs.isExample}))::int as matches,
    (select count(*) from ${S.clubMembers} where ${S.clubMembers.status} = 'active')::int as members`);
  const row = ((Array.isArray(r) ? r : (r as unknown as { rows: unknown[] }).rows) as Record<string, number>[])[0] ?? {};
  const items = ([["clubs", "clubs"], ["players", "players with profiles"], ["members", "club members"], ["matches", "confirmed results"]] as const).filter(([k]) => Number(row[k]) >= 25);
  if (!items.length) return null;
  return (
    <dl className="mt-10 flex flex-wrap gap-x-10 gap-y-4 border-t border-white/15 pt-6" aria-label="The network today">
      {items.map(([k, label]) => <div key={k} className="flex flex-col-reverse"><dt className="text-sm text-white/55">{label}</dt><dd className="mk-h text-3xl tabular-nums">{Number(row[k]).toLocaleString("en-US")}</dd></div>)}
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

/** Real shirts from club shops, once clubs have added photos. Until then, the stands. */
async function Kits() {
  await connection();
  const db = await getDb();
  const kits = await db.select({ id: S.products.id, name: S.products.name, price: S.products.priceCents, img: S.products.imageKey, club: S.clubs.name, slug: S.clubs.slug, currency: S.clubs.currency })
    .from(S.products).innerJoin(S.clubs, sql`${S.clubs.id} = ${S.products.clubId}`)
    .where(sql`${S.products.active} and ${S.products.imageKey} is not null and ${S.clubs.suspended} = false`).orderBy(sql`${S.products.createdAt} desc`).limit(4);
  if (kits.length < 2) return <div className="relative aspect-[4/3] overflow-hidden rounded-[1.5rem]"><Image src={stands} alt="Fans in a stadium" fill sizes="(min-width:1024px) 45vw, 100vw" className="object-cover" /></div>;
  return (
    <ul className="grid grid-cols-2 gap-3">{kits.map((k) => (
      <li key={k.id}><Link href={`/clubs/${k.slug}/shop/${k.id}`} className="group block overflow-hidden rounded-2xl bg-white text-black">
        <span className="relative block aspect-square bg-[#f4f5ef]"><Image src={`/media/${k.img}`} alt={k.name} fill sizes="(min-width:1024px) 22vw, 45vw" className="object-cover transition group-hover:scale-[1.03]" /></span>
        <span className="block p-4"><span className="block text-sm text-black/55">{k.club}</span><span className="block truncate font-semibold">{k.name}</span><span className="text-sm font-semibold">{money(k.price, k.currency)}</span></span>
      </Link></li>))}</ul>
  );
}
