import type { Metadata } from "next";
import Link from "next/link";
import { MkHeader, MkFooter } from "@/components/marketing";
import { Doors } from "@/components/doors";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Join ${BRAND.name}`, description: `Join ${BRAND.fullName} free as a club, league, fan, player or brand.` };

export default function Join() {
  return (
    <main className="mk bg-white text-black">
      <MkHeader />
      <section className="mx-auto max-w-[90rem] px-5 py-16 md:py-24">
        <h1 className="mk-h text-5xl md:text-7xl">Join {BRAND.name} free</h1>
        <p className="mt-5 max-w-2xl text-lg text-black/60">Choose who you are. It takes a minute, and no card is needed.</p>
        <Doors />
        <p className="mt-6 text-sm text-black/55">Already a member? <Link href="/login" className="font-semibold text-black underline">Sign in</Link></p>
      </section>
      <MkFooter />
    </main>
  );
}
