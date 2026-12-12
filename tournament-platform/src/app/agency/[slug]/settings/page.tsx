import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { addAgencyMember, removeAgencyMember, updateAgency } from "@/app/actions/talent";
import { ActButton, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { AgencyProfileForm } from "@/components/workspace/talent-forms";
import { PageHead, Panel } from "@/components/workspace/ui";
import { getDb, schema as S } from "@/db";
import { agencyFor } from "@/lib/talent-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Agency profile and team | ${BRAND.name}` };

export default async function AgencySettings({ params }: PageProps<"/agency/[slug]/settings">) {
  const { slug } = await params;
  const ctx = await agencyFor(slug);
  if (!ctx) notFound();
  const db = await getDb();
  const team = await db.select({ userId: S.agencyMembers.userId, role: S.agencyMembers.role, email: S.users.email }).from(S.agencyMembers).innerJoin(S.users, eq(S.users.id, S.agencyMembers.userId)).where(and(eq(S.agencyMembers.agencyId, ctx.agency.id)));
  const admin = ctx.role === "admin", a = ctx.agency;
  return (
    <>
      <PageHead title="Profile and team" sub={a.verifiedAt ? `Licence verified on ${a.verifiedAt.toISOString().slice(0, 10)}.` : a.kind === "scout" ? "Scouting agency." : "Licence not verified yet."} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Agency profile">{admin ? <AgencyProfileForm action={updateAgency.bind(null, slug)} a={a} /> : <p className="text-sm text-black/60">Only an agency admin can change the profile.</p>}</Panel>
        <Panel title="Team">
          <ul className="mb-4 divide-y divide-black/5">{team.map((m) => (
            <li key={m.userId} className="flex items-center justify-between gap-3 py-2 text-sm"><span>{m.email} <span className="text-black/50">· {m.role}</span></span>
              {admin && m.userId !== ctx.user.id && <ActButton act={removeAgencyMember.bind(null, slug, m.userId)} confirm={`Remove ${m.email}?`}>Remove</ActButton>}</li>))}</ul>
          {admin && <WsForm action={addAgencyMember.bind(null, slug)} submit="Add to team" saved="Added." className="grid gap-3 sm:grid-cols-[1fr_140px] sm:items-end">
            <WsField label="Email of their account" name="email" type="email" required />
            <WsSelect label="Role" name="role" options={[["member", "Member"], ["admin", "Admin"]]} />
          </WsForm>}
        </Panel>
      </div>
    </>
  );
}
