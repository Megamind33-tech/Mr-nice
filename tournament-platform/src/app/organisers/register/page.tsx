import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Check } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { OrganiserForm } from "@/components/org-forms";
import { getUser } from "@/lib/auth";
import { getSports } from "@/lib/org-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Register your association or league | ${BRAND.name}` };

export default function OrganiserRegisterPage() {
  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <main className="mx-auto grid max-w-5xl gap-12 px-5 py-16 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <h1 className="mk-h text-6xl md:text-7xl">Run your leagues here</h1>
          <p className="mt-5 text-lg text-black/70">For associations, federations and tournament organisers. Set up your seasons and competitions, and let clubs sign up.</p>
          <ul className="mt-8 space-y-3">
            {["Seasons with registration windows", "Leagues, cups and group stages", "Football, netball, basketball, rugby and more", "Free to start. No card needed."].map((x) => (
              <li key={x} className="flex gap-3"><Check className="mt-1 size-5 shrink-0 text-black" />{x}</li>
            ))}
          </ul>
        </div>
        <div className="border border-black/10 bg-[#f4f5ef] p-8">
          <Suspense fallback={<p className="text-black/60">Loading...</p>}><Form /></Suspense>
          <p className="mt-6 text-center text-sm text-black/60">Registering a club instead? <Link href="/register" className="font-semibold text-black hover:underline">Register a club</Link></p>
        </div>
      </main>
    </div>
  );
}

async function Form() {
  await connection(); // private, live data: always render per request
  const user = await getUser();
  const sports = await getSports();
  return <OrganiserForm sports={sports.map((s) => ({ id: s.id, name: s.name }))} signedInAs={user?.email ?? null} />;
}
