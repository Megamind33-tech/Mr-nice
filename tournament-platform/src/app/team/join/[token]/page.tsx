import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { answerTeamInvite } from "@/app/actions/player-team";
import { SiteHeader } from "@/components/site-header";
import { ActButton } from "@/components/workspace/forms";
import { btnLime } from "@/components/workspace/ui";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { maskEmail } from "@/lib/player-id";
import { TEAM_ROLES, type TeamRole } from "@/lib/player-team";

export const metadata: Metadata = { title: `Join a player's team | ${BRAND.name}`, robots: { index: false } };

export default function JoinTeam({ params }: PageProps<"/team/join/[token]">) {
  return (
    <div className="min-h-screen bg-white text-black"><SiteHeader />
      <main className="mx-auto max-w-xl px-5 py-16"><Suspense fallback={<p className="text-black/60">Loading...</p>}><Body params={params} /></Suspense></main>
    </div>
  );
}

async function Body({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const [r] = await (await getDb()).select({ m: S.playerTeamMembers, player: S.players.name }).from(S.playerTeamMembers).innerJoin(S.players, eq(S.players.id, S.playerTeamMembers.playerId))
    .where(eq(S.playerTeamMembers.tokenHash, createHash("sha256").update(token).digest("hex")));
  const user = await getUser();
  if (r && r.m.status !== "invited" && user && r.m.userId === user.id)
    return <><h1 className="mk-h text-5xl">{r.m.status === "active" ? `You are on ${r.player}'s team` : "You declined"}</h1><p className="mt-4 text-black/70"><Link href="/me/work" className="underline">Work for players</Link> shows what you can do for them.</p></>;
  if (!r || r.m.status !== "invited") return <><h1 className="mk-h text-5xl">Invite not valid</h1><p className="mt-4 text-black/70">It was already answered or withdrawn. Ask the player for a new one.</p></>;
  const next = encodeURIComponent(`/team/join/${token}`);
  return (
    <>
      <h1 className="mk-h text-5xl">{r.player} invited you</h1>
      <p className="mt-3 text-black/70">to be their {(TEAM_ROLES[r.m.role as TeamRole] ?? "team member").toLowerCase()} on GSN.{r.m.note ? ` “${r.m.note}”` : ""}</p>
      <p className="mt-2 text-sm text-black/60">Access: {[r.m.canChannel && "edit their channel", r.m.canMoney && "see their earnings and pay out to their own account"].filter(Boolean).join(", ") || "none on GSN"}. They can change or end it at any time.</p>
      <div className="mt-8 rounded-lg bg-[#f4f5ef] p-6">
        {!user ? <p><Link href={`/signup?next=${next}`} className="font-semibold underline">Create an account</Link> or <Link href={`/login?next=${next}`} className="font-semibold underline">sign in</Link> with {maskEmail(r.m.email)} to answer.</p>
          : user.email.toLowerCase() !== r.m.email ? <p className="text-black/70">This invite was sent to {maskEmail(r.m.email)}. You are signed in as <b className="text-black">{user.email}</b>. Sign in with that email to answer.</p>
          : <div className="flex flex-wrap gap-2"><ActButton act={answerTeamInvite.bind(null, r.m.id, true)} className={btnLime}>Accept</ActButton><ActButton act={answerTeamInvite.bind(null, r.m.id, false)}>Decline</ActButton></div>}
      </div>
      <p className="mt-4 text-sm"><Link href="/me/work" className="underline">Work for players</Link></p>
    </>
  );
}
