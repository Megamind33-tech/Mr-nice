import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { decidePoDispute } from "@/app/actions/disputes";
import { WsArea, WsForm } from "@/components/workspace/forms";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { requireAdmin } from "@/lib/admin";
import { formatMoney } from "@/lib/billing/rules";
import { PURPOSES, type Purpose } from "@/lib/payments/rules";
import { DISPUTE_OUTCOMES } from "@/lib/reports";
import { disputeQueue } from "@/lib/reports-data";

export const metadata: Metadata = { title: "Disputes | Admin", robots: { index: false } };
const day = (d: Date | null) => d ? d.toISOString().slice(0, 10) : "-";

export default function Disputes() {
  return <Suspense fallback={<p className="py-16 text-black/60">Loading...</p>}><Body /></Suspense>;
}

async function Body() {
  await connection();
  if (!(await requireAdmin())) return null;
  const q = await disputeQueue();
  return (
    <>
      <PageHead title="Disputes" sub="Orders a club says went wrong, refunds waiting for a decision, and paid gear the buyer has not confirmed. Deciding here never moves money: refunds go to the refund queue and count once the provider confirms them." />
      <Panel title={`Purchase orders in dispute (${q.pos.length})`} className="mb-6">
        {!q.pos.length ? <Empty title="No disputes" body="When a club reports a problem with an order, it appears here." /> : (
          <ul className="grid gap-5">{q.pos.map(({ po, club, supplier, note, paidMinor }) => (
            <li key={po.id} className="border-b border-black/10 pb-5 last:border-0 last:pb-0">
              <p className="font-semibold"><Link href={`/po/${po.id}`} className="underline">{po.title}</Link></p>
              <p className="text-sm text-black/70">{club} ordered from {supplier} · total {formatMoney(po.totalMinor, po.currency)} · paid through GSN {formatMoney(paidMinor, po.currency)}{po.paidOutside ? " · recorded as paid outside GSN" : ""}</p>
              {note && <p className="mt-2 border-l-2 border-red-400 pl-3 text-sm">The club says: {note}</p>}
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                {(["supplier", "club"] as const).map((o) => (
                  <WsForm key={o} action={decidePoDispute.bind(null, po.id, o)} submit={o === "supplier" ? "Close for the supplier" : "Close for the club"} saved="Decided.">
                    <p className="text-sm text-black/70">{DISPUTE_OUTCOMES[o]}.</p>
                    <WsArea label="Decision, shown to both sides" name="note" rows={2} required />
                  </WsForm>))}
              </div>
            </li>))}</ul>)}
      </Panel>
      <Panel title={`Refunds waiting (${q.refunds.length})`} className="mb-6">
        {!q.refunds.length ? <p className="text-sm text-black/60">No refunds are waiting.</p> : (
          <ul className="grid gap-2 text-sm">{q.refunds.map(({ r, p }) => (
            <li key={r.id} className="flex flex-wrap justify-between gap-2"><span>{PURPOSES[p.purpose as Purpose] ?? p.purpose} · {p.description} · {r.reason}</span><span className="tabular-nums">{formatMoney(r.amountMinor, p.currency)} · {r.status}</span></li>))}</ul>)}
        <p className="mt-3 text-sm"><Link href="/admin/billing" className="font-semibold underline">Decide refunds in Billing</Link></p>
      </Panel>
      <Panel title={`Gear shipped over 14 days ago, not confirmed (${q.stuck.length})`}>
        {!q.stuck.length ? <p className="text-sm text-black/60">None.</p> : (
          <ul className="grid gap-2 text-sm">{q.stuck.map((o) => <li key={o.id} className="flex flex-wrap justify-between gap-2"><span>{o.title}</span><span className="tabular-nums">{formatMoney(o.amountMinor, o.currency)} · shipped {day(o.shippedAt)}</span></li>)}</ul>)}
      </Panel>
    </>
  );
}
