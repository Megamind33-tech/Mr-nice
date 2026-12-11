import Image from "next/image";
import Link from "next/link";
import {
  Trophy, Users, Apple, HeartPulse, ClipboardList, Wallet, Handshake, Dumbbell,
  BarChart3, Smartphone, ArrowRight, Check, MapPin, FileX, MessageSquareOff, EyeOff,
} from "lucide-react";
import { cn } from "@/lib/utils";

import hero from "../../public/img/hero-striker.jpg";
import dust from "../../public/img/dust-pitch.jpg";
import training from "../../public/img/training.jpg";
import team from "../../public/img/team.jpg";
import girl from "../../public/img/girl-ball.jpg";
import womens from "../../public/img/womens-match.jpg";

/* Palette: deep plum ground, signal green for action, hot pink for emphasis, cool mist for light sections. */
const C = { plum: "#2a0a33", plum2: "#3d0f4a", green: "#00ff85", pink: "#ff2d78", mist: "#f5f1f7", ink: "#1b0a22" };

const problems = [
  { icon: FileX, t: "Records live on paper", d: "Squad lists, results and fees are kept in notebooks that get lost." },
  { icon: MessageSquareOff, t: "Everything runs on WhatsApp", d: "Fixtures, line-ups and payments get buried in group chats." },
  { icon: EyeOff, t: "Talent goes unseen", d: "Good players and clubs have no public profile for scouts or sponsors to find." },
];

const tools = [
  { icon: Users, t: "Squad and player profiles", d: "Rosters, positions, ages and player ID cards for every registered player." },
  { icon: Apple, t: "Nutrition plans", d: "Match-day and training meals built around affordable, local food." },
  { icon: HeartPulse, t: "Fitness and injuries", d: "Log injuries and recovery so coaches can manage workload." },
  { icon: Dumbbell, t: "Training planner", d: "Weekly sessions, drills and attendance without paperwork." },
  { icon: ClipboardList, t: "Match reports", d: "Line-ups, goals and cards recorded and kept for every game." },
  { icon: Wallet, t: "Club finances", d: "Track income and costs and collect fees by mobile money." },
  { icon: BarChart3, t: "Player rankings", d: "Verified match results build a rating that follows the player." },
  { icon: Handshake, t: "Sponsor toolkit", d: "A professional club page and sponsor pack to win local backing." },
];

const stages = [
  { n: "1", t: "Local cups", d: "Town and district tournaments. Every registered club can enter." },
  { n: "2", t: "National finals", d: "The strongest clubs in each country meet to decide a national champion." },
  { n: "3", t: "Regional cup", d: "National champions from Malawi, Zambia and Zimbabwe compete across borders." },
  { n: "4", t: "International cup", d: "Open to partner countries. Independent football on a continental stage." },
];

function Cta({ children, variant = "solid", href = "#register", className }: { children: React.ReactNode; variant?: "solid" | "ghost"; href?: string; className?: string }) {
  return (
    <a
      href={href}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full px-7 py-3.5 text-base font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
        variant === "solid" ? "bg-[#00ff85] text-[#2a0a33] hover:bg-white" : "border-2 border-white/50 text-white hover:border-white hover:bg-white/10",
        className,
      )}
    >
      {children}
    </a>
  );
}

export default function Home() {
  return (
    <main className="bg-white text-[#1b0a22]">
      {/* NAV */}
      <header className="absolute inset-x-0 top-0 z-30 text-white">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-5">
          <Link href="/" className="display flex items-center gap-2 text-base sm:text-xl" aria-label="SouthernLeague home">
            <span className="flex size-9 items-center justify-center rounded-full bg-[#00ff85] text-[#2a0a33]"><Trophy className="size-5" /></span>
            Southern<span className="text-[#00ff85]">League</span>
          </Link>
          <nav className="hidden gap-8 text-sm font-semibold lg:flex" aria-label="Main">
            <a href="#platform" className="hover:text-[#00ff85]">Platform</a>
            <a href="#tools" className="hover:text-[#00ff85]">Team tools</a>
            <a href="#tournaments" className="hover:text-[#00ff85]">Tournaments</a>
            <a href="#membership" className="hover:text-[#00ff85]">Membership</a>
            <a href="#sponsors" className="hover:text-[#00ff85]">Sponsors</a>
          </nav>
          <a href="#register" className="rounded-full bg-[#00ff85] px-4 py-2.5 text-sm font-bold text-[#2a0a33] hover:bg-white sm:px-5">Register free</a>
        </div>
      </header>

      {/* HERO */}
      <section className="relative isolate overflow-hidden bg-[#2a0a33] text-white">
        <Image src={hero} alt="A footballer in a navy kit striking the ball on a grass pitch" priority fill sizes="100vw" className="-z-20 object-cover object-[62%_40%]" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(95deg,#2a0a33_8%,rgba(42,10,51,0.92)_38%,rgba(42,10,51,0.35)_70%,rgba(42,10,51,0.15)_100%)]" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-[#2a0a33] to-transparent" />
        <div className="mx-auto max-w-7xl px-5 pb-28 pt-40 md:pb-40 md:pt-52">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/20 px-4 py-1.5 text-sm font-semibold backdrop-blur">
            <MapPin className="size-4 text-[#00ff85]" /> Malawi · Zambia · Zimbabwe
          </p>
          <h1 className="display max-w-3xl text-5xl sm:text-6xl md:text-8xl">
            Every club <span className="text-[#00ff85]">counts.</span>
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-relaxed text-white/85 md:text-xl">
            The free home for independent football. Register your club, run your squad like a professional, and compete in tournaments that lead to national and international stages.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Cta>Register your club free <ArrowRight className="size-5" /></Cta>
            <Cta variant="ghost" href="#platform">See how it works</Cta>
          </div>
          <ul className="mt-10 flex flex-wrap gap-x-7 gap-y-2 text-sm font-semibold text-white/80">
            {["Free to register", "Pay only when you enter a tournament", "Works on any phone"].map((x) => (
              <li key={x} className="flex items-center gap-2"><Check className="size-4 text-[#00ff85]" />{x}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* PROBLEM / WHY */}
      <section id="platform" className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-24 lg:grid-cols-2">
        <div className="relative">
          <div className="relative aspect-[4/5] overflow-hidden rounded-3xl">
            <Image src={dust} alt="Young players chasing a ball across a dusty pitch at sunset" fill sizes="(min-width:1024px) 600px, 100vw" className="object-cover" />
          </div>
          <div className="absolute -bottom-5 -right-3 hidden rotate-2 rounded-2xl bg-[#2a0a33] px-6 py-4 text-white shadow-xl md:block">
            <p className="display text-2xl text-[#00ff85]">Real football.</p>
            <p className="text-sm text-white/75">Played everywhere. Recorded nowhere.</p>
          </div>
        </div>
        <div>
          <p className="text-sm font-bold uppercase tracking-widest text-[#ff2d78]">Why we exist</p>
          <h2 className="display mt-3 text-4xl md:text-6xl">The game is everywhere. The tools are not.</h2>
          <p className="mt-5 max-w-xl text-lg text-[#1b0a22]/70">
            Independent clubs across Southern Africa play every weekend without a league card, a database or a way to be seen. We are building the infrastructure they have been missing.
          </p>
          <ul className="mt-8 space-y-5">
            {problems.map(({ icon: Icon, t, d }) => (
              <li key={t} className="flex gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#f5f1f7] text-[#2a0a33]"><Icon className="size-5" /></span>
                <div><h3 className="font-bold">{t}</h3><p className="text-[#1b0a22]/65">{d}</p></div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* TEAM TOOLS */}
      <section id="tools" className="relative overflow-hidden bg-[#2a0a33] text-white">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 py-24 lg:grid-cols-[0.8fr_1.4fr]">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <p className="text-sm font-bold uppercase tracking-widest text-[#00ff85]">Team HQ</p>
            <h2 className="display mt-3 text-4xl md:text-6xl">Run your club like a professional one</h2>
            <p className="mt-5 text-lg text-white/75">The tools big clubs pay whole staffs to run, in one free account. Built for a coach with a phone and no assistant.</p>
            <div className="relative mt-8 hidden aspect-[3/4] max-w-xs overflow-hidden rounded-3xl lg:block">
              <Image src={training} alt="Players in yellow bibs gathering on a training pitch" fill sizes="320px" className="object-cover" />
            </div>
            <p className="mt-6 flex items-center gap-2 text-sm text-white/65"><Smartphone className="size-4" /> Light on data. Made for mobile first.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {tools.map(({ icon: Icon, t, d }) => (
              <div key={t} className="rounded-2xl border border-white/10 bg-white/[0.05] p-6 transition hover:border-[#00ff85]/60 hover:bg-white/[0.09]">
                <span className="flex size-12 items-center justify-center rounded-xl bg-[#00ff85] text-[#2a0a33]"><Icon className="size-6" /></span>
                <h3 className="mt-5 text-lg font-bold">{t}</h3>
                <p className="mt-2 text-white/70">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TOURNAMENTS */}
      <section id="tournaments" className="bg-[#f5f1f7] py-24">
        <div className="mx-auto max-w-7xl px-5">
          <p className="text-sm font-bold uppercase tracking-widest text-[#ff2d78]">Tournaments</p>
          <h2 className="display mt-3 max-w-3xl text-4xl md:text-6xl">From the local pitch to the international stage</h2>
          <ol className="mt-14 grid gap-px overflow-hidden rounded-3xl bg-[#2a0a33]/15 md:grid-cols-4">
            {stages.map((s, i) => (
              <li key={s.n} className="bg-white p-8">
                <span className={cn("display text-7xl", i % 2 ? "text-[#ff2d78]" : "text-[#2a0a33]")}>{s.n}</span>
                <h3 className="mt-4 text-xl font-bold">{s.t}</h3>
                <p className="mt-2 text-[#1b0a22]/65">{s.d}</p>
              </li>
            ))}
          </ol>
          <p className="mt-6 max-w-2xl text-[#1b0a22]/65">Registering your club costs nothing. You pay a small entry fee only for the tournaments you choose to play in.</p>
        </div>
      </section>

      {/* EVERYONE */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-24 lg:grid-cols-2">
        <div className="order-2 lg:order-1">
          <p className="text-sm font-bold uppercase tracking-widest text-[#ff2d78]">Football for everyone</p>
          <h2 className="display mt-3 text-4xl md:text-6xl">Women, girls, boys and men. One home.</h2>
          <p className="mt-5 max-w-xl text-lg text-[#1b0a22]/70">
            Age groups, women&apos;s sides and youth academies all get the same free tools, the same tournaments and the same chance to be ranked and seen.
          </p>
          <ul className="mt-6 grid max-w-md gap-3 font-semibold">
            {["Open, women and youth categories", "Verified player ages and eligibility", "Public player and club profiles"].map((x) => (
              <li key={x} className="flex items-center gap-3"><Check className="size-5 text-[#ff2d78]" />{x}</li>
            ))}
          </ul>
        </div>
        <div className="order-1 grid grid-cols-5 gap-4 lg:order-2">
          <div className="relative col-span-3 aspect-[3/4] overflow-hidden rounded-3xl">
            <Image src={girl} alt="A young girl in a red bib holding a worn football" fill sizes="(min-width:1024px) 360px, 60vw" className="object-cover" />
          </div>
          <div className="relative col-span-2 mt-12 aspect-[2/3] overflow-hidden rounded-3xl">
            <Image src={womens} alt="Women's football match with a player taking a shot" fill sizes="(min-width:1024px) 240px, 40vw" className="object-cover object-[30%_50%]" />
          </div>
        </div>
      </section>

      {/* MEMBERSHIP */}
      <section id="membership" className="bg-[#2a0a33] py-24 text-white">
        <div className="mx-auto max-w-7xl px-5">
          <p className="text-sm font-bold uppercase tracking-widest text-[#00ff85]">Membership</p>
          <h2 className="display mt-3 max-w-3xl text-4xl md:text-6xl">Join free. Pay only to compete.</h2>
          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {[
              { n: "Free membership", p: "Free", s: "for every club", perks: ["Club profile and public page", "Squad and player profiles", "Basic nutrition and training plans", "Fixtures, tables and rankings"], hot: false },
              { n: "Tournament entry", p: "Per event", s: "pay when you play", perks: ["Entry to local, national and international rounds", "Official results and ranking points", "Pay by mobile money or bank"], hot: true },
              { n: "Premium tools", p: "Optional", s: "for clubs that want more", perks: ["Advanced fitness and nutrition tools", "Sponsor pack and promoted profile", "Priority seeding and entry discounts"], hot: false },
            ].map((t) => (
              <div key={t.n} className={cn("min-w-0 rounded-3xl p-6 sm:p-8", t.hot ? "bg-[#00ff85] text-[#2a0a33]" : "border border-white/15 bg-white/[0.05]")}>
                <h3 className="text-lg font-bold">{t.n}</h3>
                <p className="display mt-4 text-4xl sm:text-5xl">{t.p}</p>
                <p className={cn("mt-1 text-sm", t.hot ? "text-[#2a0a33]/70" : "text-white/60")}>{t.s}</p>
                <ul className="mt-6 space-y-3">
                  {t.perks.map((x) => <li key={x} className="flex gap-2"><Check className="mt-1 size-4 shrink-0" />{x}</li>)}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-6 text-sm text-white/55">Final tournament fees and premium features will be confirmed before launch.</p>
        </div>
      </section>

      {/* SPONSORS */}
      <section id="sponsors" className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-24 lg:grid-cols-2">
        <div className="relative aspect-[3/2] overflow-hidden rounded-3xl">
          <Image src={team} alt="A football team in black and white stripes posing for a group photo on a pitch" fill sizes="(min-width:1024px) 600px, 100vw" className="object-cover" />
        </div>
        <div>
          <p className="text-sm font-bold uppercase tracking-widest text-[#ff2d78]">For sponsors and partners</p>
          <h2 className="display mt-3 text-4xl md:text-5xl">Back the clubs the big leagues never see</h2>
          <p className="mt-5 text-lg text-[#1b0a22]/70">Reach players, families and communities in three countries through tournaments, club pages and rankings. Sponsor a cup, a league or a single club.</p>
          <a href="#register" className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#2a0a33] px-7 py-3.5 font-bold text-white hover:bg-[#3d0f4a]">Talk to us about sponsorship <ArrowRight className="size-5" /></a>
        </div>
      </section>

      {/* REGISTER CTA */}
      <section id="register" className="relative isolate overflow-hidden text-white">
        <Image src={team} alt="" fill sizes="100vw" className="-z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-[#2a0a33]/90" />
        <div className="mx-auto max-w-4xl px-5 py-28 text-center">
          <h2 className="display text-4xl md:text-7xl">Put your club on the map</h2>
          <p className="mx-auto mt-6 max-w-xl text-lg text-white/80">Registration is free in Malawi, Zambia and Zimbabwe. No contracts. No fees until you enter a tournament.</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Cta href="#register">Register your club free <ArrowRight className="size-5" /></Cta>
          </div>
        </div>
      </section>

      <footer className="bg-[#1b0a22] py-12 text-white/65">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="display flex items-center gap-2 text-lg text-white"><Trophy className="size-5 text-[#00ff85]" />Southern<span className="text-[#00ff85]">League</span></div>
          <p className="text-sm">Independent football for Malawi, Zambia and Zimbabwe. Placeholder name.</p>
          <p className="text-xs">Photography via Pexels.</p>
        </div>
      </footer>
    </main>
  );
}
