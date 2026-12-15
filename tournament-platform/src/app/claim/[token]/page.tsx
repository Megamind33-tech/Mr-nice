import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { SiteHeader } from "@/components/site-header";
import { claimProfile } from "@/app/actions/player";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { maskEmail } from "@/lib/player-id";

export const metadata: Metadata = { title: `Claim your profile | ${BRAND.name}`, robots: { index: false } };

export default function ClaimPage({ params }: PageProps<"/claim/[token]">) {
  return (
    <div className="min-h-screen bg-white text-black"><SiteHeader />
      <main className="mx-auto max-w-xl px-5 py-16"><Suspense fallback={<p className="text-black/60">Loading...</p>}><Body params={params} /></Suspense></main>
    </div>
  );
}

async function Body({ params }: { params: Promise<{ token: string }> }) {
  await connection(); // per visitor
  const { token } = await params;
  const db = await getDb();
  const [p] = await db.select({ p: S.players, club: S.clubs.name, agency: S.agencies.name }).from(S.players).leftJoin(S.clubs, eq(S.clubs.id, S.players.clubId)).leftJoin(S.agencies, eq(S.agencies.id, S.players.addedByAgencyId))
    .where(eq(S.players.claimTokenHash, createHash("sha256").update(token).digest("hex")));
  if (!p || p.p.userId || !p.p.claimExpiresAt || p.p.claimExpiresAt < new Date())
    return <><h1 className="mk-h text-5xl">Link not valid</h1><p className="mt-4 text-black/70">This link has expired or was already used. Ask whoever invited you for a new one.</p></>;
  const user = await getUser();
  const mine = user ? (await db.select({ id: S.players.id }).from(S.players).where(eq(S.players.userId, user.id)))[0] : null;
  const next = encodeURIComponent(`/claim/${token}`);
  return (
    <>
      <h1 className="mk-h text-5xl">Are you {p.p.name}?</h1>
      <p className="mt-3 text-black/70">{p.club ?? p.agency ?? "GSN"} invited you to run your own channel: your clips, your story, and followers of your game.{!p.club && p.agency ? ` Accepting also confirms ${p.agency} as your agent; you can end that at any time in Agents.` : ""}</p>
      <div className="mt-8 border border-black/10 bg-[#f4f5ef] p-8">
        {!user ? (
          <div className="grid gap-4">
            <Link href={`/signup?next=${next}`} className="mk-h h-12 bg-[#c9f53b] px-6 py-2 text-center text-xl text-black hover:bg-black hover:text-white">Create my account</Link>
            <p className="text-center text-sm text-black/60">Already have one? <Link href={`/login?next=${next}`} className="font-semibold text-black hover:underline">Sign in</Link></p>
          </div>
        ) : p.p.inviteEmail && p.p.inviteEmail !== user.email.toLowerCase() ? (
          <p className="text-black/70">This invite was sent to {maskEmail(p.p.inviteEmail)}. You are signed in as <b className="text-black">{user.email}</b>. Sign out and use that email address, or ask for a new invite to this one.</p>
        ) : mine ? (
          <p className="text-black/70">Your account already runs a player profile. Sign in with another account to claim this one.</p>
        ) : (
          <form action={claimProfile.bind(null, token)} className="grid gap-4">
            <p className="text-black/70">Signed in as <b className="text-black">{user.email}</b>.</p>
            <div className="border-l-[3px] border-black/20 pl-3 text-sm text-black/70">
              <p className="font-semibold text-black">How your game data is used</p>
              <p>Your club may measure your speed, distance and actions from match and training video and work out a rating. You see all of it in your studio and can ask your coach about any number, download it, hide it from the public, or erase it. Match numbers can appear on your public profile and the match card; training numbers stay with your club. If you are under 18, nothing about you is public unless a parent or guardian has consented. By claiming, you accept this.</p>
            </div>
            <button className="mk-h h-12 bg-[#c9f53b] px-6 text-xl text-black transition hover:bg-black hover:text-white">This is me: claim my profile</button>
          </form>
        )}
      </div>
    </>
  );
}
