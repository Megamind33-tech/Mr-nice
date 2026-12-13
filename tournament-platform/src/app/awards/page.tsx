import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { EditionFront } from "@/components/awards/edition";
import { AW, head } from "@/components/awards/ui";
import { getUser } from "@/lib/auth";
import { currentEdition } from "@/lib/awards-server";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `${BRAND.name} Awards`, description: `Nominate and vote for the players, clubs and moments of the year in the ${BRAND.name} Awards.` };

export default function Awards() {
  return <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16" style={{ color: AW.sage }}>Loading...</p>}><View /></Suspense>;
}

async function View() {
  await connection();
  const [e, user] = await Promise.all([currentEdition(), getUser()]);
  if (e) return <EditionFront e={e} signedIn={!!user} />;
  return (
    <main className="mx-auto max-w-6xl px-5 py-20">
      <h1 className="text-6xl sm:text-8xl" style={head}>The first {BRAND.name} Awards are coming</h1>
      <p className="mt-5 max-w-2xl text-lg" style={{ color: AW.sage }}>Players, clubs, coaches and moments from every level of the game, chosen by fans. Create a free account now to nominate when nominations open.</p>
      {!user && <Link href="/signup?next=/awards" className="mt-8 inline-flex min-h-12 items-center px-6 text-lg font-bold" style={{ background: AW.brass, color: AW.deep }}>Create a free account</Link>}
    </main>
  );
}
