import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BRAND, LEGAL } from "@/lib/brand";
import { MkHeader, MkFooter } from "@/components/marketing";
import { FieldPattern } from "@/components/field-pattern";

import stands from "../../public/img/scene/stands.jpg";
import stadium from "../../public/img/scene/match-eswatini.jpg";
import netball from "../../public/img/sports/netball.jpg";
import basketball from "../../public/img/sports/basketball.jpg";
import rugby from "../../public/img/sports/rugby.jpg";
import volleyball from "../../public/img/sports/volleyball.jpg";

/**
 * The home page speaks to rights holders first: professional clubs, leagues, federations and their sponsors.
 * Fans, players and grassroots clubs have their own pages (/for/*, /join), linked from here and the footer.
 * Nothing on this page is a figure or a partner that doesn't exist.
 */

const SPORTS = [
  { name: "Football", img: stadium, pos: "50% 40%" },
  { name: "Netball", img: netball, pos: "50% 35%" },
  { name: "Basketball", img: basketball, pos: "50% 50%" },
  { name: "Rugby", img: rugby, pos: "50% 50%" },
  { name: "Volleyball", img: volleyball, pos: "50% 30%" },
] as const;

const TALK = `mailto:${LEGAL.partnershipsEmail}?subject=${encodeURIComponent(`Partnership enquiry: ${BRAND.name}`)}`;

/** What GSN runs for a club, league or federation. Each line is a feature that is built and live. */
const RUNS = [
  ["Your digital home", "A full club or competition website on your own domain, in your colours, with news, squads, fixtures and results kept up to date from the match sheet."],
  ["Direct revenue from fans", "Official shop and replica kits, ticketing with gate scanning, paid memberships, donations and campaigns. Fans pay you, not a marketplace."],
  ["Live and on demand", "Stream your matches, sell match passes, and keep a library of highlights. Guests get a preview; your members get the full game."],
  ["Sponsorship you can sell", "Inventory across competitions, clubs and players, agreements in writing, money held and released on proof, and reports partners can read."],
  ["Competitions and officiating", "Seasons, leagues and cups in any sport, with fixtures, appointed officials and official results that feed club and player ratings."],
  ["Money under control", "Payments count only when the provider confirms them. Treasurer roles, approvals and payouts to your accounts, in the currencies your fans use."],
] as const;

export default function Home() {
  return (
    <main className="mk lp bg-[#f2efe8] text-[#0d0f14]">
      <MkHeader />

      {/* HERO: full-bleed stadium, field markings drifting over it */}
      <section className="relative isolate flex min-h-[calc(100svh-4rem)] items-end overflow-hidden bg-[#06101f] text-white">
        <Image src={stands} alt="" fill priority sizes="100vw" className="-z-30 object-cover object-[50%_35%]" />
        <div className="absolute inset-0 -z-20 bg-[linear-gradient(180deg,rgba(6,16,31,.55)_0%,rgba(6,16,31,.7)_45%,rgba(6,16,31,.96)_100%)]" />
        <FieldPattern />
        <div className="mx-auto w-full max-w-[90rem] px-5 pb-16 pt-32 md:pb-24">
          <p className="text-sm font-medium text-white/70">For clubs, leagues, federations and their partners</p>
          <h1 className="mk-h mt-6 max-w-5xl text-[3.25rem] sm:text-7xl md:text-[6.5rem]">The network behind the game.</h1>
          <p className="mt-8 max-w-2xl text-lg text-white/80 md:text-xl">{BRAND.fullName} runs the digital side of a club or competition in one place: your website, fan revenue, live streams, sponsorship and payouts, across every sport.</p>
          <div className="mt-11 flex flex-wrap items-center gap-4">
            <a href={TALK} className="inline-flex min-h-14 items-center gap-3 bg-white px-8 text-lg font-semibold text-[#06101f] hover:bg-[#c9f53b]">Talk to our partnerships team <ArrowRight className="size-5" aria-hidden /></a>
            <Link href="/clubs/kafue-river-fc" className="inline-flex min-h-14 items-center border border-white/50 px-7 text-lg font-medium hover:border-white hover:bg-white/10">See an example club</Link>
          </div>
        </div>
      </section>

      {/* STATEMENT */}
      <section className="mx-auto max-w-[90rem] px-5 py-24 md:py-36">
        <p className="mk-h max-w-5xl text-4xl md:text-6xl">Your fans already follow you everywhere. {BRAND.name} turns that following into members, revenue and partners you own, without handing the relationship to someone else&apos;s platform.</p>
      </section>

      {/* WHAT GSN RUNS */}
      <section className="mx-auto grid max-w-[90rem] gap-12 px-5 pb-24 md:pb-36 lg:grid-cols-[1fr_2fr]">
        <h2 className="mk-h text-4xl md:text-5xl lg:sticky lg:top-24 lg:self-start">What {BRAND.name} runs for you</h2>
        <dl>
          {RUNS.map(([t, b]) => (
            <div key={t} className="grid gap-3 border-t border-black/15 py-8 md:grid-cols-[16rem_1fr] md:gap-10">
              <dt className="mk-h text-2xl md:text-3xl">{t}</dt><dd className="text-lg text-black/65">{b}</dd>
            </div>))}
        </dl>
      </section>

      {/* EVERY SPORT */}
      <section aria-labelledby="sports" className="bg-[#06101f] text-white">
        <div className="mx-auto max-w-[90rem] px-5 pb-12 pt-24">
          <h2 id="sports" className="mk-h max-w-3xl text-4xl md:text-6xl">One platform for every sport you run.</h2>
          <p className="mt-6 max-w-xl text-lg text-white/70">Each sport keeps its own rules, match sheets and positions, so a federation can run all of its codes in one place.</p>
        </div>
        <ul className="grid grid-cols-2 md:grid-cols-5">
          {SPORTS.map((x, i) => (
            <li key={x.name} className={`relative aspect-[3/4] ${i === 0 ? "col-span-2 aspect-[16/9] md:col-span-1 md:aspect-[3/4]" : ""}`}>
              <Image src={x.img} alt={`${x.name} on ${BRAND.name}`} fill sizes="(min-width:768px) 20vw, 50vw" className="object-cover" style={{ objectPosition: x.pos }} />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-5 pt-16 mk-h text-2xl">{x.name}</span>
            </li>))}
        </ul>
      </section>

      {/* PARTNERS */}
      <section id="partners" className="mx-auto grid max-w-[90rem] gap-14 px-5 py-24 md:py-36 lg:grid-cols-[1fr_1.2fr]">
        <div>
          <h2 className="mk-h text-5xl md:text-7xl">Sponsorship that shows its work.</h2>
          <p className="mt-7 max-w-md text-lg text-black/65">Partners back competitions, clubs and players with terms agreed in writing, and follow the proof of every activation as it comes in. Clubs and leagues get inventory they can sell and reports that renew deals.</p>
          <div className="mt-10 flex flex-wrap items-center gap-5">
            <Link href="/brands/register" className="inline-flex min-h-14 items-center gap-3 bg-[#0d0f14] px-8 text-lg font-semibold text-white hover:bg-[#06101f]">Become a partner <ArrowRight className="size-5" aria-hidden /></Link>
            <Link href="/for/brands" className="text-lg font-medium underline underline-offset-4">How sponsorship works</Link>
          </div>
        </div>
        <dl className="self-end">
          {[
            ["Competitions", "Naming and presenting rights across a league, cup or tournament's fixtures, tables and results."],
            ["Clubs", "Kit, ground and season partnerships, in any sport."],
            ["Players", "Support with the player's consent. Under-18s are approached only through their guardians."],
            ["Proof and reports", "Money is held and released when the work is shown. Partners see what every activation reached."],
          ].map(([t, b]) => (
            <div key={t} className="grid gap-2 border-t border-black/15 py-6 md:grid-cols-[12rem_1fr]"><dt className="mk-h text-2xl">{t}</dt><dd className="text-black/65">{b}</dd></div>))}
        </dl>
      </section>

      {/* GOVERNANCE */}
      <section className="border-y border-black/15 bg-white">
        <div className="mx-auto max-w-[90rem] px-5 py-24">
          <h2 className="mk-h max-w-3xl text-4xl md:text-5xl">Built to the standard a federation answers for.</h2>
          <ul className="mt-12 grid md:grid-cols-3">
            {[
              ["Safeguarding first", "Guardian consent before an under-18's profile or video goes public. Fans can't message young players directly."],
              ["Identity, not exposure", "Player ID numbers are checked and never stored: only a keyed fingerprint and the last four digits are kept."],
              ["Money you can audit", "Every payment is confirmed by the provider on the server, every receipt is kept, and campaign money is released on proof."],
            ].map(([t, b]) => <li key={t} className="border-t border-black/15 py-6 md:pr-12"><h3 className="text-lg font-semibold">{t}</h3><p className="mt-2 text-black/60">{b}</p></li>)}
          </ul>
        </div>
      </section>

      {/* HOW IT STARTS: a real sequence */}
      <section className="mx-auto max-w-[90rem] px-5 py-24 md:py-36">
        <h2 className="mk-h text-4xl md:text-5xl">How a partnership starts</h2>
        <ol className="mt-12 grid gap-0 md:grid-cols-3">
          {[
            ["Talk to us", "Tell us about your club, league or federation, the sports you run and what you want fans and partners to do."],
            ["We set you up", "Your site on your domain, your teams and competitions, your shop, tickets and streams, and your payout accounts."],
            ["Go live", "Open to your fans and partners. Your team runs it day to day; we stay on hand."],
          ].map(([t, b], i) => (
            <li key={t} className="border-t border-black/15 py-8 md:pr-12">
              <span className="mk-h text-5xl text-black/25">{i + 1}</span>
              <h3 className="mt-4 text-xl font-semibold">{t}</h3><p className="mt-2 text-black/60">{b}</p>
            </li>))}
        </ol>
      </section>

      {/* LAST CALL */}
      <section className="relative isolate overflow-hidden bg-[#06101f] text-white">
        <FieldPattern />
        <div className="mx-auto max-w-4xl px-5 py-28 text-center md:py-36">
          <h2 className="mk-h text-5xl md:text-7xl">Let&apos;s build your network.</h2>
          <p className="mx-auto mt-6 max-w-xl text-lg text-white/70">Write to {LEGAL.partnershipsEmail} and a member of the partnerships team will reply.</p>
          <a href={TALK} className="mt-11 inline-flex min-h-14 items-center gap-3 bg-white px-9 text-lg font-semibold text-[#06101f] hover:bg-[#c9f53b]">Talk to our partnerships team <ArrowRight className="size-5" aria-hidden /></a>
          <p className="mt-10 text-sm text-white/60">Running a grassroots club? <Link href="/register" className="font-semibold text-white underline">Start free</Link>. Fan or player? <Link href="/join" className="font-semibold text-white underline">Join here</Link>.</p>
        </div>
      </section>

      <MkFooter />
    </main>
  );
}
