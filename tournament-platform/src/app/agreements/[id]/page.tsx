import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { SiteHeader } from "@/components/site-header";
import { acceptAgreement, declineAgreement } from "@/app/actions/commerce";
import { ActButton, WsField, WsForm } from "@/components/workspace/forms";
import { getDb, schema as S } from "@/db";
import { agreementRole, partyName } from "@/lib/commerce-data";
import { AGREEMENT_KINDS, type AgreementKind } from "@/lib/commerce";
import { formatMoney } from "@/lib/billing/rules";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Agreement | ${BRAND.name}`, robots: { index: false } };
const STATUS: Record<string, string> = { sent: "Waiting for acceptance", accepted: "Accepted by all parties", declined: "Declined", withdrawn: "Withdrawn" };

export default function AgreementPage({ params }: PageProps<"/agreements/[id]">) {
  return <div className="min-h-screen bg-white text-black"><SiteHeader /><Suspense fallback={<p className="mx-auto max-w-3xl px-5 py-16 text-black/60">Loading agreement...</p>}><Body params={params} /></Suspense></div>;
}

async function Body({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const ctx = await agreementRole(id);
  if (!ctx) notFound();
  const a = ctx.agreement;
  const acc = await (await getDb()).select().from(S.agreementAcceptances).where(eq(S.agreementAcceptances.agreementId, id));
  const parties = await Promise.all([[a.partyAType, a.partyAId], [a.partyBType, a.partyBId]].map(async ([t, pid]) => ({ type: t!, name: await partyName(t!, pid), accepted: acc.find((x) => x.partyType === t) })));
  const mine = ctx.sides.filter((s) => !acc.some((x) => x.partyType === s.type));
  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <p className="text-sm text-black/55">{AGREEMENT_KINDS[a.kind as AgreementKind] ?? a.kind} · {STATUS[a.status]}</p>
      <h1 className="mk-h mt-1 text-3xl">{a.title}</h1>
      <dl className="mt-5 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div><dt className="text-black/55">Term</dt><dd className="font-semibold">{a.startsOn ?? "-"} to {a.endsOn ?? "-"}</dd></div>
        <div><dt className="text-black/55">Committed value</dt><dd className="font-semibold">{a.valueMinor !== null && a.currency ? formatMoney(a.valueMinor, a.currency) : "-"} <span className="font-normal text-black/55">(not money received)</span></dd></div>
      </dl>
      <article aria-label="Terms" className="mt-6 whitespace-pre-wrap rounded-lg border border-black/10 bg-[#fafbf7] p-5 font-serif text-[15px] leading-7">{a.terms}</article>
      <p className="mt-2 text-xs text-black/50">Fingerprint of these terms (SHA-256): <code className="break-all">{a.termsHash}</code></p>
      <section className="mt-6" aria-label="Parties">
        <h2 className="font-semibold">Parties</h2>
        <ul className="mt-2 divide-y divide-black/10 text-sm">{parties.map((p) => (
          <li key={p.type} className="flex flex-wrap justify-between gap-2 py-2"><span>{p.name}</span>
            <span className="text-black/60">{p.accepted ? `Accepted by ${p.accepted.signerName} on ${p.accepted.acceptedAt.toISOString().slice(0, 16).replace("T", " ")} UTC` : "Not yet accepted"}</span></li>))}</ul>
      </section>
      {a.status === "sent" && mine.map((s) => (
        <section key={s.type} className="mt-6 rounded-lg border border-black/15 p-5">
          <h2 className="font-semibold">Accept for {parties.find((p) => p.type === s.type)?.name}</h2>
          <div className="mt-3"><WsForm action={acceptAgreement.bind(null, a.id, s.type)} submit="Accept agreement" saved="Accepted." pendingText="Recording acceptance...">
            <input type="hidden" name="termsHash" value={a.termsHash} />
            <WsField label="Your full name, as signature" name="signerName" required autoComplete="name" maxLength={120} />
            <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="agree" required className="mt-1 accent-black" />I have read these terms and accept them on behalf of this party. GSN records my name, the time, my IP address and the fingerprint above.</label>
          </WsForm></div>
          <div className="mt-3"><ActButton act={declineAgreement.bind(null, a.id, s.type)} confirm="Decline this agreement? It can't be accepted afterwards.">Decline</ActButton></div>
        </section>))}
    </main>
  );
}
