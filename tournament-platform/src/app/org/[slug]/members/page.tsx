import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { Field } from "@/components/form-bits";
import { ActionForm } from "@/components/manager-bits";
import { Select } from "@/components/org-forms";
import { StatusButtons } from "@/components/org-bits";
import { inviteMember, removeMember, revokeInvite } from "@/app/actions/competition";
import { getMembers, orgFor } from "@/lib/org-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Members | ${BRAND.name}` };

const ROLE_NAMES: Record<string, string> = {
  admin: "Admin: everything, including members", secretary: "Secretary: seasons and club applications", registrar: "Registrar: player registrations",
  competitions: "Competitions: competitions, entries and results", referee_coordinator: "Referee coordinator", viewer: "Viewer: can look, cannot change",
};

export default function MembersPage({ params }: PageProps<"/org/[slug]/members">) {
  return (
    <div className="min-h-screen bg-white text-black"><SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16 text-black/60">Loading members...</p>}><Body params={params} /></Suspense>
    </div>
  );
}

async function Body({ params }: { params: Promise<{ slug: string }> }) {
  await connection(); // private, live data: always render per request
  const { slug } = await params;
  const ctx = await orgFor(slug, "view");
  if (!ctx) notFound();
  const { members, invites } = await getMembers(ctx.org.id);
  const admin = ctx.can("manage_members");
  const admins = members.filter((m) => m.role === "admin").length;

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <Link href={`/org/${slug}`} className="text-sm text-black/60 hover:text-black hover:underline">{ctx.org.name}</Link>
      <h1 className="mk-h text-5xl md:text-6xl">Members</h1>
      <p className="mt-3 max-w-2xl text-black/70">People who help run {ctx.org.name}. Each role allows only its own work. Roles here also apply to any regional body under this one.</p>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.3fr_1fr]">
        <section className="border border-black/10 bg-[#f4f5ef] p-6">
          <h2 className="mk-h text-3xl">People</h2>
          <ul className="mt-3 divide-y divide-black/10">{members.map((m) => (
            <li key={`${m.userId}:${m.role}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div><b>{m.email}</b><p className="text-sm text-black/60">{ROLE_NAMES[m.role] ?? m.role}</p></div>
              {admin && !(m.role === "admin" && admins <= 1) && <StatusButtons next={["remove"]} act={() => removeMember.bind(null, slug, m.userId, m.role)} />}
            </li>))}</ul>
          {invites.length > 0 && <>
            <h3 className="mk-h mt-6 text-2xl">Invitations waiting</h3>
            <ul className="mt-2 divide-y divide-black/10">{invites.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div><b>{i.email}</b><p className="text-sm text-black/60">{ROLE_NAMES[i.role] ?? i.role} · {i.expiresAt < new Date() ? "expired" : `until ${i.expiresAt.toISOString().slice(0, 10)}`}</p></div>
                {admin && <StatusButtons next={["revoke"]} act={() => revokeInvite.bind(null, slug, i.id)} />}
              </li>))}</ul></>}
        </section>

        {admin && (
          <section className="self-start border border-black/10 bg-[#f4f5ef] p-6">
            <h2 className="mk-h text-3xl">Invite someone</h2>
            <ActionForm action={inviteMember.bind(null, slug)} submit="Send invitation" className="mt-5 grid gap-4">
              <Field label="Email" name="email" type="email" required autoComplete="off" />
              <Select label="Role" name="role" required defaultValue="secretary" options={Object.entries(ROLE_NAMES)} />
              <p className="text-xs text-black/50">They get an email with a link that works for 14 days. They sign in or create an account with this email address to accept.</p>
            </ActionForm>
          </section>)}
      </div>
    </main>
  );
}
