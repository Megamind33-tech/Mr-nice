import { markCommissionPaid } from "@/app/actions/shop";
import { formatMoney } from "@/lib/billing/rules";
import { COMMISSION_STATUS, commissionState } from "@/lib/shop-checkout";
import { ActButton } from "./forms";

type Row = { c: { id: string; status: string; holdUntil: Date; amountMinor: number; baseMinor: number; currency: string; createdAt: Date; payoutPaymentId?: string | null }; item: string; player?: string };

/** Commissions, per currency, never summed across currencies. The club side can mark approved ones paid. */
export function CommissionList({ rows, club = false, pay }: { rows: Row[]; club?: boolean; pay?: (id: string) => React.ReactNode }) {
  const now = new Date();
  return (
    <ul className="divide-y divide-black/10 text-sm">{rows.map(({ c, item, player }) => {
      const st = commissionState(c, now);
      return (
        <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <span>{player ? <b>{player}</b> : null}{player ? " · " : ""}{item} <span className="text-black/55">· on {formatMoney(c.baseMinor, c.currency)} paid</span></span>
          <span className="flex items-center gap-2"><b className="tabular-nums">{formatMoney(c.amountMinor, c.currency)}</b><span className="text-black/60">{st === "paid" ? (c.payoutPaymentId ? "Paid through GSN" : "Paid outside GSN") : COMMISSION_STATUS[st]}{st === "pending" ? ` until ${c.holdUntil.toISOString().slice(0, 10)}` : ""}</span>
            {club && st === "approved" && <ActButton act={markCommissionPaid.bind(null, c.id)} confirm="Record that you paid this commission to the player outside GSN?">Mark paid outside GSN</ActButton>}</span>
          {club && st === "approved" && pay && <div className="w-full max-w-md">{pay(c.id)}</div>}
        </li>);
    })}</ul>
  );
}
