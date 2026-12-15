import type { Metadata } from "next";
import { createHash } from "node:crypto";
import { connection } from "next/server";
import { eq } from "drizzle-orm";
import { SiteHeader } from "@/components/site-header";
import { getDb, schema as S } from "@/db";
import { answerGuardian } from "@/app/actions/guardian";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Guardian confirmation | ${BRAND.name}`, robots: { index: false, follow: false } };
export const instant = false;

/** What a parent or guardian reads before confirming a young player's profile. No account needed: the link is the proof. */
export default async function GuardianPage({ params, searchParams }: PageProps<"/guardian/[token]">) {
  await connection();
  const { token } = await params;
  const { done } = await searchParams;
  const [p] = /^[\w-]{20,40}$/.test(token) ? await (await getDb()).select().from(S.players).where(eq(S.players.guardianTokenHash, createHash("sha256").update(token).digest("hex"))) : [];
  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-5 py-14">
        {done ? (
          <><h1 className="mk-h text-5xl">{done === "yes" ? "Thank you. Confirmed." : "Understood. Nothing is shared."}</h1>
            <p className="mt-4 text-black/70">{done === "yes" ? "The profile can now appear to teams in line with the privacy choices the player makes. You can withdraw consent at any time by writing to GSN support." : "The profile stays private and no one can contact the player through GSN."}</p></>
        ) : !p ? (
          <><h1 className="mk-h text-5xl">This link is no longer valid</h1><p className="mt-4 text-black/70">It may already have been used. If you still need to confirm a profile, ask the player to register again or contact GSN support.</p></>
        ) : (
          <>
            <h1 className="mk-h text-5xl">Confirm {p.name}&apos;s football profile</h1>
            <p className="mt-4 text-black/70">{p.name} has created a football profile on {BRAND.name} and named you, {p.guardianName}, as their parent or guardian. They are under 18, so nothing is public and no team can contact them until you decide.</p>
            <h2 className="mt-8 text-lg font-bold">If you confirm</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-black/75">
              <li>Teams and organisers that GSN has verified may see the profile and may contact {p.name} through GSN, with you able to see messages.</li>
              <li>The exact address and contact details are never shown. Only town and country are.</li>
              <li>No unknown adult can message {p.name} privately. {BRAND.name} never promises trials, contracts or transfers, and never asks a young player for payment to be seen.</li>
              <li>You can withdraw consent at any time and the profile goes private again.</li>
            </ul>
            <form action={answerGuardian.bind(null, token)} className="mt-8 flex flex-wrap gap-3">
              <button name="answer" value="confirm" className="h-12 bg-[#c9f53b] px-6 font-bold text-black hover:bg-black hover:text-white">I am the guardian and I confirm</button>
              <button name="answer" value="refuse" className="h-12 border border-black/30 px-6 font-semibold hover:bg-black/5">I do not consent</button>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
