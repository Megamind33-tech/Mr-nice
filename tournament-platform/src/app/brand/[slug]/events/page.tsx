import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Empty, PageHead, btnLime } from "@/components/workspace/ui";
import { brandFor, sponsorableEvents } from "@/lib/brand-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Find tournaments and competitions | ${BRAND.name}` };

export default async function FindEvents({ params, searchParams }: PageProps<"/brand/[slug]/events">) {
  await connection();
  const { slug } = await params;
  const ctx = await brandFor(slug);
  if (!ctx) notFound();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const rows = await sponsorableEvents(q || undefined);
  const b = `/brand/${slug}`;
  return (
    <>
      <PageHead title="Tournaments and competitions" sub="Club-run tournaments and association competitions that are open or running. Sponsor naming rights, ground boards, social posts or in-video ads. Shirts stay with the teams." />
      <form role="search" className="mb-4 flex flex-wrap gap-2"><label className="sr-only" htmlFor="eq">Search</label>
        <input id="eq" name="q" defaultValue={q} placeholder="Name or organiser" className="h-9 rounded-md border border-black/15 bg-white px-3 text-sm" />
        <button className="h-9 rounded-md bg-[#14160f] px-3.5 text-sm font-semibold text-white">Search</button></form>
      {!rows.length ? <Empty title={q ? "Nothing matches" : "No open tournaments or competitions"} body={q ? "Try another name." : "They appear here once an organiser opens one."} /> : (
        <ul className="grid gap-3 md:grid-cols-2">{rows.map((e) => (
          <li key={`${e.kind}-${e.id}`} className="flex flex-col gap-2 rounded-lg border border-black/10 bg-white p-4">
            <div className="min-w-0"><p className="text-xs text-black/55">{e.kind === "tournament" ? "Tournament" : "Competition"}{e.where ? ` · ${e.where}` : ""}</p>
              <Link href={e.kind === "tournament" ? `/tournaments/${e.id}` : `/competitions/${e.id}`} className="font-semibold hover:underline">{e.name}</Link>
              <p className="text-sm text-black/60">{e.sub}</p></div>
            <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm text-black/60">{e.packages ? `${e.packages} sponsorship package${e.packages === 1 ? "" : "s"}` : "No packages yet: make an offer"}</span>
              <Link href={`${b}/offers/new?${e.kind}=${e.id}`} className={btnLime}>Send offer</Link></div>
          </li>))}</ul>)}
    </>
  );
}
