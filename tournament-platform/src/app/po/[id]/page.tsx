import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { markPaidOutside, movePo, payPo, proposeSupplyAgreement, ratePo } from "@/app/actions/procurement";
import { ActButton, WsArea, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { btnLime, Panel } from "@/components/workspace/ui";
import { isAdminEmail } from "@/lib/admin";
import { buyerCountry } from "@/lib/billing/server";
import { providersFor } from "@/lib/billing/providers";
import { formatMoney } from "@/lib/billing/rules";
import { PURPOSE_FEE } from "@/lib/payments/rules";
import { poPurpose, PO_STATUS, type PoStatus } from "@/lib/procurement";
import { poEventsOf, poFor, poLinesOf, poMoneyOf } from "@/lib/procurement-data";
import { percentLabel } from "@/lib/sponsor";
import { feeRate } from "@/lib/sponsorship-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Purchase order | ${BRAND.name}`, robots: { index: false } };
const PAY_STATUS: Record<string, string> = { succeeded: "Confirmed", partially_refunded: "Partly refunded", refunded: "Refunded", pending: "Waiting for the provider", failed: "Failed", cancelled: "Cancelled" };
const METHOD = { card: "Card", mobile_money: "Mobile money" } as const;
const EVENT: Record<string, string> = { ...PO_STATUS, issued: "Order sent", paid_outside: "Recorded as paid directly", rated: "Supplier rated", admin_received: "GSN closed the dispute for the supplier", admin_cancelled: "GSN closed the dispute for the club; GSN payments sent for refund" };

export default function PoPage({ params }: PageProps<"/po/[id]">) {
  return <div className="min-h-screen bg-white text-black"><SiteHeader /><Suspense fallback={<p className="mx-auto max-w-4xl px-5 py-16 text-black/60">Loading order...</p>}><Body params={params} /></Suspense></div>;
}

async function Body({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const ctx = await poFor((await params).id);
  if (!ctx) notFound();
  const { po, side } = ctx;
  const [lines, events, m] = await Promise.all([poLinesOf(po.id), poEventsOf(po.id), poMoneyOf(po)]);
  const f = (n: number) => formatMoney(n, po.currency);
  const kind = PURPOSE_FEE[poPurpose(po.listingKind)];
  const feeBp = kind ? await feeRate(kind) : null;
  const canPay = side === "club" && po.status !== "cancelled" && !po.paidOutside && m.outstanding > 0;
  const country = canPay ? await buyerCountry(undefined) : "";
  const providers = canPay ? await providersFor(country || null, po.currency, { includeSandbox: isAdminEmail(ctx.user.email) }) : [];
  const st = po.status as PoStatus;
  const now = new Date(), today = now.toISOString().slice(0, 10), year = `${now.getUTCFullYear() + 1}${today.slice(4)}`;
  return (
    <main className="mx-auto max-w-4xl px-5 py-10">
      <p className="text-sm text-black/55"><Link href={side === "club" ? "/dashboard/purchase-orders" : "/me/purchase-orders"} className="underline">Purchase orders</Link></p>
      <h1 className="mt-1 text-2xl font-bold">{po.title}</h1>
      <p className="mt-1 text-sm text-black/65">{side === "club" ? `From ${ctx.supplierEmail}` : `For ${ctx.clubName}`} · <b>{PO_STATUS[st]}</b></p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="grid content-start gap-6">
          <Panel title="Order">
            <table className="w-full text-sm"><thead><tr className="text-left text-black/55"><th className="py-1 font-normal">Item</th><th className="py-1 text-right font-normal">Qty</th><th className="py-1 text-right font-normal">Price</th></tr></thead>
              <tbody>{lines.map((l) => <tr key={l.id} className="border-t border-black/10"><td className="py-1.5 pr-2">{l.description}</td><td className="py-1.5 text-right tabular-nums">{l.quantity}</td><td className="py-1.5 text-right tabular-nums">{f(l.unitMinor * l.quantity)}</td></tr>)}</tbody>
              <tfoot><tr className="border-t border-black/20 font-semibold"><td className="py-1.5">Total</td><td /><td className="py-1.5 text-right tabular-nums">{f(po.totalMinor)}</td></tr></tfoot></table>
          </Panel>

          <Panel title="Delivery">
            <ol className="grid gap-1 text-sm">{events.map(({ e, email }) => <li key={e.id} className="flex flex-wrap justify-between gap-2"><span>{EVENT[e.kind] ?? e.kind}{e.note ? `: ${e.note}` : ""}</span><span className="text-black/55">{e.createdAt.toISOString().slice(0, 10)}{email ? ` · ${email}` : ""}</span></li>)}</ol>
            <div className="mt-4 flex flex-wrap gap-2">
              {side === "supplier" && st === "issued" && <ActButton act={movePo.bind(null, po.id, "dispatched")} className={btnLime}>Mark on its way</ActButton>}
              {side === "supplier" && (st === "issued" || st === "dispatched" || st === "disputed") && <ActButton act={movePo.bind(null, po.id, "delivered")} className={st === "issued" ? undefined : btnLime} confirm="Tell the club it has been delivered?">Mark delivered</ActButton>}
              {side === "club" && st === "delivered" && <ActButton act={movePo.bind(null, po.id, "received")} className={btnLime} confirm="Confirm everything arrived as ordered?">Confirm received</ActButton>}
              {st === "issued" && m.paid === 0 && <ActButton act={movePo.bind(null, po.id, "cancelled")} confirm="Cancel this order? The other side is told.">Cancel order</ActButton>}
            </div>
            {side === "club" && (st === "delivered" || st === "dispatched") && <div className="mt-4 border-t border-black/10 pt-4"><WsForm action={movePo.bind(null, po.id, "disputed")} submit="Report a problem" pendingText="Sending...">
              <WsArea label="What is wrong" name="note" rows={2} required maxLength={1000} hint="The supplier sees this and can deliver again." /></WsForm></div>}
          </Panel>

          {side === "club" && st === "received" && <Panel title="Rate the supplier">
            {po.rating ? <p className="text-sm">You rated this supplier <b>{po.rating} of 5</b>{po.ratingNote ? `: ${po.ratingNote}` : ""}.</p> : (
              <WsForm action={ratePo.bind(null, po.id)} submit="Save rating" pendingText="Saving...">
                <WsSelect label="Stars" name="rating" defaultValue="5" options={[["5", "5: excellent"], ["4", "4: good"], ["3", "3: fair"], ["2", "2: poor"], ["1", "1: bad"]]} />
                <WsArea label="Comment (optional)" name="ratingNote" rows={2} maxLength={1000} hint="Shown to other clubs with the rating." />
              </WsForm>)}
          </Panel>}
        </div>

        <div className="grid content-start gap-6">
          <Panel title="Money">
            {po.paidOutside ? <p className="text-sm">The supplier recorded this order as <b>paid directly</b>, outside GSN. GSN holds no record of that payment.</p> : <>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <dt className="text-black/55">Order total</dt><dd className="text-right font-semibold tabular-nums">{f(m.committed)}</dd>
                <dt className="text-black/55">Paid (confirmed)</dt><dd className="text-right font-semibold tabular-nums">{f(m.paid)}</dd>
                {m.pending > 0 && <><dt className="text-black/55">Waiting for provider</dt><dd className="text-right tabular-nums">{f(m.pending)}</dd></>}
                <dt className="text-black/55">Left to pay</dt><dd className="text-right font-semibold tabular-nums">{f(m.outstanding)}</dd>
              </dl>
              {feeBp != null && <p className="mt-3 text-xs text-black/60">GSN&apos;s fee is {percentLabel(feeBp)} of each payment, taken from the supplier&apos;s side and fixed when it is paid. The payment provider&apos;s own fee also comes off before payout.</p>}
              {m.pays.length > 0 && <ul className="mt-3 divide-y divide-black/10 text-sm">{m.pays.map((p) => <li key={p.id} className="flex justify-between gap-2 py-1.5"><span className="tabular-nums">{f(p.amountMinor)}{p.refundedMinor ? ` (${f(p.refundedMinor)} refunded)` : ""}</span><span className="text-black/60">{PAY_STATUS[p.status] ?? p.status}</span></li>)}</ul>}
              {canPay && (providers.length ? <div className="mt-4"><WsForm action={payPo.bind(null, po.id)} submit="Continue to payment" pendingText="Starting payment...">
                <input type="hidden" name="country" value={country} />
                <WsField label={`Amount (${po.currency})`} name="amount" inputMode="decimal" required defaultValue={(m.outstanding / 100).toFixed(2)} hint="Pay all of it now or in parts." />
                <fieldset className="grid gap-2"><legend className="mb-1 text-[13px] font-semibold text-black/75">Pay with</legend>{providers.map((p, i) => (
                  <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-md border border-black/15 bg-white p-3 text-sm has-[:checked]:border-[#14160f]">
                    <input type="radio" name="provider" value={p.id} defaultChecked={i === 0} className="accent-black" />
                    <span className="flex-1"><b className="font-semibold">{p.methods.map((x) => METHOD[x]).join(" or ")}</b><span className="block text-xs text-black/55">Processed by {p.name}.</span></span>
                    {p.testMode && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">{p.mode === "sandbox" ? "Sandbox" : "Test mode"}</span>}</label>))}</fieldset>
              </WsForm></div> : <p className="mt-4 text-sm text-black/60">Payments in {po.currency} aren&apos;t open for your country yet. Pay the supplier directly and ask them to record it.</p>)}
              {side === "supplier" && m.paid === 0 && m.pending === 0 && st !== "cancelled" && <div className="mt-4"><ActButton act={markPaidOutside.bind(null, po.id)} confirm="Record that the club paid you outside GSN? This can't be undone.">Club paid me directly</ActButton></div>}
            </>}
          </Panel>

          {side === "club" && st !== "cancelled" && <Panel title="Supply agreement">
            {po.agreementId ? <p className="text-sm"><Link href={`/agreements/${po.agreementId}`} className="font-semibold underline">Open the supply agreement</Link></p> : (
              <WsForm action={proposeSupplyAgreement.bind(null, po.id)} submit="Propose agreement" pendingText="Sending...">
                <p className="text-sm text-black/65">Keep buying from this supplier on agreed terms. Both sides accept it before it applies.</p>
                <WsField label="What is supplied" name="title" defaultValue={po.title} maxLength={200} />
                <WsField label={`Agreed value (${po.currency}, optional)`} name="value" inputMode="decimal" />
                <div className="grid grid-cols-2 gap-3"><WsField label="Starts" name="startsOn" type="date" required defaultValue={today} /><WsField label="Ends" name="endsOn" type="date" required defaultValue={year} /></div>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="exclusive" className="accent-black" /> Exclusive for a named scope (at most three years)</label>
                <WsField label="Exclusivity covers" name="scope" maxLength={200} placeholder="Match balls" />
                <WsArea label="Anything else agreed (optional)" name="extra" rows={2} maxLength={2000} />
              </WsForm>)}
          </Panel>}
        </div>
      </div>
    </main>
  );
}
