import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { MkHeader, MkFooter } from "@/components/marketing";
import { getDb, schema as S } from "@/db";
import { BRAND } from "@/lib/brand";
import { OPP_KINDS } from "@/lib/recruitment";

export const metadata: Metadata = { title: `Trials and opportunities | ${BRAND.name}`, description: "Real trials, vacancies and talent days published by teams. Free to apply." };
export const instant = false;

/** Public directory: only real, open opportunities that are for adults. Under-18 recruitment is shown inside a player's own account only. */
export default async function Directory() {
  await connection();
  const db = await getDb();
  const rows = await db.select({ o: S.opportunities, club: S.clubs.name, verified: S.clubs.verifiedAt }).from(S.opportunities).innerJoin(S.clubs, eq(S.clubs.id, S.opportunities.clubId))
    .where(and(eq(S.opportunities.status, "open"), eq(S.clubs.suspended, false), gte(S.opportunities.ageMin, 18), sql`(${S.opportunities.deadline} is null or ${S.opportunities.deadline} >= current_date)`)).orderBy(desc(S.opportunities.createdAt)).limit(60);
  return (
    <main className="mk bg-white text-black">
      <MkHeader />
      <section className="mx-auto max-w-3xl px-5 py-12">
        <h1 className="mk-h text-5xl md:text-6xl">Trials and opportunities</h1>
        <p className="mt-4 text-black/70">Published by teams. Free to apply. Nobody may charge you to be seen, tried out or signed.</p>
        <Link href="/join/player" className="mt-5 inline-flex h-12 items-center bg-[#c9f53b] px-6 font-bold uppercase text-black">Create your free player profile</Link>
        {rows.length === 0 ? <p className="mt-10 text-black/60">No opportunities are published right now. Create a profile and set yourself as open, and check back soon.</p> : (
          <ul className="mt-8 grid gap-3">{rows.map((r) => (
            <li key={r.o.id}><Link href={`/opportunities/${r.o.id}`} className="block min-w-0 border border-black/10 p-4 hover:border-black/40">
              <p className="text-xs">{OPP_KINDS[r.o.kind as keyof typeof OPP_KINDS]} · {r.verified ? "Verified by GSN" : "Not verified yet"}</p>
              <h2 className="mt-1 break-words font-semibold">{r.o.title}</h2>
              <p className="break-words text-sm text-black/70">{r.club} · {[r.o.city, r.o.country].filter(Boolean).join(", ")}</p></Link></li>))}</ul>)}
      </section>
      <MkFooter />
    </main>
  );
}
