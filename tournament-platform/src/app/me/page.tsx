/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { SiteHeader } from "@/components/site-header";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `My account | ${BRAND.name}` };

export default function MePage() {
  return (
    <div className="min-h-screen bg-white text-black"><SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16 text-black/60">Loading...</p>}><Body /></Suspense>
    </div>
  );
}

async function Body() {
  await connection(); // personal
  const user = await getUser();
  if (!user) redirect("/login?next=/me");
  const db = await getDb();
  const [[me], follows] = await Promise.all([
    db.select({ p: S.players, club: S.clubs.name, clubSlug: S.clubs.slug }).from(S.players).innerJoin(S.clubs, eq(S.clubs.id, S.players.clubId)).where(eq(S.players.userId, user.id)),
    db.select({ id: S.players.id, name: S.players.name, photoKey: S.players.photoKey }).from(S.playerFollows).innerJoin(S.players, eq(S.players.id, S.playerFollows.playerId))
      .where(eq(S.playerFollows.userId, user.id)).orderBy(desc(S.playerFollows.createdAt)).limit(60),
  ]);
  if (me) redirect("/player");

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="mk-h text-lg text-black">My account</p><h1 className="mk-h text-5xl md:text-6xl">Following</h1><p className="mt-2 text-black/60">{user.email}</p></div>
        <Link href="/feed" className="mk-h bg-[#c9f53b] px-6 py-3 text-xl text-black hover:bg-black hover:text-white">Watch clips</Link>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        {(
          <section className="border border-black/10 bg-[#f4f5ef] p-6">
            <h2 className="mk-h text-3xl">Are you a player?</h2>
            <p className="mt-2 text-black/70">Ask your club to send you a claim link from their dashboard. Open it while signed in to run your own channel.</p>
          </section>
        )}
        <section className="border border-black/10 bg-[#f4f5ef] p-6">
          <h2 className="mk-h text-3xl">Players I follow</h2>
          {follows.length ? (
            <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">{follows.map((f) => (
              <li key={f.id}><Link href={`/players/${f.id}`} className="flex items-center gap-3 hover:underline">
                {f.photoKey ? <img src={`/media/${f.photoKey}`} alt="" className="size-10 rounded-full object-cover" /> : <span className="size-10 rounded-full bg-black/10" />}<span className="font-semibold">{f.name}</span></Link></li>))}</ul>
          ) : <p className="mt-3 border border-dashed border-black/20 p-6 text-center text-black/60">Follow players from their channel or the clips feed.</p>}
        </section>
      </div>
    </main>
  );
}
