import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { hireProfessional } from "@/app/actions/player-team";
import { SiteHeader } from "@/components/site-header";
import { WsArea, WsForm } from "@/components/workspace/forms";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { formatMoney } from "@/lib/billing/rules";
import { defaultAccess, RATE_UNITS, TEAM_ROLES, type TeamRole } from "@/lib/player-team";
import { professionalById } from "@/lib/player-team-data";
import { myPlayer } from "@/lib/player-studio";

export const metadata: Metadata = { title: `Professional | ${BRAND.name}` };

export default function Pro({ params }: PageProps<"/transfers/professionals/[id]">) {
  return (
    <div className="min-h-screen bg-[#f5f6f1] text-black">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-10"><Suspense fallback={<p className="text-black/60">Loading...</p>}><Body params={params} /></Suspense></main>
    </div>
  );
}

async function Body({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const p = await professionalById(id);
  if (!p) notFound();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  const access = defaultAccess(p.role);
  return (
    <>
      <p className="text-sm"><Link href="/transfers/professionals" className="underline">Professionals for players</Link></p>
      <h1 className="mk-h mt-2 text-5xl">{p.name}</h1>
      <p className="mt-2 text-black/70">{TEAM_ROLES[p.role as TeamRole]}{p.city || p.country ? ` · ${[p.city, p.country].filter(Boolean).join(", ")}` : ""}{p.verified ? " · Verified by GSN" : ""}</p>
      <p className="mt-4 text-lg">{p.headline}</p>
      <dl className="mt-6 grid gap-3 rounded-lg bg-white p-5 text-sm ring-1 ring-black/10 sm:grid-cols-[10rem_1fr]">
        <dt className="text-black/55">Rate</dt><dd className="tabular-nums">{p.rateMinor != null && p.currency && p.rateUnit !== "ask" ? `${formatMoney(p.rateMinor, p.currency)} ${RATE_UNITS[p.rateUnit as keyof typeof RATE_UNITS]}` : "Ask for a price"}</dd>
        {p.qualifications && <><dt className="text-black/55">Qualifications</dt><dd className="whitespace-pre-line">{p.qualifications}</dd></>}
        {p.about && <><dt className="text-black/55">About</dt><dd className="whitespace-pre-line">{p.about}</dd></>}
        <dt className="text-black/55">Taking clients</dt><dd>{p.available ? "Yes" : "Not right now"}</dd>
      </dl>
      {!p.verified && <p className="mt-3 text-xs text-black/55">GSN has not checked this professional&apos;s qualifications. Ask to see them before you agree.</p>}
      <section className="mt-8 rounded-lg bg-white p-5 ring-1 ring-black/10" aria-labelledby="hire">
        <h2 id="hire" className="text-xl font-semibold">Hire {p.name}</h2>
        {!user ? <p className="mt-2 text-sm"><Link href={`/login?next=/transfers/professionals/${p.id}`} className="underline">Sign in</Link> with your player account to ask them to join your team.</p>
          : !me ? <p className="mt-2 text-sm text-black/65">Players hire professionals for their own team. Clubs add staff in their studio.</p>
          : user.id === p.userId ? <p className="mt-2 text-sm text-black/65">This is your listing.</p>
          : !p.available ? <p className="mt-2 text-sm text-black/65">Not taking new clients right now.</p>
          : <WsForm action={hireProfessional.bind(null, p.id)} submit="Ask to join my team" saved="Sent. They join your team once they accept." className="mt-3 grid gap-3">
              <WsArea label="Message" name="note" rows={3} maxLength={300} hint="What you need and when. Agree price and terms with them directly." />
              {access.canChannel && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="canChannel" defaultChecked className="accent-black" />Let them edit my channel</label>}
              {access.canMoney && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="canMoney" defaultChecked className="accent-black" />Let them see my earnings and pay out to my account</label>}
            </WsForm>}
      </section>
    </>
  );
}
