import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { IdSearch } from "@/components/identity/id-search";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Find a player by ID | ${BRAND.name}`, robots: { index: false } };

export default function FindById() {
  return (
    <div className="min-h-screen bg-[#f5f6f1] text-black">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-10">
        <p className="text-sm"><Link href="/transfers" className="underline">Transfer market</Link></p>
        <h1 className="mk-h mt-2 text-5xl">Find a player by ID</h1>
        <p className="mt-2 max-w-2xl text-black/65">Check whether a player is already on GSN before you register or sign them. One person has one profile, so records, stats and transfers can&apos;t be faked with a second one. For clubs, agents and associations; exact numbers only.</p>
        <div className="mt-8"><IdSearch /></div>
      </main>
    </div>
  );
}
