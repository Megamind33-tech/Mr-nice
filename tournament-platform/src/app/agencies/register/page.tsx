import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Check } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { AgencySignupForm } from "@/components/workspace/talent-forms";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Agents and scouts | ${BRAND.name}` };

export default function AgencyRegisterPage() {
  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <main className="mx-auto grid max-w-5xl gap-12 px-5 py-16 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <h1 className="mk-h text-6xl md:text-7xl">Agents and scouts</h1>
          <p className="mt-5 text-lg text-black/70">For licensed player agents and scouting teams. Find players by verified match stats and video, keep reports, and follow your clients&apos; transfers.</p>
          <ul className="mt-8 space-y-3">
            {["Search every public player by position, age, country and output", "Shortlist with your own pipeline stages and notes", "Structured scouting reports, private to your team unless you share them", "Represent players once your licence is checked, with their consent", "Follow every offer for your clients from first bid to completion", "Free to join"].map((x) => (
              <li key={x} className="flex gap-3"><Check className="mt-1 size-5 shrink-0 text-black" />{x}</li>
            ))}
          </ul>
          <p className="mt-8 text-sm text-black/55">Players under 18 appear only when a guardian has consented, and can only be represented with a guardian&apos;s recorded consent.</p>
        </div>
        <div className="border border-black/10 bg-[#f4f5ef] p-8">
          <Suspense fallback={<p className="text-black/60">Loading...</p>}><Form /></Suspense>
          <p className="mt-6 text-center text-sm text-black/60">Already have one? <Link href="/login" className="font-semibold text-black hover:underline">Sign in</Link></p>
        </div>
      </main>
    </div>
  );
}

async function Form() {
  await connection();
  const user = await getUser();
  return <AgencySignupForm signedInAs={user?.email ?? null} />;
}
