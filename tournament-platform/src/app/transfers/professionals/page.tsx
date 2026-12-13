import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { SiteHeader } from "@/components/site-header";
import { BRAND } from "@/lib/brand";
import { formatMoney } from "@/lib/billing/rules";
import { RATE_UNITS, TEAM_ROLES, type TeamRole } from "@/lib/player-team";
import { findProfessionals } from "@/lib/player-team-data";

export const metadata: Metadata = { title: `Professionals for players | ${BRAND.name}`, description: "Nutritionists, social media managers, finance managers and other professionals who work for players." };
const PRO_ROLES = Object.entries(TEAM_ROLES).filter(([k]) => k !== "other");

export default function Professionals({ searchParams }: PageProps<"/transfers/professionals">) {
  return (
    <div className="min-h-screen bg-[#f5f6f1] text-black">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-10">
        <p className="text-sm"><Link href="/transfers" className="underline">Transfer market</Link></p>
        <h1 className="mk-h mt-2 text-5xl md:text-6xl">Professionals for players</h1>
        <p className="mt-2 max-w-2xl text-black/65">People players hire for their own team: nutritionists, social media and finance managers, fitness coaches and more. Part of the transfer market for clubs and players, not the fans&apos; marketplace. <Link href="/me/work" className="underline">List your services</Link>.</p>
        <Suspense fallback={<p className="mt-8 text-black/60">Loading...</p>}><List searchParams={searchParams} /></Suspense>
      </main>
    </div>
  );
}

async function List({ searchParams }: { searchParams: PageProps<"/transfers/professionals">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).slice(0, 60) : "");
  const f = { role: one("role") in TEAM_ROLES ? one("role") : "", country: one("country"), q: one("q") };
  const rows = await findProfessionals(f);
  return (
    <>
      <form className="mt-6 flex flex-wrap items-end gap-3" role="search">
        <div className="grid gap-1"><label htmlFor="p-role" className="text-[13px] font-medium text-black/75">Role</label>
          <select id="p-role" name="role" defaultValue={f.role} className="h-10 rounded-md border border-black/15 bg-white px-3 text-sm"><option value="">All roles</option>{PRO_ROLES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div className="grid gap-1"><label htmlFor="p-country" className="text-[13px] font-medium text-black/75">Country</label>
          <input id="p-country" name="country" defaultValue={f.country} maxLength={2} placeholder="ZM" className="h-10 w-20 rounded-md border border-black/15 bg-white px-3 text-sm" /></div>
        <div className="grid min-w-0 flex-1 gap-1"><label htmlFor="p-q" className="text-[13px] font-medium text-black/75">Search</label>
          <input id="p-q" name="q" defaultValue={f.q} placeholder="Name or qualification" className="h-10 rounded-md border border-black/15 bg-white px-3 text-sm" /></div>
        <button className="h-10 rounded-md bg-[#14160f] px-4 text-sm font-semibold text-white">Search</button>
      </form>
      {!rows.length ? <p className="mt-8 rounded-lg bg-white p-6 text-sm text-black/65 ring-1 ring-black/10">No professionals match yet. <Link href="/me/work" className="underline">List your services</Link> if you work with players.</p> : (
        <ul className="mt-6 grid gap-3 md:grid-cols-2">{rows.map((p) => (
          <li key={p.id}><Link href={`/transfers/professionals/${p.id}`} className="block h-full rounded-lg bg-white p-4 ring-1 ring-black/10 hover:ring-black/40">
            <span className="flex flex-wrap items-center gap-2"><b>{p.name}</b>{p.verified && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">Verified by GSN</span>}</span>
            <span className="block text-sm text-black/60">{TEAM_ROLES[p.role as TeamRole]}{p.city || p.country ? ` · ${[p.city, p.country].filter(Boolean).join(", ")}` : ""}</span>
            <span className="mt-2 block text-sm">{p.headline}</span>
            <span className="mt-2 block text-sm font-semibold tabular-nums">{p.rateMinor != null && p.currency && p.rateUnit !== "ask" ? `${formatMoney(p.rateMinor, p.currency)} ${RATE_UNITS[p.rateUnit as keyof typeof RATE_UNITS]}` : "Ask for a price"}</span>
          </Link></li>))}</ul>)}
    </>
  );
}
