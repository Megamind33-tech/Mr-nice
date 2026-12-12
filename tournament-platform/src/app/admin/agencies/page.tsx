import type { Metadata } from "next";
import { Suspense } from "react";
import { desc } from "drizzle-orm";
import { connection } from "next/server";
import { SiteHeader } from "@/components/site-header";
import { ActButton } from "@/components/workspace/forms";
import { getDb, schema as S } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { verifyAgency } from "@/app/actions/talent";
import { AGENCY_KINDS, type AgencyKind } from "@/lib/talent";

export const metadata: Metadata = { title: "Agencies | Admin", robots: { index: false } };

export default function AdminAgencies() {
  return <div className="min-h-screen bg-white text-black"><SiteHeader /><Suspense fallback={<p className="mx-auto max-w-5xl px-5 py-16 text-black/60">Loading...</p>}><List /></Suspense></div>;
}

async function List() {
  await connection();
  if (!(await requireAdmin())) return <main className="mx-auto max-w-3xl px-5 py-16"><h1 className="mk-h text-4xl">Not available</h1></main>;
  const rows = await (await getDb()).select().from(S.agencies).orderBy(desc(S.agencies.createdAt)).limit(200);
  return (
    <main className="mx-auto max-w-5xl px-5 py-12">
      <h1 className="mk-h text-5xl">Agents and scouts</h1>
      <p className="mt-2 text-black/60">Check each licence with the issuing authority before verifying. Only verified agents can ask to represent players.</p>
      <ul className="mt-6 divide-y divide-black/10">{rows.map((a) => (
        <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
          <span><b>{a.name}</b> · {AGENCY_KINDS[a.kind as AgencyKind]} · {a.licenceNumber ?? "no licence"}{a.licenceAuthority ? ` (${a.licenceAuthority})` : ""} · {a.country} · {a.contactEmail}{a.verifiedAt ? " · verified" : ""}</span>
          <ActButton act={verifyAgency.bind(null, a.id, !a.verifiedAt)} confirm={a.verifiedAt ? `Remove verification from ${a.name}?` : `Verify ${a.name}'s licence?`}>{a.verifiedAt ? "Remove verification" : "Verify licence"}</ActButton>
        </li>))}</ul>
    </main>
  );
}
