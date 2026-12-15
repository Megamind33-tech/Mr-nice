import type { Metadata } from "next";
import Link from "next/link";
import { MkHeader, MkFooter } from "@/components/marketing";
import { Cta, ViewBeacon } from "./track";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Still looking for a team? | ${BRAND.name}`, description: "Create a free football profile, find trials and teams, and get seen. No club or invite needed." };

const STEPS = [
  ["Create your free profile", "Your position, level, where you play and what you want. No club, no invite, no approval."],
  ["Say you are open to a team", "Choose who can see it: anyone, verified teams only, or nobody."],
  ["Find a trial or a team", "Search open trials and vacancies near you and apply from your phone."],
  ["Show what you can do", "Share a portfolio link and a football CV with any team."],
];

/** The page a campaign sends people to. It promises only what GSN does today: no invented teams, vacancies, scouts or results. */
export default function StillLooking() {
  return (
    <main className="mk bg-white text-black">
      <MkHeader />
      <ViewBeacon />
      <section className="mx-auto max-w-3xl px-5 py-12 md:py-20">
        <p className="text-[11px] font-bold uppercase tracking-[.16em] text-black/55">For players without a team</p>
        <h1 className="mk-h mt-2 text-5xl md:text-7xl">Still looking for a team?</h1>
        <p className="mt-5 text-lg text-black/75">Find a team. Get discovered. Move forward. GSN is free for players: nobody can charge you to be seen, tried out or signed.</p>
        <Cta className="mt-8 flex min-h-14 items-center justify-center bg-[#c9f53b] px-6 text-center text-base font-extrabold uppercase tracking-wide text-black hover:bg-[#b8e62a] sm:inline-flex">Create your free player profile</Cta>
        <ol className="mt-12 grid gap-4">{STEPS.map(([h, b], i) => (
          <li key={h} className="flex gap-4 border-t border-black/10 pt-4"><span className="mk-h text-4xl text-black/30">{i + 1}</span><span><b className="block">{h}</b><span className="text-black/70">{b}</span></span></li>))}</ol>
        <div className="mt-12 border border-black/10 bg-[#f4f5ef] p-5 text-sm text-black/75">
          <p><b>Your choices stay yours.</b> Players under 18 need a parent or guardian to confirm, are never listed publicly, and can only apply to teams GSN has verified.</p>
          <p className="mt-2">Browse what is open now on the <Link href="/opportunities" className="underline">trials and opportunities page</Link>. Teams can <Link href="/join/team" className="underline">register free</Link> to publish trials.</p>
        </div>
        <Cta className="mt-8 flex min-h-14 items-center justify-center bg-[#14160f] px-6 text-center text-base font-extrabold uppercase tracking-wide text-white sm:inline-flex">Create your free player profile</Cta>
      </section>
      <MkFooter />
    </main>
  );
}
