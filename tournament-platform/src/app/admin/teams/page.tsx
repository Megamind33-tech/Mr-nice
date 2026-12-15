import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { decideVerification, removeVerification } from "@/app/actions/safeguarding";
import { TEAM_KINDS } from "@/lib/recruitment";

export const metadata: Metadata = { title: "Team verification | Admin", robots: { index: false } };
export default function AdminTeams() { return <Suspense fallback={<p className="py-16 text-black/60">Loading...</p>}><Queue /></Suspense>; }

async function Queue() {
  await connection();
  if (!(await requireAdmin())) return <div className="py-16"><h1 className="mk-h text-4xl">Not available</h1></div>;
  const db = await getDb();
  const reqs = await db.select({ r: S.teamVerificationRequests, club: S.clubs.name, kind: S.clubs.kind, city: S.clubs.city, country: S.clubs.country, slug: S.clubs.slug }).from(S.teamVerificationRequests).innerJoin(S.clubs, eq(S.clubs.id, S.teamVerificationRequests.clubId)).orderBy(desc(S.teamVerificationRequests.createdAt)).limit(100);
  const verified = await db.select({ id: S.clubs.id, name: S.clubs.name, at: S.clubs.verifiedAt }).from(S.clubs).where(eq(S.clubs.suspended, false)).orderBy(desc(S.clubs.verifiedAt)).limit(50);
  return (
    <div>
      <h1 className="mk-h text-5xl">Team verification ({reqs.filter((x) => x.r.status === "pending").length} waiting)</h1>
      <p className="mt-2 text-black/60">Check the team is real before approving: the website or page they gave, the league, a contact. Approving lets them recruit under-18s and shows the verified label.</p>
      <ul className="mt-6 divide-y divide-black/10 border border-black/10 bg-[#f4f5ef]">{reqs.length === 0 && <li className="p-6 text-black/60">No requests.</li>}{reqs.map(({ r, club, kind, city, country, slug }) => (
        <li key={r.id} className="grid gap-3 p-5 md:grid-cols-[1fr_auto]">
          <div className="min-w-0"><b>{club}</b> <span className="text-xs uppercase text-black/50">{TEAM_KINDS[kind as keyof typeof TEAM_KINDS] ?? kind} · {[city, country].filter(Boolean).join(", ")} · {r.status}</span><p className="mt-1 whitespace-pre-wrap break-words">{r.note}</p><a className="text-sm underline" href={`/clubs/${slug}`} target="_blank">Team page</a>{r.decisionNote && <p className="text-sm text-black/60">Note: {r.decisionNote}</p>}</div>
          {r.status === "pending" && <div className="grid gap-2 text-sm"><form action={decideVerification.bind(null, r.id, true)} className="grid gap-1"><input name="note" placeholder="Note (optional)" className="h-9 border border-black/20 px-2" /><button className="bg-black px-3 py-1.5 text-white">Verify team</button></form><form action={decideVerification.bind(null, r.id, false)} className="grid gap-1"><input name="note" placeholder="Why not (shown to them)" className="h-9 border border-black/20 px-2" /><button className="border border-black/30 px-3 py-1.5">Decline</button></form></div>}
        </li>))}</ul>
      <h2 className="mk-h mt-10 text-3xl">Verified teams</h2>
      <ul className="mt-3 divide-y divide-black/10 border border-black/10">{verified.filter((v) => v.at).map((v) => <li key={v.id} className="flex items-center justify-between gap-3 p-3 text-sm"><span>{v.name} <span className="text-black/50">since {v.at!.toISOString().slice(0, 10)}</span></span><form action={removeVerification.bind(null, v.id)}><button className="border border-black/30 px-3 py-1">Remove verification</button></form></li>)}</ul>
    </div>
  );
}
