import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { SiteHeader } from "@/components/site-header";
import { acceptInvite } from "@/app/actions/competition";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Invitation | ${BRAND.name}`, robots: { index: false } };

export default function InvitePage({ params }: PageProps<"/invite/[token]">) {
  return (
    <div className="min-h-screen bg-white text-black"><SiteHeader />
      <main className="mx-auto max-w-xl px-5 py-16">
        <Suspense fallback={<p className="text-black/60">Loading...</p>}><Body params={params} /></Suspense>
      </main>
    </div>
  );
}

async function Body({ params }: { params: Promise<{ token: string }> }) {
  await connection(); // per visitor
  const { token } = await params;
  const db = await getDb();
  const [inv] = await db.select({ i: S.organizationInvites, org: S.organizations.name }).from(S.organizationInvites)
    .innerJoin(S.organizations, eq(S.organizations.id, S.organizationInvites.organizationId))
    .where(eq(S.organizationInvites.id, createHash("sha256").update(token).digest("hex")));
  const box = "mt-8 border border-black/10 bg-[#f4f5ef] p-8";
  if (!inv || inv.i.acceptedAt || inv.i.expiresAt < new Date())
    return <><h1 className="mk-h text-5xl">Invitation not valid</h1><p className="mt-4 text-black/70">This link has expired or was already used. Ask the person who invited you to send a new one.</p></>;
  const user = await getUser();
  return (
    <>
      <h1 className="mk-h text-5xl">Join {inv.org}</h1>
      <div className={box}>
        {!user ? (
          <p className="text-black/70">Sign in, or register, with <b className="text-black">{inv.i.email}</b>, then open this link again. <span className="mt-4 flex gap-4"><Link href="/login" className="font-semibold text-black underline">Sign in</Link><Link href="/register" className="font-semibold text-black underline">Register</Link></span></p>
        ) : user.email.toLowerCase() !== inv.i.email ? (
          <p className="text-black/70">This invitation is for <b className="text-black">{inv.i.email}</b>, but you are signed in as {user.email}. Sign out and sign in with the invited address.</p>
        ) : (
          <form action={acceptInvite.bind(null, token)} className="grid gap-4">
            <p className="text-black/70">You were invited to help run {inv.org} as <b className="text-black">{inv.i.role.replace("_", " ")}</b>.</p>
            <button className="mk-h h-12 bg-[#c9f53b] px-6 text-xl text-black transition hover:bg-black hover:text-white">Accept invitation</button>
          </form>
        )}
      </div>
    </>
  );
}
