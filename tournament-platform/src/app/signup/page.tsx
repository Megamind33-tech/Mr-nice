import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Check } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SignupForm } from "@/components/auth-forms";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Create your account | ${BRAND.name}` };

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <main className="mx-auto grid max-w-5xl gap-12 px-5 py-16 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <h1 className="mk-h text-6xl md:text-7xl">Follow the game</h1>
          <p className="mt-5 text-lg text-black/70">For fans and players. Free, no card needed.</p>
          <ul className="mt-8 space-y-3">
            {["Like and share clips", "Follow players and clubs", "Players: create your football profile, no club needed"].map((x) => (
              <li key={x} className="flex gap-3"><Check className="mt-1 size-5 shrink-0 text-black" />{x}</li>
            ))}
          </ul>
        </div>
        <div className="border border-black/10 bg-[#f4f5ef] p-8">
          <Suspense fallback={<SignupForm />}><WithNext searchParams={searchParams} /></Suspense>
          <p className="mt-6 text-center text-sm text-black/60">Already have an account? <Link href="/login" className="font-semibold text-black hover:underline">Sign in</Link></p>
          <p className="mt-3 text-center text-sm text-black/60">Running a club? <Link href="/register" className="font-semibold text-black hover:underline">Register your club</Link></p>
        </div>
      </main>
    </div>
  );
}

async function WithNext({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { next } = await searchParams;
  return <SignupForm next={typeof next === "string" ? next : undefined} />;
}
