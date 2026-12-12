import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { and, desc, eq, inArray } from "drizzle-orm";
import { clubAnswerRepresentation, endRepresentation, recordRepGuardian } from "@/app/actions/talent";
import { ActButton } from "@/components/workspace/forms";
import { GuardianForm } from "@/components/workspace/talent-forms";
import { btnPrimary, Empty, PageHead, Panel } from "@/components/workspace/ui";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { ageOn } from "@/lib/slug";
import { AGENCY_KINDS, type AgencyKind } from "@/lib/talent";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Agents and scouts | ${BRAND.name}` };

export default async function ClubAgents() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login");
  const db = await getDb();
  const reps = await db.select({ r: S.representations, p: { id: S.players.id, name: S.players.name, dob: S.players.dateOfBirth, userId: S.players.userId }, a: { name: S.agencies.name, kind: S.agencies.kind, licenceNumber: S.agencies.licenceNumber, licenceAuthority: S.agencies.licenceAuthority, verifiedAt: S.agencies.verifiedAt, contactEmail: S.agencies.contactEmail } })
    .from(S.representations).innerJoin(S.players, eq(S.players.id, S.representations.playerId)).innerJoin(S.agencies, eq(S.agencies.id, S.representations.agencyId))
    .where(and(eq(S.players.clubId, ctx.club.id), inArray(S.representations.status, ["requested", "active"]))).orderBy(desc(S.representations.createdAt));
  const pending = reps.filter((x) => x.r.status === "requested"), active = reps.filter((x) => x.r.status === "active");
  return (
    <>
      <PageHead title="Agents and scouts" sub="Agents asking to represent your players, and who represents whom. Players who run their own profile answer themselves." actions={<Link href="/dashboard/scouting" className={btnPrimary}>Shared scouting reports</Link>} />
      <div className="grid gap-6">
        <Panel title={`Waiting for an answer (${pending.length})`}>
          {!pending.length ? <p className="text-sm text-black/55">No requests.</p> : <ul className="grid gap-4">{pending.map(({ r, p, a }) => {
            const minor = ageOn(p.dob) < 18;
            return (
              <li key={r.id} className="rounded-md border border-black/10 p-4 text-sm">
                <p><b>{a.name}</b> ({AGENCY_KINDS[a.kind as AgencyKind]}, licence {a.licenceNumber} · {a.licenceAuthority}{a.verifiedAt ? ", verified" : ""}) wants to represent <b>{p.name}</b>{minor ? " (under 18)" : ""}.</p>
                {r.message && <p className="mt-2 whitespace-pre-line text-black/75">{r.message}</p>}
                <p className="mt-1 text-xs text-black/55">Contact: {a.contactEmail}</p>
                <div className="mt-3">
                  {minor ? (p.userId && !r.playerConsentAt ? <p className="text-black/60">{p.name} answers first from their account. Then record a parent or guardian&apos;s consent here.</p>
                    : <><p className="mb-2 text-black/65">{p.userId ? `${p.name} agreed. ` : ""}A parent or guardian must consent before an agent can represent a player under 18.</p><GuardianForm action={recordRepGuardian.bind(null, r.id)} /></>)
                    : p.userId ? <p className="text-black/60">{p.name} runs their own profile and answers this themselves.</p>
                    : <div className="flex flex-wrap gap-2"><ActButton act={clubAnswerRepresentation.bind(null, r.id, true)} className={btnPrimary} confirm={`Confirm you hold ${p.name}'s signed agreement to be represented by ${a.name}.`}>Player agrees (signed)</ActButton><ActButton act={clubAnswerRepresentation.bind(null, r.id, false)}>Player declines</ActButton></div>}
                </div>
              </li>);
          })}</ul>}
        </Panel>
        <Panel title={`Represented players (${active.length})`}>
          {!active.length ? <Empty title="None of your players has an agent" /> : <ul className="divide-y divide-black/5">{active.map(({ r, p, a }) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm"><span><b>{p.name}</b> · {a.name} · since {r.playerConsentAt?.toISOString().slice(0, 10)}{r.guardianName ? ` · guardian: ${r.guardianName}` : ""}</span>
              {!p.userId && <ActButton act={endRepresentation.bind(null, r.id)} confirm={`End ${a.name}'s representation of ${p.name}? Only do this on the player's written request.`}>End</ActButton>}</li>))}</ul>}
        </Panel>
      </div>
    </>
  );
}
