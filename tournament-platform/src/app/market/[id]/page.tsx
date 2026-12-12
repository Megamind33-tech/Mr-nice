import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { sendMarketEnquiry } from "@/app/actions/talent";
import { SiteHeader } from "@/components/site-header";
import { ReportButton } from "@/components/report-button";
import { EnquiryForm } from "@/components/workspace/talent-forms";
import { getUser } from "@/lib/auth";
import { listingById } from "@/lib/talent-data";
import { CONDITIONS, GEAR_CATEGORIES, SERVICE_CATEGORIES } from "@/lib/talent";
import { listingPrice } from "@/components/talent-bits";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Marketplace | ${BRAND.name}` };

export default function Listing({ params }: PageProps<"/market/[id]">) {
  return <div className="min-h-screen bg-[#f5f6f1] text-black"><SiteHeader /><Suspense fallback={<p className="mx-auto max-w-5xl px-5 py-10 text-black/60">Loading...</p>}><Body params={params} /></Suspense></div>;
}

async function Body({ params }: { params: PageProps<"/market/[id]">["params"] }) {
  await connection();
  const l = await listingById((await params).id);
  const user = await getUser();
  const mine = Boolean(user && l && l.sellerId === user.id);
  if (!l || (!mine && (l.hidden || l.status === "paused"))) notFound();
  const cats: Record<string, string> = l.kind === "service" ? SERVICE_CATEGORIES : GEAR_CATEGORIES;
  return (
      <main className="mx-auto grid max-w-5xl gap-8 px-5 py-10 lg:grid-cols-[1.5fr_1fr]">
        <article>
          <Link href={`/market?tab=${l.kind === "service" ? "services" : "gear"}`} className="text-sm underline">Back to the marketplace</Link>
          <p className="mt-4 text-xs uppercase tracking-wide text-black/50">{cats[l.category] ?? l.category}{l.condition ? ` · ${CONDITIONS[l.condition as keyof typeof CONDITIONS]}` : ""}{l.size ? ` · size ${l.size}` : ""}</p>
          <h1 className="mk-h mt-1 text-5xl">{l.title}</h1>
          <p className="mt-2 text-2xl font-semibold">{listingPrice(l)}</p>
          {l.status === "sold" && <p className="mt-2 inline-block rounded bg-black px-2 py-1 text-sm text-white">Sold</p>}
          <p className="mt-1 text-sm text-black/60">{[l.city, l.country].filter(Boolean).join(", ")} · listed {l.createdAt.toISOString().slice(0, 10)}</p>
          <p className="mt-6 whitespace-pre-line">{l.description}</p>
          {!mine && <ReportButton type="listing" id={l.id} className="mt-8 text-black/55" />}
        </article>
        <aside className="h-fit border border-black/10 bg-white p-5">
          {mine ? <p className="text-sm">This is your listing. <Link href="/me/listings" className="underline">Manage it and read messages</Link>.</p>
            : l.status !== "active" ? <p className="text-black/60">This listing is no longer available.</p>
            : !user ? <p className="text-black/70"><Link href={`/login?next=/market/${l.id}`} className="font-semibold underline">Sign in</Link> to message the seller.</p>
            : <><h2 className="mk-h text-2xl">Message the seller</h2><div className="mt-3"><EnquiryForm action={sendMarketEnquiry.bind(null, l.id)} /></div></>}
        </aside>
      </main>
  );
}
