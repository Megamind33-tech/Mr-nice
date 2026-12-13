import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { sendTransferOffer } from "@/app/actions/talent";
import { SiteHeader } from "@/components/site-header";
import { TransferTermsForm } from "@/components/workspace/talent-forms";
import { getUser } from "@/lib/auth";
import { getClubByOwner, getPlayerById } from "@/lib/data";
import { getDb, schema as S } from "@/db";
import { eq } from "drizzle-orm";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Make a transfer offer | ${BRAND.name}` };

export default function NewOffer({ searchParams }: PageProps<"/transfers/offers/new">) {
  return (
    <div className="min-h-screen bg-[#f5f6f1] text-black">
      <SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-3xl px-5 py-10 text-black/60">Loading...</p>}><Form searchParams={searchParams} /></Suspense>
    </div>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/transfers/offers/new">["searchParams"] }) {
  await connection();
  const id = (await searchParams).player;
  if (typeof id !== "string") notFound();
  const user = await getUser();
  if (!user) redirect(`/login?next=/transfers/offers/new?player=${id}`);
  const p = await getPlayerById(id);
  if (!p) notFound();
  if (!p.clubId) redirect(`/players/${p.id}#approach`); // a free agent has no club to pay a fee to
  const me = await getClubByOwner(user.id);
  const db = await getDb();
  const [seller] = await db.select({ currency: S.clubs.currency }).from(S.clubs).where(eq(S.clubs.id, p.clubId));
  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <p className="text-sm text-black/55"><Link href={`/players/${p.id}`} className="hover:underline">{p.name}</Link> / Offer</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight">Offer for {p.name}</h1>
      <p className="mt-2 text-black/65">To {p.clubName}. They accept, counter or decline within 14 days. If the clubs agree, {p.name.split(" ")[0]} is asked to agree before your club completes the move.</p>
      <div className="mt-6 rounded-lg border border-black/10 bg-white p-5">
        {!p.openToOffers ? <p className="text-black/65">{p.clubName} has not opened this player to offers.</p>
          : !me ? <p className="text-black/65">Only clubs can make offers. <Link href="/register" className="underline">Register your club</Link>, or sign in with your club account.</p>
          : me.id === p.clubId ? <p className="text-black/65">This is your own player.</p>
          : <TransferTermsForm action={sendTransferOffer.bind(null, p.id)} currency={seller.currency} submit="Send offer" />}
      </div>
    </main>
  );
}
