import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { desc, eq } from "drizzle-orm";
import { EditionFront } from "@/components/awards/edition";
import { AW, AwCta, Laurel, Spotlight, cond, foil, head } from "@/components/awards/ui";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { currentEdition, type Edition } from "@/lib/awards-server";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `${BRAND.name} Awards`, description: `Nominate and vote for the players, clubs and moments of the year in the ${BRAND.name} Awards.` };

export default function Awards() {
  return <Suspense fallback={<div className="min-h-[88vh]" aria-busy="true" />}><View /></Suspense>;
}

async function View() {
  await connection();
  const [e, user] = await Promise.all([currentEdition(), getUser()]);
  if (e) return <EditionFront e={e} signedIn={!!user} />;
  // Nothing open yet: show the edition being prepared, so fans can see what's coming.
  const [draft] = await (await getDb()).select().from(S.awardEditions).where(eq(S.awardEditions.stage, "draft")).orderBy(desc(S.awardEditions.createdAt)).limit(1);
  if (draft) return <EditionFront e={draft as Edition} signedIn={!!user} />;
  return (
    <main><Spotlight tall>
      <div className="mx-auto flex max-w-4xl flex-col items-center px-5 pb-20 pt-36 text-center">
        <Laurel className="size-24" />
        <p className="mt-6" style={{ ...cond, color: AW.gold }}>Coming soon</p>
        <h1 className="mt-3 text-6xl sm:text-8xl" style={{ ...head, ...foil }}>{BRAND.name} Awards</h1>
        <p className="mt-6 max-w-2xl text-lg" style={{ color: AW.mist }}>Players, clubs, coaches and moments from every level of the game, chosen by fans.</p>
        {!user && <div className="mt-9"><AwCta href="/signup?next=/awards">Create a free account</AwCta></div>}
      </div>
    </Spotlight></main>
  );
}
