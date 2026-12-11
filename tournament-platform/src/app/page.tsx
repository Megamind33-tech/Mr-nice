import Image from "next/image";
import Link from "next/link";
import {
  Trophy, Users, Apple, HeartPulse, ClipboardList, Wallet, Handshake, Dumbbell, BarChart3,
  ArrowRight, Check, Shield, Smartphone, Search,
} from "lucide-react";
import { cn } from "@/lib/utils";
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
  { img: hero, alt: "A footballer striking the ball on a grass pitch", kicker: "Malawi · Zambia · Zimbabwe", title: "Every club counts", text: "The free home for independent football. Register your club and compete from local cups to international stages.", cta: "Register your club free", href: "#register", pos: "62% 40%" },
  { img: team, alt: "A football team in striped shirts posing together on a pitch", kicker: "Free membership", title: "Your squad. Your page.", text: "Give your club a professional profile, manage every player and be seen by sponsors and scouts.", cta: "See Team HQ", href: "#teamhq", pos: "50% 45%" },
  { img: womens, alt: "A women's football match with a player taking a shot", kicker: "Football for everyone", title: "Women. Youth. Open.", text: "Every category gets the same free tools, the same tournaments and the same chance to be ranked.", cta: "View tournaments", href: "#tournaments", pos: "50% 50%" },
];

const cards = [
  { tag: "Team HQ", img: training, t: "Run your club with professional tools", d: "Squad lists, nutrition plans, fitness tracking and match reports in one free account.", href: "#teamhq" },
  { tag: "Tournaments", img: womens, t: "From local cups to international finals", d: "Enter tournaments at your level and earn your way to the national and regional stage.", href: "#tournaments" },
  { tag: "Rankings", img: dust, t: "Every match builds a player rating", d: "Verified results create rankings and profiles that scouts and sponsors can find.", href: "#players" },
  { tag: "Sponsors", img: team, t: "Back the clubs the big leagues never see", d: "Sponsor a cup, a league or a single club and reach communities in three countries.", href: "#partners" },
];

const stages = [
  { n: "01", t: "Local cups", s: "Town and district", d: "Open to every registered club" },
  { n: "02", t: "National finals", s: "Per country", d: "Decide each national champion" },
  { n: "03", t: "Regional cup", s: "Malawi · Zambia · Zimbabwe", d: "National champions cross borders" },
  { n: "04", t: "International cup", s: "Partner countries", d: "Independent football, continental stage" },
];

const tools = [
  { icon: Users, t: "Squad and player profiles" }, { icon: Apple, t: "Nutrition plans" },
  { icon: HeartPulse, t: "Fitness and injuries" }, { icon: Dumbbell, t: "Training planner" },
  { icon: ClipboardList, t: "Match reports" }, { icon: Wallet, t: "Club finances" },
  { icon: BarChart3, t: "Player rankings" }, { icon: Handshake, t: "Sponsor toolkit" },
];

const formation = [
  ["GK", 50, 90], ["LB", 14, 70], ["CB", 38, 74], ["CB", 62, 74], ["RB", 86, 70],
  ["CM", 28, 50], ["CM", 50, 55], ["CM", 72, 50], ["LW", 18, 24], ["ST", 50, 16], ["RW", 82, 24],
] as const;

const playerCards = [
  { img: ghana, pos: "MID", pp: "50% 22%" },
  { img: girl, pos: "FWD", pp: "50% 30%" },
  { img: dust, pos: "WNG", pp: "50% 60%" },
  { img: training, pos: "DEF", pp: "50% 35%" },
];

const partners = [
  { t: "Title partner", d: "Name a national tournament" },
  { t: "Official partner", d: "Across all three countries" },
  { t: "Nutrition partner", d: "Team HQ meal plans" },
  { t: "Payments partner", d: "Mobile-money entry fees" },
  { t: "Kit partner", d: "Supply registered clubs" },
];

const cols = [
  ["Platform", ["Team HQ", "Player profiles", "Rankings", "Match reports"]],
  ["Tournaments", ["Local cups", "National finals", "Regional cup", "International cup"]],
  ["Countries", ["Malawi", "Zambia", "Zimbabwe"]],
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

export default function Home() {
  return (
    <main className="bg-[#0d0710] text-white">
      {/* NAV */}
      <header className="absolute inset-x-0 top-0 z-30 border-b-2 border-[#ff2d78] bg-black/70 backdrop-blur">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-6 px-5">
          <Link href="/" className="display flex items-center gap-2 text-2xl" aria-label="SouthernLeague home">
            <span className="flex size-10 items-center justify-center rounded-full bg-[#00ff85] text-[#2a0a33]"><Trophy className="size-5" /></span>
            Southern<span className="text-[#00ff85]">League</span>
          </Link>
          <nav className="display hidden gap-6 text-lg tracking-wide lg:flex" aria-label="Main">
            {[["Platform", "#platform"], ["Tournaments", "#tournaments"], ["Team HQ", "#teamhq"], ["Players", "#players"], ["Membership", "#membership"], ["Partners", "#partners"]].map(([n, h]) => (
              <a key={n} href={h} className="border-b-2 border-transparent py-1 hover:border-[#00ff85]">{n}</a>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <Search className="hidden size-5 text-white/70 sm:block" aria-hidden />
            <a href="#register" className="display bg-[#00ff85] px-5 py-2.5 text-lg text-[#2a0a33] hover:bg-white">Register free</a>
          </div>
        </div>
      </header>

      <HeroSlider slides={slides} />

      {/* TAGLINE */}
      <div className="bg-white py-5 text-center">
        <p className="display px-5 text-2xl text-[#2a0a33] md:text-4xl">We are SouthernLeague. More than just a league.</p>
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
                  <div className="flex-1 bg-[#2a0a33] px-5 py-3 text-xs font-semibold uppercase tracking-wider text-white/70">Dates to be announced</div>
                  <div className="display bg-[#ff2d78] px-5 py-3 text-base">Opening soon</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SQUAD BUILDER */}
      <section id="teamhq" className="py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 lg:grid-cols-2">
          <div className="relative mx-auto w-full max-w-md">
            <svg viewBox="0 0 100 100" role="img" aria-label="A 4-3-3 formation on a football pitch, showing the positions a coach can fill" className="w-full overflow-hidden rounded-2xl border border-white/10 shadow-2xl">
              <defs>
                <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#14693a" /><stop offset="1" stopColor="#0c4a28" /></linearGradient>
              </defs>
              <rect width="100" height="100" fill="url(#grass)" />
              {[0, 2, 4, 6, 8].map((k) => <rect key={k} y={k * 12.5} width="100" height="12.5" fill="#fff" opacity="0.04" />)}
              <g fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="0.5">
                <rect x="5" y="4" width="90" height="92" />
                <line x1="5" y1="50" x2="95" y2="50" />
                <circle cx="50" cy="50" r="9" />
                <rect x="27" y="4" width="46" height="15" />
                <rect x="27" y="81" width="46" height="15" />
              </g>
              {formation.map(([p, x, y], k) => (
                <g key={k}>
                  <circle cx={x} cy={y} r="5.2" fill="#00ff85" stroke="#2a0a33" strokeWidth="0.8" />
                  <text x={x} y={y + 1.5} textAnchor="middle" fontSize="4" fontWeight="800" fill="#2a0a33">{p}</text>
                </g>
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

      {/* PLAYER CARDS */}
      <section id="players" className="bg-[#17101c] py-20">
        <div className="mx-auto max-w-7xl px-5">
          <Heading sub="Every registered player gets a profile and a rating that builds with each verified match. This is how a card will look.">Player cards</Heading>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {playerCards.map((p, k) => (
              <div key={k} className="relative overflow-hidden rounded-t-3xl border border-[#00ff85]/30 bg-gradient-to-b from-[#3d0f4a] to-[#0d0710] shadow-xl transition hover:-translate-y-1 hover:border-[#00ff85]">
                <div className="relative h-80">
                  <Image src={p.img} alt="Football player photo, stock image used to show the card layout" fill sizes="(min-width:1024px) 300px, 50vw" className="object-cover" style={{ objectPosition: p.pp }} />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0d0710] via-transparent to-transparent" />
                  <div className="absolute left-4 top-4 text-center leading-none">
                    <div className="display text-5xl text-[#00ff85]">--</div>
                    <div className="display mt-1 text-lg">{p.pos}</div>
                  </div>
                  <span className="display absolute right-3 top-3 bg-black/60 px-2 py-1 text-xs tracking-wider">Layout preview</span>
                </div>
                <div className="px-5 pb-5">
                  <div className="display text-3xl">Your player</div>
                  <div className="text-sm text-white/60">Your club · Your country</div>
                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/15 pt-4 text-center">
                    {["PAC", "SHO", "PAS", "DRI", "DEF", "PHY"].map((s) => (
                      <div key={s}><div className="display text-xl text-[#00ff85]">--</div><div className="text-[10px] font-bold tracking-widest text-white/50">{s}</div></div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-10 text-center">
            <a href="#register" className="display inline-flex items-center gap-2 border border-white/60 px-8 py-3 text-lg hover:border-[#00ff85] hover:text-[#00ff85]">Create your player profiles <ArrowRight className="size-5" /></a>
          </div>
        </div>
      </section>

      {/* MEMBERSHIP */}
      <section id="membership" className="py-20">
        <div className="mx-auto max-w-7xl px-5">
          <Heading>Join free. Pay only to compete.</Heading>
          <div className="grid gap-5 lg:grid-cols-3">
            {[
              { n: "Free membership", p: "Free", s: "for every club", perks: ["Club profile and public page", "Squad and player profiles", "Basic nutrition and training plans", "Fixtures, tables and rankings"], hot: false },
              { n: "Tournament entry", p: "Per event", s: "pay when you play", perks: ["Entry to local, national and international rounds", "Official results and ranking points", "Pay by mobile money or bank"], hot: true },
              { n: "Premium tools", p: "Optional", s: "for clubs that want more", perks: ["Advanced fitness and nutrition tools", "Sponsor pack and promoted profile", "Priority seeding and entry discounts"], hot: false },
            ].map((t) => (
              <div key={t.n} className={cn("min-w-0 p-8", t.hot ? "bg-[#00ff85] text-[#2a0a33]" : "border border-white/15 bg-[#17101c]")}>
                <h3 className="display text-2xl">{t.n}</h3>
                <p className="display mt-3 text-6xl">{t.p}</p>
                <p className={cn("text-sm", t.hot ? "text-[#2a0a33]/70" : "text-white/60")}>{t.s}</p>
                <ul className="mt-6 space-y-3">{t.perks.map((x) => <li key={x} className="flex gap-2"><Check className="mt-1 size-4 shrink-0" />{x}</li>)}</ul>
              </div>
            ))}
          </div>
          <p className="mt-6 text-center text-sm text-white/50">Final tournament fees and premium features will be confirmed before launch.</p>
        </div>
      </section>

      {/* PARTNERS */}
      <section id="partners" className="bg-[#17101c] py-20">
        <div className="mx-auto max-w-7xl px-5">
          <Heading sub="Put your brand beside the clubs, players and communities who make football what it is.">Partner opportunities</Heading>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {partners.map((p) => (
              <div key={p.t} className="flex min-h-40 flex-col items-center justify-center border border-dashed border-white/25 p-5 text-center transition hover:border-[#00ff85]">
                <Handshake className="mb-3 size-7 text-[#00ff85]" />
                <div className="display text-2xl">{p.t}</div>
                <div className="mt-1 text-sm text-white/60">{p.d}</div>
                <div className="display mt-3 text-sm tracking-widest text-[#ff2d78]">Available</div>
              </div>
            ))}
          </div>
          <div className="mt-10 text-center"><a href="#register" className="display inline-flex items-center gap-2 bg-[#00ff85] px-8 py-3 text-lg text-[#2a0a33] hover:bg-white">Become a partner <ArrowRight className="size-5" /></a></div>
        </div>
      </section>

      {/* REGISTER */}
      <section id="register" className="relative isolate overflow-hidden">
        <Image src={team} alt="" fill sizes="100vw" className="-z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-[#2a0a33]/90" />
        <div className="mx-auto max-w-4xl px-5 py-24 text-center">
          <h2 className="display text-6xl md:text-8xl">Put your club on the map</h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-white/80">Registration is free in Malawi, Zambia and Zimbabwe. No contracts. No fees until you enter a tournament.</p>
          <a href="#register" className="display mt-8 inline-flex items-center gap-2 bg-[#00ff85] px-10 py-4 text-xl text-[#2a0a33] hover:bg-white">Register your club free <ArrowRight className="size-5" /></a>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t-2 border-[#ff2d78] bg-black">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-5">
          <div className="display flex items-start gap-2 text-2xl"><Trophy className="mt-0.5 size-6 text-[#00ff85]" />Southern<span className="text-[#00ff85]">League</span></div>
          {cols.map(([h, items]) => (
            <div key={h}>
              <h3 className="display border-b-2 border-[#ff2d78] pb-2 text-xl">{h}</h3>
              <ul className="mt-4 space-y-2 text-sm text-white/65">{items.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          ))}
        </div>
        <div className="border-t border-white/10 py-5 text-center text-xs text-white/45">
          © 2027 SouthernLeague (placeholder name). Independent football for Malawi, Zambia and Zimbabwe. Photography via Pexels.
        </div>
      </footer>
    </main>
  );
}
