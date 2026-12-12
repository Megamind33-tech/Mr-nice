import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { moveTransfer, transferRole } from "@/app/actions/talent";
import { SiteHeader } from "@/components/site-header";
import { feeText, TransferPill } from "@/components/transfer-view";
import { GuardianForm, NoteOnlyForm, SignedConsentForm, TransferTermsForm } from "@/components/workspace/talent-forms";
import { Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { formatMoney } from "@/lib/billing/rules";
import { transferById } from "@/lib/talent-data";
import { transferProblem, type Side, type TransferAction, type TransferStatus } from "@/lib/talent";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Transfer offer | ${BRAND.name}` };

export default function OfferPage({ params }: PageProps<"/transfers/offers/[id]">) {
  return (
    <div className="min-h-screen bg-[#f5f6f1] text-black">
      <SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-5xl px-5 py-10 text-black/60">Loading offer...</p>}><Offer params={params} /></Suspense>
    </div>
  );
}

const ACT: Record<string, string> = { offer: "made an offer", counter: "countered", accept: "accepted the terms", decline: "declined", withdraw: "withdrew", consent: "player agreed", refuse: "player said no", guardian: "guardian consent recorded", complete: "completed the transfer", note: "note" };
const SIDE: Record<string, string> = { buyer: "Buying club", seller: "Selling club", player: "Player", agency: "Agent" };

async function Offer({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const user = await getUser();
  if (!user) redirect(`/login?next=/transfers/offers/${id}`);
  const t = await transferById(id);
  if (!t) notFound();
  const role = await transferRole(t.o);
  if (!role) notFound(); // only the clubs, the player and their agency see an offer
  const o = t.o;
  const state = { status: o.status as TransferStatus, turn: o.turn as Side, expiresAt: o.expiresAt, playerConsentAt: o.playerConsentAt, guardianConsentAt: o.guardianConsentAt };
  const can = (a: TransferAction) => role !== "agency" && transferProblem(state, a, role, t.minor) === null
    && !((a === "consent" || a === "refuse") && role === "seller" && t.player.userId);
  const act = (a: TransferAction) => moveTransfer.bind(null, o.id, a);
  const v = { kind: o.kind, fee: o.feeMinor ? String(o.feeMinor / (["JPY", "KRW", "UGX", "RWF"].includes(o.currency) ? 1 : 100)) : "", loanEndsOn: o.loanEndsOn ?? "", sellOnPercent: String(o.sellOnPercent), terms: o.terms ?? "" };
  const next = o.status === "negotiating" ? (o.expiresAt < new Date() ? "This offer expired." : `${o.turn === "seller" ? t.seller : t.buyer} to reply by ${o.expiresAt.toISOString().slice(0, 10)}.`)
    : o.status === "agreed" ? [!o.playerConsentAt && `${t.player.name} to agree${t.player.userId ? "" : " (recorded by their club)"}`, t.minor && !o.guardianConsentAt && "guardian consent to be recorded by the selling club", o.playerConsentAt && (!t.minor || o.guardianConsentAt) && `${t.buyer} to complete the transfer`].filter(Boolean).join(" · ")
    : null;
  return (
    <main className="mx-auto grid max-w-5xl gap-6 px-5 py-10">
      <div>
        <p className="text-sm text-black/55"><Link href={role === "agency" ? "/agency" : role === "player" ? "/player/transfers" : "/dashboard/transfers"} className="hover:underline">Transfers</Link> / Offer</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">{t.player.name}: {t.seller} → {t.buyer}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm"><TransferPill status={o.status} /><span>{feeText(o)}</span></div>
        {next && <p className="mt-2 text-sm text-black/65">Next: {next}</p>}
        {t.minor && <p className="mt-2 text-sm text-black/65">{t.player.name} is under 18: the transfer cannot complete without a parent or guardian&apos;s recorded consent.</p>}
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <Panel title="Current terms">
          <dl className="grid grid-cols-[140px_1fr] gap-y-2 text-sm">
            <dt className="text-black/55">Type</dt><dd>{feeText({ ...o, feeMinor: 0, sellOnPercent: 0, loanEndsOn: null })}</dd>
            <dt className="text-black/55">Fee</dt><dd className="tabular-nums">{o.feeMinor ? formatMoney(o.feeMinor, o.currency) : "None"}</dd>
            {o.loanEndsOn && <><dt className="text-black/55">Loan ends</dt><dd>{o.loanEndsOn}</dd></>}
            {o.sellOnPercent > 0 && <><dt className="text-black/55">Sell-on</dt><dd>{o.sellOnPercent}% of a future fee</dd></>}
            {o.terms && <><dt className="text-black/55">Other terms</dt><dd className="whitespace-pre-line">{o.terms}</dd></>}
            <dt className="text-black/55">Player</dt><dd>{o.playerConsentAt ? `Agreed ${o.playerConsentAt.toISOString().slice(0, 10)}` : "Not yet asked or not answered"}</dd>
            {t.minor && <><dt className="text-black/55">Guardian</dt><dd>{o.guardianConsentAt ? `${o.guardianName}, recorded ${o.guardianConsentAt.toISOString().slice(0, 10)}` : "Not recorded"}</dd></>}
          </dl>
          <p className="mt-3 text-xs text-black/50">Fees are agreed here and paid between the clubs. The platform takes no payment and holds no money.</p>
        </Panel>
        <Panel title="History">
          <ol className="grid gap-2 text-sm">{t.events.map(({ e }) => (
            <li key={e.id} className="border-l-2 border-black/15 pl-3"><span className="text-xs text-black/50">{e.createdAt.toISOString().slice(0, 16).replace("T", " ")}</span>
              <p><b>{SIDE[e.side] ?? e.side}</b> {ACT[e.action] ?? e.action}{e.feeMinor ? ` · ${formatMoney(e.feeMinor, o.currency)}` : ""}</p>{e.note && <p className="text-black/65">{e.note}</p>}</li>))}</ol>
        </Panel>
      </div>
      {role === "agency" && <Panel title="Your part"><p className="text-sm text-black/65">You represent {t.player.name}. The clubs negotiate and the player decides; advise your client before they agree.</p></Panel>}
      {(can("accept") || can("decline") || can("withdraw")) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {can("accept") && <Panel title="Accept these terms"><NoteOnlyForm action={act("accept")} submit="Accept terms" /></Panel>}
          {can("decline") && <Panel title="Decline"><NoteOnlyForm action={act("decline")} submit="Decline offer" label="Reason (optional)" /></Panel>}
          {can("withdraw") && <Panel title="Withdraw your offer"><NoteOnlyForm action={act("withdraw")} submit="Withdraw offer" /></Panel>}
        </div>)}
      {can("counter") && <Panel title="Counter-offer"><TransferTermsForm action={act("counter")} currency={o.currency} submit="Send counter-offer" v={v} /></Panel>}
      {(can("consent") || can("refuse")) && (
        <Panel title={role === "player" ? "Do you agree to this move?" : `Record ${t.player.name}'s answer`}>
          {role === "player" ? <div className="grid gap-4 sm:grid-cols-2"><NoteOnlyForm action={act("consent")} submit="I agree to this transfer" /><NoteOnlyForm action={act("refuse")} submit="I do not want this move" /></div>
            : <div className="grid gap-4 sm:grid-cols-2"><SignedConsentForm action={act("consent")} submit="Record: player agrees" name={t.player.name} /><SignedConsentForm action={act("refuse")} submit="Record: player says no" name={t.player.name} /></div>}
        </Panel>)}
      {can("guardian") && <Panel title="Guardian consent"><GuardianForm action={act("guardian")} /></Panel>}
      {can("complete") && <Panel title="Complete the transfer"><p className="mb-3 text-sm text-black/65">{t.player.name} moves to {t.buyer}, comes off the market, and their association registrations with {t.seller} end. Register them with your association next.</p><NoteOnlyForm action={act("complete")} submit="Complete transfer" /></Panel>}
    </main>
  );
}
