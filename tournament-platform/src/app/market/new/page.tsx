import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createListing } from "@/app/actions/talent";
import { SiteHeader } from "@/components/site-header";
import { ListingForm } from "@/components/workspace/talent-forms";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `List in the marketplace | ${BRAND.name}` };

export default function NewListing() {
  return (
    <div className="min-h-screen bg-[#f5f6f1] text-black"><SiteHeader />
      <main className="mx-auto max-w-2xl px-5 py-10"><h1 className="mk-h text-5xl">List something</h1>
        <p className="mt-2 text-black/65">Offer a service or sell second-hand gear. Free to list. Club and player merch is sold from the club shop instead.</p>
        <div className="mt-6 rounded-lg border border-black/10 bg-white p-5"><Suspense fallback={<p className="text-black/60">Loading...</p>}><Form /></Suspense></div></main></div>
  );
}

async function Form() {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/market/new");
  return <ListingForm action={createListing} email={user.email} currency="USD" />;
}
