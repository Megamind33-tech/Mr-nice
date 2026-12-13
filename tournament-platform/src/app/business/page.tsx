import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { SiteHeader } from "@/components/site-header";
import { industries, industryDemand } from "@/lib/demand-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `GSN for business | ${BRAND.name}`, description: "How hotels, transport, catering, health, construction, media, finance and insurance businesses work with clubs on GSN." };

export default function Business() {
  return (
    <div className="min-h-screen bg-[#f5f6f1] text-black"><SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-10">
        <h1 className="mk-h text-5xl md:text-6xl">GSN for business</h1>
        <p className="mt-2 max-w-3xl text-black/65">Clubs, academies and tournaments on GSN buy, advertise and look for sponsors every week. Pick your industry to see what they need now and what working with them costs.</p>
        <Suspense fallback={<p className="mt-8 text-black/60">Loading...</p>}><List /></Suspense>
        <p className="mt-8 text-sm"><Link href="/demand" className="font-semibold underline">See everything clubs need</Link> · <Link href="/brands/register" className="font-semibold underline">Register your business</Link></p>
      </main>
    </div>
  );
}

async function List() {
  await connection();
  const list = await industries();
  const counts = await Promise.all(list.map((t) => industryDemand(t.needKinds)));
  return (
    <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{list.map((t, i) => (
      <li key={t.key}><Link href={`/business/${t.key}`} className="block h-full border border-black/10 bg-white p-5 hover:border-black/40">
        <h2 className="mk-h text-2xl">{t.name}</h2>
        <p className="mt-2 text-sm text-black/70">{t.offer}</p>
        <p className="mt-3 text-sm font-semibold">{t.needKinds.length ? `${counts[i].needs} open need${counts[i].needs === 1 ? "" : "s"} from ${counts[i].clubs} club${counts[i].clubs === 1 ? "" : "s"}` : "Reach clubs through campaigns"}</p>
      </Link></li>))}</ul>
  );
}
