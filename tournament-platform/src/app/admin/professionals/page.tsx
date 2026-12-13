import type { Metadata } from "next";
import { Suspense } from "react";
import { desc } from "drizzle-orm";
import { connection } from "next/server";
import { moderateProfessional } from "@/app/actions/player-team";
import { ActButton } from "@/components/workspace/forms";
import { getDb, schema as S } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { TEAM_ROLES, type TeamRole } from "@/lib/player-team";

export const metadata: Metadata = { title: "Professionals | Admin", robots: { index: false } };

export default function AdminProfessionals() {
  return <Suspense fallback={<p className="mx-auto max-w-5xl px-5 py-16 text-black/60">Loading...</p>}><List /></Suspense>;
}

async function List() {
  await connection();
  if (!(await requireAdmin())) return <div className="py-16"><h1 className="mk-h text-4xl">Not available</h1></div>;
  const rows = await (await getDb()).select().from(S.professionals).orderBy(desc(S.professionals.createdAt)).limit(300);
  return (
    <div>
      <h1 className="mk-h text-5xl">Professionals</h1>
      <p className="mt-2 text-black/60">People listed for hire by players. Verify only after seeing their qualifications; the badge tells players GSN checked them.</p>
      {!rows.length ? <p className="mt-6 text-sm text-black/60">No listings yet.</p> : (
        <ul className="mt-6 divide-y divide-black/10">{rows.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <span><b>{p.name}</b> · {TEAM_ROLES[p.role as TeamRole] ?? p.role} · {p.country ?? "-"}{p.verified ? " · verified" : ""}{p.hidden ? " · hidden" : ""}<span className="block text-black/60">{p.qualifications ?? "No qualifications listed"}</span></span>
            <span className="flex gap-2">
              <ActButton act={moderateProfessional.bind(null, p.id, p.verified ? "unverify" : "verify")} confirm={p.verified ? `Remove verification from ${p.name}?` : `Verify ${p.name}'s qualifications?`}>{p.verified ? "Remove verification" : "Verify"}</ActButton>
              <ActButton act={moderateProfessional.bind(null, p.id, p.hidden ? "show" : "hide")}>{p.hidden ? "Show" : "Hide"}</ActButton>
            </span>
          </li>))}</ul>)}
    </div>
  );
}
