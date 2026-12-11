import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { getUser } from "@/lib/auth";
import { getMyOrgs, ORG_KINDS } from "@/lib/org-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `My organisations | ${BRAND.name}` };

export default function OrgsPage() {
  return (
    <div className="min-h-screen bg-white text-black"><SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="mk-h text-lg text-black">Organiser HQ</p><h1 className="mk-h text-5xl md:text-6xl">My organisations</h1></div>
          <Link href="/organisers/register" className="mk-h bg-[#c9f53b] px-6 py-3 text-xl text-black hover:bg-black hover:text-white">Register an organisation</Link></div>
        <Suspense fallback={<p className="mt-10 text-black/60">Loading...</p>}><List /></Suspense>
      </main></div>
  );
}

async function List() {
  await connection(); // private, live data: always render per request
  const user = await getUser();
  if (!user) redirect("/login");
  const orgs = await getMyOrgs(user.id);
  if (orgs.length === 1) redirect(`/org/${orgs[0].slug}`);
  if (!orgs.length) return <p className="mt-10 border border-dashed border-black/20 p-10 text-center text-black/60">You are not part of an association or organiser yet. Register one to set up seasons and competitions.</p>;
  return (
    <ul className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">{orgs.map((o) => (
      <li key={o.id}><Link href={`/org/${o.slug}`} className="block h-full border border-black/10 bg-[#f4f5ef] p-6 transition hover:border-black">
        <h2 className="mk-h text-3xl">{o.name}</h2><p className="mt-1 text-sm text-black/60">{ORG_KINDS[o.kind as keyof typeof ORG_KINDS] ?? o.kind}</p></Link></li>))}</ul>
  );
}
