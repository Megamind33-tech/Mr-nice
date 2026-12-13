import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Check } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { BrandSignupForm } from "@/components/workspace/brand-signup";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Sponsor clubs and players | ${BRAND.name}` };

export default function BrandRegisterPage() {
  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <main className="mx-auto grid max-w-5xl gap-12 px-5 py-16 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <h1 className="mk-h text-6xl md:text-7xl">Sponsor the game</h1>
          <p className="mt-5 text-lg text-black/70">For brands and businesses. Find clubs and players by their real followers and video views, and send them sponsorship offers.</p>
          <ul className="mt-8 space-y-3">
            {["Search clubs and adult players by country, position and audience", "Shortlist and compare before you commit", "Send offers for kit, boards, social posts, video ads or ambassadors", "Message, agree and track every deal in one place", "Free to join. No card needed."].map((x) => (
              <li key={x} className="flex gap-3"><Check className="mt-1 size-5 shrink-0 text-black" />{x}</li>
            ))}
          </ul>
          <p className="mt-8 text-sm text-black/55">Players under 18 are never shown to sponsors.</p>
          <p className="mt-3 text-sm"><Link href="/business" className="font-semibold underline">What GSN offers your industry</Link> · <Link href="/demand" className="font-semibold underline">What clubs need now</Link></p>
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
  return <BrandSignupForm signedInAs={user?.email ?? null} />;
}
