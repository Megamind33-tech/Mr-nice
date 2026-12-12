import Link from "next/link";
import { formatMoney } from "@/lib/billing/rules";
import { TRANSFER_KINDS, TRANSFER_STATUS, type TransferKind, type TransferStatus } from "@/lib/talent";

type O = { id: string; buyerClubId: string; kind: string; feeMinor: number; currency: string; status: string; turn: string; loanEndsOn: string | null; sellOnPercent: number; updatedAt: Date; expiresAt: Date };
type Row = { o: O; player: { id: string; name: string }; seller: string; buyer: string };

export const feeText = (o: Pick<O, "kind" | "feeMinor" | "currency" | "loanEndsOn" | "sellOnPercent">) =>
  [TRANSFER_KINDS[o.kind as TransferKind], o.feeMinor ? formatMoney(o.feeMinor, o.currency) : o.kind === "loan" ? "no loan fee" : null, o.loanEndsOn ? `until ${o.loanEndsOn}` : null, o.sellOnPercent ? `${o.sellOnPercent}% sell-on` : null].filter(Boolean).join(" · ");

const TONE: Record<string, string> = { negotiating: "bg-amber-100 text-amber-900", agreed: "bg-sky-100 text-sky-900", completed: "bg-emerald-100 text-emerald-900" };
export function TransferPill({ status }: { status: string }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${TONE[status] ?? "bg-black/5 text-black/60"}`}>{TRANSFER_STATUS[status as TransferStatus] ?? status}</span>;
}

export function TransferList({ rows, clubId }: { rows: Row[]; clubId?: string }) {
  return (
    <ul className="divide-y divide-black/5 rounded-lg border border-black/10 bg-white">{rows.map(({ o, player, seller, buyer }) => {
      const mine = clubId && o.buyerClubId === clubId ? "Buying" : clubId ? "Selling" : null;
      return (
        <li key={o.id}><Link href={`/transfers/offers/${o.id}`} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-black/[0.02]">
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{player.name} <span className="font-normal text-black/55">· {seller} → {buyer}</span></span>
            <span className="block truncate text-xs text-black/55">{mine ? `${mine} · ` : ""}{feeText(o)} · updated {o.updatedAt.toISOString().slice(0, 10)}</span></span>
          <TransferPill status={o.status} />
        </Link></li>);
    })}</ul>
  );
}
