import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { BadgeCheck } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { publicAssociation } from "@/lib/association-public";
import { ORG_KINDS } from "@/lib/org-data";
import { BRAND } from "@/lib/brand";
import { formatMoney } from "@/lib/billing/rules";

export const metadata: Metadata = { title: `Association | ${BRAND.name}` };
const STATUS: Record<string, string> = { registration: "Entries open", scheduled: "Fixtures out", in_progress: "Playing now", completed: "Finished" };

export default function Association({ params }: PageProps<"/associations/[slug]">) {
  return (
    <div className="min-h-screen bg-[#f4f5ef] text-black"><SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-10"><Suspense fallback={<p className="text-black/60">Loading...</p>}><Body params={params} /></Suspense></main>
    </div>
  );
}

async function Body({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const a = await publicAssociation((await params).slug);
  if (!a) notFound();
  const { org } = a;
  const site = org.website && /^https?:\/\//.test(org.website) ? org.website : null;
  return (
    <>
      <title>{`${org.name} | ${BRAND.name}`}</title>
      <p className="text-sm font-semibold text-black/55">{ORG_KINDS[org.kind as keyof typeof ORG_KINDS] ?? "Association"}{org.country ? `, ${org.country}` : ""}</p>
      <h1 className="text-3xl font-bold tracking-tight">{org.name}</h1>
      {site && <a href={site} rel="noopener noreferrer nofollow" target="_blank" className="mt-2 inline-block text-sm underline">{site.replace(/^https?:\/\//, "")}</a>}

      {a.events.length > 0 && <section className="mt-8" aria-labelledby="tix-h"><h2 id="tix-h" className="mb-3 text-lg font-semibold">Tickets on sale</h2>
        <ul className="divide-y divide-black/5 rounded-lg border border-black/10 bg-white">{a.events.map((e) => (
          <li key={e.id}><Link href={`/tickets/${e.id}`} className="flex min-h-11 items-center gap-3 px-4 py-2 text-sm hover:bg-black/[.02]"><span className="min-w-0 flex-1"><span className="block font-medium">{e.title}</span>
            <span className="text-black/55">{e.startsAt.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {e.venue}</span></span>
            <span className="font-semibold tabular-nums">{formatMoney(e.priceMinor, e.currency)}</span></Link></li>))}</ul>
      </section>}

      <section className="mt-8" aria-labelledby="comp-h"><h2 id="comp-h" className="mb-3 text-lg font-semibold">Leagues and cups</h2>
        {a.editions.length ? <ul className="divide-y divide-black/5 rounded-lg border border-black/10 bg-white">{a.editions.map((e) => (
          <li key={e.id}><Link href={`/competitions/${e.id}`} className="flex min-h-11 items-center gap-3 px-4 py-2 text-sm hover:bg-black/[.02]"><span className="min-w-0 flex-1 font-medium">{e.competition} <span className="font-normal text-black/55">{e.season}</span></span>
            <span className="text-xs text-black/60">{STATUS[e.status] ?? ""}</span></Link></li>))}</ul>
          : <p className="text-sm text-black/60">No competitions published yet.</p>}
      </section>

      {a.verified.length > 0 && <section className="mt-8" aria-labelledby="ver-h"><h2 id="ver-h" className="mb-1 text-lg font-semibold">Campaigns it verified</h2>
        <p className="mb-3 text-sm text-black/60">The association checked these are real and run by member clubs. Each club reports its own spending.</p>
        <ul className="grid gap-2">{a.verified.map((v) => (
          <li key={`${v.clubSlug}-${v.title}`} className="flex items-center gap-2 text-sm"><BadgeCheck className="size-4 shrink-0 text-emerald-700" aria-hidden /><Link href={`/clubs/${v.clubSlug}/support`} className="underline">{v.title}</Link><span className="text-black/55">{v.club}</span></li>))}</ul>
      </section>}

      <section className="mt-8" aria-labelledby="club-h"><h2 id="club-h" className="mb-3 text-lg font-semibold">Member clubs ({a.clubs.length})</h2>
        {a.clubs.length ? <ul className="flex flex-wrap gap-2">{a.clubs.map((c) => (
          <li key={c.slug}><Link href={`/clubs/${c.slug}`} className="inline-flex min-h-9 items-center rounded-full border border-black/15 bg-white px-3 text-sm hover:border-black/40">{c.name}</Link></li>))}</ul>
          : <p className="text-sm text-black/60">No member clubs approved yet.</p>}
      </section>
    </>
  );
}
