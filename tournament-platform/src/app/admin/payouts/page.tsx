import type { Metadata } from "next";
import { connection } from "next/server";
import { approvePayoutAction, cancelPayoutAction, checkPayoutAction } from "@/app/actions/payouts";
import { ActButton, WsField, WsForm } from "@/components/workspace/forms";
import { btnLime, Empty, PageHead, Panel } from "@/components/workspace/ui";
import { requireAdmin } from "@/lib/admin";
import { formatMoney } from "@/lib/billing/rules";
import { PAYOUT_STATUS, type PayoutStatus } from "@/lib/payouts";
import { payoutQueue, recentPayouts } from "@/lib/payouts-server";

export const metadata: Metadata = { title: "Payouts | Admin", robots: { index: false } };
const day = (d: Date | null) => d ? d.toISOString().slice(0, 16).replace("T", " ") : "";

export default async function AdminPayouts() {
  await connection();
  if (!(await requireAdmin())) return null;
  const [open, recent] = await Promise.all([payoutQueue(), recentPayouts()]);
  return (
    <>
      <PageHead title="Payouts" sub="Money leaving provider balances for clubs, players, sellers and organisations. Approve the first payout to any account, unusually large ones, and any through a provider whose payouts are not confirmed yet. Paid only when the provider confirms." />
      <Panel title={`In progress (${open.length})`} className="mb-6">
        {!open.length ? <Empty title="Nothing waiting" body="Payouts that need approval or are with a provider appear here." /> : (
          <ul className="grid gap-4">{open.map((p) => (
            <li key={p.id} className="grid gap-2 border-b border-black/10 pb-4 last:border-0">
              <p><b className="tabular-nums">{formatMoney(p.amountMinor, p.currency)}</b> · {p.partyType} · {p.accountName} · {p.method === "mobile_money" ? `${p.network ?? "mobile money"} ${p.accountNumber}` : `bank ${p.bankCode ?? ""} ${p.accountNumber}`} · via {p.provider} ({p.providerMode})</p>
              <p className="text-sm text-black/65">{PAYOUT_STATUS[p.status as PayoutStatus]} · {p.reference} · {day(p.createdAt)}{p.approvalReason ? ` · Needs approval: ${p.approvalReason}` : ""}</p>
              <div className="flex flex-wrap items-end gap-3">
                {p.status === "awaiting_approval" && <ActButton act={approvePayoutAction.bind(null, p.id)} className={btnLime} confirm={`Send ${formatMoney(p.amountMinor, p.currency)} to ${p.accountName}?`}>Approve and send</ActButton>}
                {p.status === "processing" && <ActButton act={checkPayoutAction.bind(null, p.id)}>Check with provider</ActButton>}
                {p.status !== "processing" && <WsForm action={cancelPayoutAction.bind(null, p.id)} submit="Cancel payout" className="flex items-end gap-2"><WsField label="Reason" name="reason" required /></WsForm>}
              </div>
            </li>))}</ul>)}
      </Panel>
      <Panel title="Recent" pad={false}>
        {!recent.length ? <p className="p-4 text-sm text-black/60">None yet.</p> : (
          <ul className="divide-y divide-black/5">{recent.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-2 px-4 py-2.5 text-sm"><span>{formatMoney(p.amountMinor, p.currency)} · {p.accountName} · {PAYOUT_STATUS[p.status as PayoutStatus]}{p.failureReason ? ` · ${p.failureReason}` : ""}</span><span className="text-black/55">{p.reference} · {day(p.completedAt ?? p.createdAt)}</span></li>)}</ul>)}
      </Panel>
    </>
  );
}
