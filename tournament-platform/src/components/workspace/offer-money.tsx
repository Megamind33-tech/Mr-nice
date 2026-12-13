import Link from "next/link";
import { moveDelivery, payOffer, renewOffer } from "@/app/actions/sponsorship-money";
import { getUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { buyerCountry } from "@/lib/billing/server";
import { providersFor } from "@/lib/billing/providers";
import { formatMoney } from "@/lib/billing/rules";
import { percentLabel } from "@/lib/sponsor";
import { offerMoneyOf } from "@/lib/sponsorship-money-data";
import { CONTRIBUTION_KINDS, DELIVERY, type ContributionKind, type Delivery } from "@/lib/sponsorship-money";
import { ActButton, WsField, WsForm } from "./forms";
import { btnGhost, btnLime, Panel } from "./ui";

const PAY_STATUS: Record<string, string> = { succeeded: "Confirmed", partially_refunded: "Partly refunded", refunded: "Refunded", pending: "Waiting for the provider", failed: "Failed", cancelled: "Cancelled" };
const METHOD = { card: "Card", mobile_money: "Mobile money" } as const;

type O = { id: string; status: string; amountCents: number; currency: string; contributionKind: string; deliveryStatus: string | null; brandId: string };

/** The money and delivery side of a sponsorship: committed, paid (confirmed only), pending and outstanding, never mixed. */
export async function OfferMoney({ o, side, feeBp }: { o: O; side: "brand" | "recipient"; feeBp: number | null }) {
  const kind = o.contributionKind as ContributionKind;
  const live = o.status === "accepted";
  const renew = side === "brand" && (o.status === "accepted" || o.status === "completed")
    ? <div className="mt-4"><ActButton act={renewOffer.bind(null, o.id)} confirm="Offer to renew this deal for the same length, starting the day after it ends?" className={btnGhost}>Offer a renewal</ActButton></div> : null;

  if (kind !== "cash") {
    const d = (o.deliveryStatus ?? "pending") as Delivery;
    return (
      <Panel title={`${CONTRIBUTION_KINDS[kind] ?? kind}: delivery`}>
        <p className="text-sm text-black/70">Worth {formatMoney(o.amountCents, o.currency)}, as agreed. Not paid through GSN and not counted as money received.</p>
        {(live || o.status === "completed") && <>
          <p className="mt-3 text-sm font-semibold">{DELIVERY[d]}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {side === "brand" && d === "pending" && <ActButton act={moveDelivery.bind(null, o.id, "delivered")} className={btnLime} confirm="Mark this contribution as delivered?">Mark delivered</ActButton>}
            {side === "recipient" && d === "delivered" && <>
              <ActButton act={moveDelivery.bind(null, o.id, "confirmed")} className={btnLime} confirm="Confirm you received it in full?">Confirm received</ActButton>
              <ActButton act={moveDelivery.bind(null, o.id, "pending")} confirm="Tell the sponsor it hasn't arrived?">Not received</ActButton></>}
          </div></>}
        {renew}
      </Panel>
    );
  }

  const m = await offerMoneyOf(o);
  const user = side === "brand" && live && m.outstanding > 0 ? await getUser() : null;
  const country = user ? await buyerCountry(undefined) : "";
  const providers = user ? await providersFor(country || null, o.currency, { includeSandbox: isAdminEmail(user.email) }) : [];
  const f = (n: number) => formatMoney(n, o.currency);
  return (
    <Panel title="Money">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <dt className="text-black/55">Committed</dt><dd className="text-right font-semibold tabular-nums">{f(m.committed)}</dd>
        <dt className="text-black/55">Paid (confirmed)</dt><dd className="text-right font-semibold tabular-nums">{f(m.paid)}</dd>
        {m.pending > 0 && <><dt className="text-black/55">Waiting for provider</dt><dd className="text-right tabular-nums">{f(m.pending)}</dd></>}
        <dt className="text-black/55">Left to pay</dt><dd className="text-right font-semibold tabular-nums">{f(m.outstanding)}</dd>
      </dl>
      {feeBp != null && <p className="mt-3 text-xs text-black/60">GSN&apos;s disclosed programme fee is {percentLabel(feeBp)} of each payment, fixed when it is paid. The payment provider&apos;s own fee also comes off before payout.</p>}
      {m.pays.length > 0 && <ul className="mt-3 divide-y divide-black/10 text-sm">{m.pays.map((p) => (
        <li key={p.id} className="flex flex-wrap justify-between gap-2 py-1.5"><span className="tabular-nums">{f(p.amountMinor)}{p.refundedMinor ? ` (${f(p.refundedMinor)} refunded)` : ""}</span>
          <span className="text-black/60">{PAY_STATUS[p.status] ?? p.status}{p.receiptNo && side === "brand" ? <> · <Link href={`/billing/receipts/${p.id}`} className="underline">receipt</Link></> : null}</span></li>))}</ul>}
      {side === "brand" && live && m.outstanding > 0 && (providers.length ? (
        <div className="mt-4"><WsForm action={payOffer.bind(null, o.id)} submit="Continue to payment" pendingText="Starting payment...">
          <input type="hidden" name="country" value={country} />
          <WsField label={`Amount (${o.currency})`} name="amount" inputMode="decimal" required defaultValue={(m.outstanding / 100).toFixed(2)} hint="Pay all of it now or in instalments." />
          <fieldset className="grid gap-2"><legend className="mb-1 text-[13px] font-semibold text-black/75">Pay with</legend>{providers.map((p, i) => (
            <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-md border border-black/15 bg-white p-3 text-sm has-[:checked]:border-[#14160f]">
              <input type="radio" name="provider" value={p.id} defaultChecked={i === 0} className="accent-black" />
              <span className="flex-1"><b className="font-semibold">{p.methods.map((x) => METHOD[x]).join(" or ")}</b><span className="block text-xs text-black/55">Processed by {p.name}.</span></span>
              {p.testMode && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">{p.mode === "sandbox" ? "Sandbox" : "Test mode"}</span>}</label>))}</fieldset>
        </WsForm></div>
      ) : <p className="mt-4 text-sm text-black/60">Payments in {o.currency} aren&apos;t open for your country yet.</p>)}
      {side === "recipient" && live && m.outstanding > 0 && <p className="mt-3 text-sm text-black/60">The sponsor pays through GSN. You&apos;ll be notified when a payment is confirmed.</p>}
      {renew}
    </Panel>
  );
}
