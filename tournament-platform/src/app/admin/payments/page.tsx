import type { Metadata } from "next";
import { connection } from "next/server";
import { checkPaymentNow, checkProvider, markSettled, saveProvider, setFeeRate, setProviderEnabled } from "@/app/actions/payments-admin";
import { ActButton, WsField, WsForm } from "@/components/workspace/forms";
import { btnGhost, btnLime, PageHead, Panel } from "@/components/workspace/ui";
import { requireAdmin } from "@/lib/admin";
import { BRAND } from "@/lib/brand";
import { formatMoney } from "@/lib/billing/rules";
import { currentFees, encryptionReady, heldByProvider, paymentProblems, paymentsIn, providerSettings, reconciliation, webhookDeliveries } from "@/lib/payments/admin-data";
import { PURPOSES, STATE, type Purpose } from "@/lib/payments/rules";
import { FEE_KINDS, percentLabel } from "@/lib/sponsor";

export const metadata: Metadata = { title: `Payments | ${BRAND.name}` };
const METHOD: Record<string, string> = { card: "Card", mobile_money: "Mobile money" };
const pill = "cursor-pointer rounded-full px-2.5 py-1 text-xs ring-1 ring-black/15 has-[:checked]:bg-[#14160f] has-[:checked]:text-white has-[:checked]:ring-[#14160f] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#7aa300]";
const when = (d: Date | null) => d ? d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "-";

export default async function Payments() {
  await connection();
  if (!(await requireAdmin())) return null; // the admin layout shows "Not available"
  const [settings, recon, waiting, failed, held, hooks, problems, fees] = await Promise.all([
    providerSettings(), reconciliation(), paymentsIn(["initiated"]), paymentsIn(["failed", "abandoned"], 20), heldByProvider(), webhookDeliveries(), paymentProblems(), currentFees(),
  ]);
  const keyReady = encryptionReady();
  return (
    <>
      <PageHead title="Payments" sub="Payment providers, fees, and the reconciliation of every payment. A payment counts as paid only after its provider confirms it to the server." />
      {!keyReady && <p className="mb-5 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">PAYMENTS_ENCRYPTION_KEY is not set on the server, so provider credentials cannot be stored. Set it to at least 32 random characters and restart.</p>}

      <h2 className="mb-3 text-lg font-semibold">Providers</h2>
      <div className="grid grid-cols-1 gap-6">
        {settings.map(({ adapter: a, row }) => (
          <Panel key={a.id} id={`provider-${a.id}`} title={a.name} action={<span className={`rounded-full px-2 py-0.5 text-xs font-medium ${row?.enabled ? "bg-[#e6f6b8] text-[#3c5200]" : "bg-black/5 text-black/60"}`}>{row?.enabled ? `On, ${row.mode}` : "Off"}</span>}>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
              <WsForm action={saveProvider.bind(null, a.id)} submit="Save settings" saved="Saved. Run the connection check before switching it on.">
                <fieldset><legend className="mb-1.5 text-[13px] font-medium text-black/75">Mode</legend>
                  <div className="flex gap-2">{(["sandbox", "live"] as const).map((m) => <label key={m} className={pill}><input type="radio" name="mode" value={m} defaultChecked={(row?.mode ?? "sandbox") === m} className="sr-only" />{m === "sandbox" ? "Sandbox (test money, admins only)" : "Live"}</label>)}</div>
                </fieldset>
                {a.credentials.map((c) => <WsField key={c.key} label={c.label} name={`cred_${c.key}`} type="password" autoComplete="off" hint={`${c.hint ?? ""}${row?.hasCredentials ? " Leave empty to keep the stored one." : ""}`} />)}
                {row?.credentialsHint && <p className="text-xs text-black/55">Stored, encrypted: {row.credentialsHint}</p>}
                {([["currencies", "Currencies", a.supports.currencies], ["countries", "Countries", a.supports.countries], ["methods", "Payment methods", a.supports.methods]] as const).map(([name, label, opts]) => (
                  <fieldset key={name}><legend className="mb-1.5 text-[13px] font-medium text-black/75">{label}</legend>
                    <div className="flex flex-wrap gap-1.5">{(opts as readonly string[]).map((o) => <label key={o} className={pill}><input type="checkbox" name={name} value={o} defaultChecked={(row?.[name] as string[] | undefined)?.includes(o)} className="sr-only" />{METHOD[o] ?? o}</label>)}</div>
                  </fieldset>))}
              </WsForm>
              <div className="grid content-start gap-3 text-sm">
                <div><p className="font-medium">Connection</p>
                  <p className={row?.checkStatus === "verified" ? "text-[#3c5200]" : row?.checkStatus === "failed" ? "text-red-700" : "text-black/55"}>
                    {row?.checkStatus === "verified" ? "Passed" : row?.checkStatus === "failed" ? "Failed" : "Not checked"}{row?.checkedAt ? ` · ${when(row.checkedAt)}` : ""}</p>
                  {row?.checkMessage && <p className="mt-1 break-words text-xs text-black/60">{row.checkMessage}</p>}</div>
                {row?.hasCredentials && <ActButton act={checkProvider.bind(null, a.id)} pendingText="Checking...">Run connection check</ActButton>}
                {row && (row.enabled
                  ? <ActButton act={setProviderEnabled.bind(null, a.id, false)} confirm={`Switch ${a.name} off? New payments stop using it; existing ones can still be confirmed and refunded.`}>Switch off</ActButton>
                  : <ActButton act={setProviderEnabled.bind(null, a.id, true)} className={btnLime}>Switch on ({row.mode})</ActButton>)}
                {a.unconfirmed.length > 0 && <div className="rounded-md bg-amber-50 p-3 text-xs text-amber-900"><p className="font-semibold">Not yet confirmed against {a.name}&apos;s docs or sandbox</p>
                  <ul className="mt-1 list-disc pl-4">{a.unconfirmed.map((u) => <li key={u}>{u}</li>)}</ul>
                  <p className="mt-1">Live mode stays locked until a sandbox payment completes end to end.</p></div>}
                <p className="text-xs text-black/55">Webhook URL to set in {a.name}: <code className="break-all">/api/payments/{a.id}/webhook</code> on this site&apos;s address.</p>
              </div>
            </div>
          </Panel>))}
      </div>

      <h2 className="mb-3 mt-8 text-lg font-semibold">Commission</h2>
      <Panel>
        <p className="mb-4 text-sm text-black/65">Charged only on payments GSN takes for someone else and the provider confirms. Never on GSN&apos;s own plans, donations, or deals paid outside GSN. Shown to both sides before they agree.</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">{Object.entries(FEE_KINDS).map(([k, label]) => (
          <WsForm key={k} action={setFeeRate.bind(null, k)} submit="Set rate" saved="Rate saved.">
            <WsField label={`${label}: now ${fees.has(k) ? percentLabel(fees.get(k)!) : "not set"}`} name="percent" inputMode="decimal" placeholder="e.g. 7.5" />
          </WsForm>))}</div>
      </Panel>

      <h2 className="mb-3 mt-8 text-lg font-semibold">Reconciliation</h2>
      <Panel pad={false}>
        {!recon.length ? <p className="p-4 text-sm text-black/55">No payments yet.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[56rem] text-sm">
          <thead className="border-b border-black/10 bg-[#fafbf7] text-left text-xs text-black/55"><tr>
            {["Provider", "Mode", "Paid", "Gross", "Provider fees", "GSN commission", "Club or seller share", "Refunds", "Net settlement", "Open / failed / abandoned", "Ledger"].map((h) => <th key={h} className="px-3 py-2.5 font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-black/5">{recon.map((r) => (
            <tr key={`${r.provider}-${r.mode}-${r.currency}`}>
              <td className="px-3 py-2.5 font-medium">{r.provider}</td><td className="px-3 py-2.5">{r.mode}</td><td className="px-3 py-2.5 tabular-nums">{r.paid}</td>
              <td className="px-3 py-2.5 tabular-nums">{formatMoney(r.gross, r.currency)}</td><td className="px-3 py-2.5 tabular-nums">{formatMoney(r.fees, r.currency)}</td>
              <td className="px-3 py-2.5 tabular-nums">{formatMoney(r.commission, r.currency)}</td><td className="px-3 py-2.5 tabular-nums">{formatMoney(r.beneficiary, r.currency)}{r.held ? <span className="block text-xs text-black/50">{r.held} held by provider</span> : null}</td>
              <td className="px-3 py-2.5 tabular-nums">{formatMoney(r.refunds, r.currency)}</td><td className="px-3 py-2.5 tabular-nums font-semibold">{formatMoney(r.gross - r.fees - r.refunds, r.currency)}</td>
              <td className="px-3 py-2.5 tabular-nums">{r.open} / {r.failed} / {r.abandoned}</td>
              <td className={`px-3 py-2.5 ${r.ledgerBalance === 0 ? "text-[#3c5200]" : "font-semibold text-red-700"}`}>{r.ledgerBalance === 0 ? "Balanced" : `Off by ${r.ledgerBalance}`}</td>
            </tr>))}</tbody></table></div>}
        <p className="border-t border-black/10 px-4 py-3 text-xs text-black/55">Pending payments are not counted. Club and seller shares are amounts the provider settles to GSN and GSN owes on; they are records, not balances anyone can withdraw. Compare these figures with each provider&apos;s settlement report.</p>
      </Panel>

      <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel title={`Waiting for confirmation (${waiting.length})`} pad={false}>
          {!waiting.length ? <p className="p-4 text-sm text-black/55">Nothing waiting.</p> : <ul className="divide-y divide-black/5">{waiting.map(({ p, email }) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <span className="min-w-0"><span className="block font-medium">{p.reference} · {formatMoney(p.amountMinor, p.currency)}</span>
                <span className="block truncate text-xs text-black/55">{PURPOSES[p.purpose as Purpose] ?? p.purpose} · {p.provider} · {email} · started {when(p.createdAt)} · checked {p.checks}×</span></span>
              <ActButton act={checkPaymentNow.bind(null, p.id)} pendingText="Asking..." className={btnGhost}>Ask provider now</ActButton>
            </li>))}</ul>}
        </Panel>
        <Panel title="Failed and not completed" pad={false}>
          {!failed.length ? <p className="p-4 text-sm text-black/55">None.</p> : <ul className="divide-y divide-black/5">{failed.map(({ p, email }) => (
            <li key={p.id} className="px-4 py-3 text-sm"><span className="font-medium">{p.reference}</span> · {STATE[p.status]?.label ?? p.status} · {formatMoney(p.amountMinor, p.currency)}
              <span className="block text-xs text-black/55">{p.failureReason ?? "-"} · {p.provider} · {email} · {when(p.createdAt)}</span></li>))}</ul>}
        </Panel>
        <Panel title="Held by provider, not yet settled" pad={false}>
          {!held.length ? <p className="p-4 text-sm text-black/55">None. Payments to clubs or sellers appear here until the provider&apos;s settlement is matched.</p> : <ul className="divide-y divide-black/5">{held.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"><span>{p.reference} · {formatMoney(p.beneficiaryMinor ?? 0, p.currency)} owed to {p.beneficiaryType}</span>
              <ActButton act={markSettled.bind(null, p.id)} confirm="Mark as settled? Only do this after matching it on the provider's settlement report.">Mark settled</ActButton></li>))}</ul>}
        </Panel>
        <Panel title="Webhook deliveries" pad={false}>
          {!hooks.length ? <p className="p-4 text-sm text-black/55">None received yet.</p> : <ul className="divide-y divide-black/5">{hooks.map((h) => (
            <li key={h.id} className="px-4 py-2.5 text-sm"><span className="font-medium">{h.provider}</span> · <span className="break-all">{h.eventId}</span>
              <span className="block text-xs text-black/55">{when(h.receivedAt)} · {h.result ?? "processing"}</span></li>))}</ul>}
          <p className="border-t border-black/10 px-4 py-3 text-xs text-black/55">Each event is processed once; repeats are recorded as ignored. Events with a bad signature are refused and not stored.</p>
        </Panel>
        {problems.length > 0 && <Panel title="Problems to look at" pad={false} className="xl:col-span-2">
          <ul className="divide-y divide-black/5">{problems.map((a) => <li key={a.id} className="px-4 py-2.5 text-sm"><span className="font-medium">{a.action}</span> · {a.target} · {when(a.createdAt)}<span className="block break-all text-xs text-black/55">{a.data}</span></li>)}</ul>
        </Panel>}
      </div>
    </>
  );
}
