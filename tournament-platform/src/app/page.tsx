import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Users, Apple, HeartPulse, ClipboardList, Wallet, Handshake, Dumbbell, BarChart3, ArrowRight, Check,
  Shield, Smartphone, Search, Globe, Upload, Play, BadgeCheck, ShieldCheck, Trophy, Megaphone, Lock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BRAND } from "@/lib/brand";
import { Logo } from "@/components/brand";
import { PlayerTile } from "@/components/player-tile";
import { getLeaderboard } from "@/lib/data";
import { HeroSlider, type Slide } from "@/components/hero-slider";

import hero from "../../public/img/hero-striker.jpg";
import dust from "../../public/img/dust-pitch.jpg";
import training from "../../public/img/training.jpg";
import team from "../../public/img/team.jpg";
import girl from "../../public/img/girl-ball.jpg";
import womens from "../../public/img/womens-match.jpg";
import ghana from "../../public/img/player-ghana.jpg";

/* Palette: near-black plum ground, plum panels, signal green for action, hot pink for tags. */
const slides: Slide[] = [
  { img: hero, alt: "A footballer striking the ball on a grass pitch", kicker: "Free for every club", title: "Every club counts", text: "A free website, a squad manager and a stage for your players. Register your club in minutes.", cta: "Register your club free", href: "/register", pos: "62% 40%" },
  { img: team, alt: "A football team in striped shirts posing together on a pitch", kicker: "Free club website", title: "Your club. Your website.", text: "Every club gets a professional website at no cost. Bring your own domain whenever you are ready.", cta: "See club websites", href: "#websites", pos: "50% 45%" },
  { img: womens, alt: "A women's football match with a player taking a shot", kicker: "Player market", title: "Be seen. Be signed.", text: "Post your results with video evidence and let clubs discover your best players.", cta: "Explore the market", href: "#market", pos: "50% 50%" },
];

const cards = [
  { tag: "Websites", img: team, t: "A free website for every club", d: "Live in minutes on our domain. Upgrade to your own domain when you want it.", href: "#websites" },
  { tag: "Market", img: womens, t: "Players backed by video evidence", d: "Results and match footage put your best players in front of clubs looking to sign.", href: "#market" },
  { tag: "Tournaments", img: dust, t: "From local cups to international finals", d: "Enter tournaments at your level and earn your way up.", href: "#tournaments" },
  { tag: "Team HQ", img: training, t: "Run your club like the professionals", d: "Squad, nutrition, training and finances in one free account.", href: "#teamhq" },
];

const steps = [
  { icon: ClipboardList, t: "Post the result", d: "Record every match: score, scorers, line-ups." },
  { icon: Upload, t: "Add video evidence", d: "Upload match footage so results and players can be verified." },
  { icon: BadgeCheck, t: "Get verified and ranked", d: "Confirmed results build player ratings and a public ranking." },
  { icon: Handshake, t: "Clubs discover and sign", d: "Clubs watch the footage, contact the club and agree a deal." },
];

const stages = [
  { n: "01", t: "Local cups", s: "Town and district", d: "Open to every registered club" },
  { n: "02", t: "National finals", s: "Per country", d: "Decide each national champion" },
  { n: "03", t: "Regional cup", s: "Across borders", d: "National champions meet" },
  { n: "04", t: "International cup", s: "Open entry", d: "Independent football, global stage" },
];

const tools = [
  { icon: Users, t: "Squad and player profiles" }, { icon: Apple, t: "Nutrition plans" },
  { icon: HeartPulse, t: "Fitness and injuries" }, { icon: Dumbbell, t: "Training planner" },
  { icon: ClipboardList, t: "Match reports" }, { icon: Wallet, t: "Club finances" },
  { icon: BarChart3, t: "Player rankings" }, { icon: Megaphone, t: "Club marketing page" },
];

const formation = [
  ["GK", 50, 90], ["LB", 14, 70], ["CB", 38, 74], ["CB", 62, 74], ["RB", 86, 70],
  ["CM", 28, 50], ["CM", 50, 55], ["CM", 72, 50], ["LW", 18, 24], ["ST", 50, 16], ["RW", 82, 24],
] as const;

const market = [
  { img: ghana, pos: "MID", pp: "50% 22%" },
  { img: girl, pos: "FWD", pp: "50% 30%" },
  { img: dust, pos: "WNG", pp: "50% 60%" },
  { img: training, pos: "DEF", pp: "50% 35%" },
];

const partners = [
  { t: "Title partner", d: "Name a major tournament" },
  { t: "Official partner", d: "Across every club site" },
  { t: "Nutrition partner", d: "Team HQ meal plans" },
  { t: "Payments partner", d: "Entry and transfer payments" },
  { t: "Kit partner", d: "Supply registered clubs" },
];

const cols = [
  ["Platform", ["Club websites", "Team HQ", "Player rankings", "Match reports"]],
  ["Market", ["Top players", "Post a result", "Video evidence", "Sign a player"]],
  ["Tournaments", ["Local cups", "National finals", "Regional cup", "International cup"]],
  ["Partners", ["Sponsorship", "Official partners", "Contact us"]],
] as const;

function Heading({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <div className="mb-10 text-center">
      <h2 className="display text-5xl text-white md:text-6xl">{children}</h2>
      <div className="mx-auto mt-3 h-1 w-14 bg-[#ff2d78]" />
      {sub && <p className="mx-auto mt-4 max-w-2xl text-white/65">{sub}</p>}
    </div>
  );
}

function MarketPreview() {
  return (
    <>
          <div className="mb-6 flex flex-wrap items-center gap-2">
            <span className="display mr-2 text-2xl">Top players</span>
            {["All positions", "Any age", "Highest rated", "Video verified"].map((f, k) => (
              <span key={f} className={cn("border px-3 py-1 text-sm font-semibold", k === 3 ? "border-[#00ff85] text-[#00ff85]" : "border-white/25 text-white/70")}>{f}</span>
            ))}
            <span className="ml-auto text-xs text-white/45">Layout preview. Real players appear as clubs register.</span>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {market.map((p, k) => (
              <div key={k} className="group overflow-hidden border border-white/10 bg-[#17101c] transition hover:border-[#00ff85]">
                <div className="relative h-72">
                  <Image src={p.img} alt="Football player photo, stock image used to show the market layout" fill sizes="(min-width:1024px) 300px, 50vw" className="object-cover" style={{ objectPosition: p.pp }} />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#17101c] via-transparent to-black/30" />
                  <span className="absolute inset-0 m-auto flex size-16 items-center justify-center rounded-full bg-[#00ff85] text-[#2a0a33] shadow-xl transition group-hover:scale-110"><Play className="size-7 translate-x-0.5 fill-current" /></span>
                  <span className="display absolute left-3 top-3 flex items-center gap-1 bg-[#00ff85] px-2 py-1 text-sm text-[#2a0a33]"><BadgeCheck className="size-4" />Video verified</span>
                  <div className="absolute right-3 top-3 text-right leading-none"><div className="display text-4xl text-[#00ff85]">--</div><div className="display text-sm">{p.pos}</div></div>
                </div>
                <div className="p-5">
                  <div className="display text-3xl">Player name</div>
                  <div className="text-sm text-white/60">Club name · Age -- · Position {p.pos}</div>
                  <div className="mt-4 flex gap-2">
                    <span className="display flex-1 border border-white/50 px-3 py-2 text-center text-base">Watch footage</span>
                    <span className="display flex-1 bg-[#ff2d78] px-3 py-2 text-center text-base">Contact club</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
    </>
  );
}

async function TopPlayers() {
  const top = (await getLeaderboard({ limit: 4 })).filter((p) => p.points > 0);
  if (top.length === 0) return <MarketPreview />;
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <span className="display text-2xl">Top players right now</span>
        <Link href="/players" className="display inline-flex items-center gap-1 text-lg text-[#00ff85] hover:underline">See the full market <ArrowRight className="size-4" /></Link>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{top.map((p, i) => <PlayerTile key={p.id} p={p} rank={i + 1} />)}</div>
    </>
  );
}

export default function Home() {
  return (
    <main className="bg-[#0d0710] text-white">
      {/* NAV */}
      <header className="absolute inset-x-0 top-0 z-30 border-b-2 border-[#ff2d78] bg-black/70 backdrop-blur">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-6 px-5">
          <Link href="/" aria-label={`${BRAND.name} home`}><Logo className="text-3xl" /></Link>
          <nav className="display hidden gap-6 text-lg tracking-wide lg:flex" aria-label="Main">
            {[["Club websites", "#websites"], ["Player market", "#market"], ["Tournaments", "#tournaments"], ["Team HQ", "#teamhq"], ["Membership", "#membership"], ["Partners", "#partners"]].map(([n, h]) => (
              <a key={n} href={h} className="border-b-2 border-transparent py-1 hover:border-[#00ff85]">{n}</a>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <Search className="hidden size-5 text-white/70 sm:block" aria-hidden />
            <a href="/register" className="display bg-[#00ff85] px-5 py-2.5 text-lg text-[#2a0a33] hover:bg-white">Register free</a>
          </div>
        </div>
      </header>

      <HeroSlider slides={slides} />

      <div className="bg-white py-5 text-center">
        <p className="display px-5 text-2xl text-[#2a0a33] md:text-4xl">Every club. Every player. One stage.</p>
      </div>

      {/* PLATFORM CARDS */}
      <section id="platform" className="py-20">
        <div className="mx-auto max-w-7xl px-5">
          <Heading>The platform</Heading>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((c) => (
              <article key={c.t} className="group flex flex-col overflow-hidden border-t-2 border-[#ff2d78] bg-[#17101c]">
                <div className="relative aspect-[4/3] overflow-hidden">
                  <Image src={c.img} alt="" fill sizes="(min-width:1024px) 300px, 50vw" className="object-cover transition duration-500 group-hover:scale-105" />
                  <span className="display absolute right-0 top-0 bg-[#ff2d78] px-3 py-1 text-sm tracking-wider">{c.tag}</span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="display text-2xl leading-tight">{c.t}</h3>
                  <p className="mt-3 flex-1 text-sm text-white/65">{c.d}</p>
                  <a href={c.href} className="display mt-5 w-fit border border-white/60 px-4 py-2 text-base hover:border-[#00ff85] hover:text-[#00ff85]">Read more</a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FREE CLUB WEBSITE */}
      <section id="websites" className="bg-[#17101c] py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <div className="overflow-hidden rounded-xl border border-white/15 bg-[#0d0710] shadow-2xl">
              <div className="flex items-center gap-3 border-b border-white/10 bg-black px-4 py-3">
                <span className="flex gap-1.5"><i className="size-3 rounded-full bg-[#ff5f57]" /><i className="size-3 rounded-full bg-[#febc2e]" /><i className="size-3 rounded-full bg-[#28c840]" /></span>
                <span className="flex flex-1 items-center gap-2 rounded-full bg-white/10 px-4 py-1 text-xs text-white/75"><Lock className="size-3" />yourclub.{BRAND.domain}</span>
              </div>
              <div className="relative h-72 sm:h-80">
                <Image src={team} alt="Preview of a club website hero using a team photo" fill sizes="(min-width:1024px) 640px, 100vw" className="object-cover" />
                <div className="absolute inset-0 bg-gradient-to-r from-[#0d0710] via-[#0d0710]/70 to-transparent" />
                <div className="absolute inset-x-0 top-0 flex items-center justify-between border-b-2 border-[#ff2d78] bg-black/70 px-5 py-3 text-xs">
                  <span className="display text-lg">Your Club FC</span>
                  <span className="display hidden gap-4 text-sm tracking-wide text-white/80 sm:flex"><span>News</span><span>Squad</span><span>Results</span><span>Contact</span></span>
                </div>
                <div className="absolute bottom-8 left-5">
                  <div className="display text-4xl sm:text-5xl">Your club name</div>
                  <div className="mt-1 text-sm text-white/75">Your story, squad, results and sponsors in one place.</div>
                </div>
                <span className="absolute bottom-0 right-0 bg-black/80 px-3 py-1.5 text-[11px] text-white/80">Powered by {BRAND.name}</span>
              </div>
            </div>
            <p className="mt-3 text-center text-xs text-white/50">Example address and layout. Your club photos and colours go here.</p>
          </div>
          <div>
            <span className="display bg-[#ff2d78] px-3 py-1 text-sm tracking-wider">Free website</span>
            <h2 className="display mt-4 text-5xl md:text-7xl">A website for every club. Free.</h2>
            <p className="mt-5 text-lg text-white/70">Register and your club gets a professional website straight away. Post news, show your squad and results, and let sponsors and scouts find you. No developer needed.</p>
            <ul className="mt-6 space-y-3">
              {[`Free address on ${BRAND.name}: yourclub.${BRAND.domain}`, "News, squad, fixtures and results built in", "Free advertising: your club appears across our network", "Upgrade later to your own domain and remove our branding"].map((x) => (
                <li key={x} className="flex gap-3"><Check className="mt-1 size-5 shrink-0 text-[#00ff85]" />{x}</li>
              ))}
            </ul>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              <div className="border border-white/15 p-5"><Globe className="size-6 text-[#00ff85]" /><div className="display mt-2 text-2xl">Free</div><p className="text-sm text-white/60">On our domain, with a small &ldquo;Powered by {BRAND.name}&rdquo; badge.</p></div>
              <div className="border border-[#00ff85]/50 bg-[#00ff85]/10 p-5"><Globe className="size-6 text-[#00ff85]" /><div className="display mt-2 text-2xl">Premium</div><p className="text-sm text-white/70">Your own domain, your own branding, advanced tools.</p></div>
            </div>
          </div>
        </div>
      </section>

      {/* PLAYER MARKET */}
      <section id="market" className="py-20">
        <div className="mx-auto max-w-7xl px-5">
          <Heading sub="Clubs post results with video evidence. The best players rise to the top, and clubs looking to sign can watch the proof before they reach out.">Player market</Heading>
          <ol className="mb-14 grid gap-px overflow-hidden bg-white/10 md:grid-cols-4">
            {steps.map(({ icon: Icon, t, d }, k) => (
              <li key={t} className="bg-[#0d0710] p-6">
                <div className="flex items-center justify-between"><Icon className="size-7 text-[#00ff85]" /><span className="display text-5xl text-white/15">0{k + 1}</span></div>
                <h3 className="display mt-4 text-2xl">{t}</h3>
                <p className="mt-1 text-sm text-white/60">{d}</p>
              </li>
            ))}
          </ol>

          <Suspense fallback={<MarketPreview />}><TopPlayers /></Suspense>
          <div className="mt-8 flex items-start gap-3 border border-white/15 bg-[#17101c] p-5 text-sm text-white/70">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-[#00ff85]" />
            <p><b className="text-white">Built for trust.</b> Results are checked against footage. Under-18 players need verified age and guardian consent before any video or listing goes public. Contact between clubs happens through the platform.</p>
          </div>
        </div>
      </section>

      {/* TOURNAMENTS */}
      <section id="tournaments" className="bg-[#17101c] py-20">
        <div className="mx-auto max-w-7xl px-5">
          <Heading sub="Registering costs nothing. You pay a small entry fee only for the tournaments you choose to enter.">Tournaments</Heading>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {stages.map((s) => (
              <div key={s.n} className="overflow-hidden bg-[#0d0710]">
                <div className="flex items-center justify-between px-5 pt-6">
                  <span className="flex size-16 items-center justify-center rounded-full border-2 border-[#00ff85]/60 bg-[#2a0a33]"><Shield className="size-8 text-[#00ff85]" /></span>
                  <span className="display text-6xl text-white/15">{s.n}</span>
                </div>
                <div className="px-5 pb-5 pt-4">
                  <h3 className="display text-3xl">{s.t}</h3>
                  <p className="mt-1 text-sm font-semibold text-[#00ff85]">{s.s}</p>
                  <p className="mt-1 text-sm text-white/60">{s.d}</p>
                </div>
                <div className="flex">
                  <div className="flex-1 bg-[#2a0a33] px-5 py-3 text-xs font-semibold uppercase tracking-wider text-white/70">Run by clubs, open to all</div>
                  <Link href="/tournaments" className="display bg-[#ff2d78] px-5 py-3 text-base hover:bg-white hover:text-black">Browse</Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TEAM HQ */}
      <section id="teamhq" className="py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 lg:grid-cols-2">
          <div className="relative mx-auto w-full max-w-md">
            <svg viewBox="0 0 100 100" role="img" aria-label="A 4-3-3 formation on a football pitch, showing the positions a coach can fill" className="w-full overflow-hidden rounded-2xl border border-white/10 shadow-2xl">
              <defs><linearGradient id="grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#14693a" /><stop offset="1" stopColor="#0c4a28" /></linearGradient></defs>
              <rect width="100" height="100" fill="url(#grass)" />
              {[0, 2, 4, 6, 8].map((k) => <rect key={k} y={k * 12.5} width="100" height="12.5" fill="#fff" opacity="0.04" />)}
              <g fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="0.5">
                <rect x="5" y="4" width="90" height="92" /><line x1="5" y1="50" x2="95" y2="50" /><circle cx="50" cy="50" r="9" />
                <rect x="27" y="4" width="46" height="15" /><rect x="27" y="81" width="46" height="15" />
              </g>
              {formation.map(([p, x, y], k) => (
                <g key={k}><circle cx={x} cy={y} r="5.2" fill="#00ff85" stroke="#2a0a33" strokeWidth="0.8" /><text x={x} y={y + 1.5} textAnchor="middle" fontSize="4" fontWeight="800" fill="#2a0a33">{p}</text></g>
              ))}
            </svg>
            <p className="mt-3 text-center text-xs text-white/50">Formation view in Team HQ. Pick a shape, then place your players.</p>
          </div>
          <div>
            <span className="display bg-[#ff2d78] px-3 py-1 text-sm tracking-wider">Team HQ</span>
            <h2 className="display mt-4 text-5xl md:text-7xl">Line up like the professionals</h2>
            <p className="mt-5 max-w-xl text-lg text-white/70">Build your match-day squad, manage training and nutrition, and keep every record in one place. Built for a coach with a phone and no assistant.</p>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2">
              {tools.map(({ icon: Icon, t }) => (
                <li key={t} className="flex items-center gap-3 border-l-4 border-[#00ff85] bg-[#17101c] px-4 py-3 font-semibold"><Icon className="size-5 text-[#00ff85]" />{t}</li>
              ))}
            </ul>
            <p className="mt-6 flex items-center gap-2 text-sm text-white/60"><Smartphone className="size-4" /> Light on data. Made for mobile first.</p>
          </div>
        </div>
      </section>

      {/* MEMBERSHIP */}
      <section id="membership" className="bg-[#17101c] py-20">
        <div className="mx-auto max-w-7xl px-5">
          <Heading>Start free. Upgrade when you grow.</Heading>
          <div className="grid gap-5 lg:grid-cols-3">
            {[
              { n: "Free club", p: "Free", s: "forever", perks: [`Free website on ${BRAND.name}`, "Squad, results and news pages", "Post results and list players on the market", "Free advertising across our network", "Basic Team HQ tools"], hot: false },
              { n: "Premium club", p: "Premium", s: "for clubs that want more", perks: ["Your own domain name", "Remove our branding", "Advanced fitness, nutrition and analytics", "Priority placement on the market", "Promoted club profile"], hot: true },
              { n: "Tournament entry", p: "Per event", s: "pay when you play", perks: ["Entry to local, national and international rounds", "Official results and ranking points", "Pay by mobile money or bank"], hot: false },
            ].map((t) => (
              <div key={t.n} className={cn("min-w-0 p-8", t.hot ? "bg-[#00ff85] text-[#2a0a33]" : "border border-white/15 bg-[#0d0710]")}>
                <h3 className="display text-2xl">{t.n}</h3>
                <p className="display mt-3 text-6xl">{t.p}</p>
                <p className={cn("text-sm", t.hot ? "text-[#2a0a33]/70" : "text-white/60")}>{t.s}</p>
                <ul className="mt-6 space-y-3">{t.perks.map((x) => <li key={x} className="flex gap-2"><Check className="mt-1 size-4 shrink-0" />{x}</li>)}</ul>
              </div>
            ))}
          </div>
          <p className="mt-6 text-center text-sm text-white/50">Premium pricing, tournament fees and any market fees will be confirmed before launch.</p>
        </div>
      </section>

      {/* PARTNERS */}
      <section id="partners" className="py-20">
        <div className="mx-auto max-w-7xl px-5">
          <Heading sub="Put your brand beside the clubs, players and communities who make football what it is.">Partner opportunities</Heading>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {partners.map((p) => (
              <div key={p.t} className="flex min-h-40 flex-col items-center justify-center border border-dashed border-white/25 p-5 text-center transition hover:border-[#00ff85]">
                <Trophy className="mb-3 size-7 text-[#00ff85]" />
                <div className="display text-2xl">{p.t}</div>
                <div className="mt-1 text-sm text-white/60">{p.d}</div>
                <div className="display mt-3 text-sm tracking-widest text-[#ff2d78]">Available</div>
              </div>
            ))}
          </div>
          <div className="mt-10 text-center"><a href="/register" className="display inline-flex items-center gap-2 bg-[#00ff85] px-8 py-3 text-lg text-[#2a0a33] hover:bg-white">Become a partner <ArrowRight className="size-5" /></a></div>
        </div>
      </section>

      {/* REGISTER */}
      <section id="register" className="relative isolate overflow-hidden">
        <Image src={team} alt="" fill sizes="100vw" className="-z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-[#2a0a33]/90" />
        <div className="mx-auto max-w-4xl px-5 py-24 text-center">
          <h2 className="display text-6xl md:text-8xl">Put your club on the map</h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-white/80">Register free and your club website goes live straight away. No contracts. No fees until you want more.</p>
          <a href="/register" className="display mt-8 inline-flex items-center gap-2 bg-[#00ff85] px-10 py-4 text-xl text-[#2a0a33] hover:bg-white">Register your club free <ArrowRight className="size-5" /></a>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t-2 border-[#ff2d78] bg-black">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-5">
          <div><Logo className="text-3xl" /><p className="mt-4 text-sm text-white/55">Free websites, a video-backed player market and tournaments for every club.</p></div>
          {cols.map(([h, items]) => (
            <div key={h}>
              <h3 className="display border-b-2 border-[#ff2d78] pb-2 text-xl">{h}</h3>
              <ul className="mt-4 space-y-2 text-sm text-white/65">{items.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          ))}
        </div>
        <div className="border-t border-white/10 py-5 text-center text-xs text-white/45">
          © 2027 {BRAND.name} (working name). Photography via Pexels.
        </div>
      </footer>
    </main>
  );
}
