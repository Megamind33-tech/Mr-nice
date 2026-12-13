import { formatMoney } from "@/lib/billing/rules";
import { PURPOSES, type Purpose } from "@/lib/payments/rules";
import { totalsByCurrency, type Line } from "@/lib/reports";

/** Confirmed money by purpose and currency, with a total per currency. */
export function MoneyTable({ lines, emptyText }: { lines: Line[]; emptyText: string }) {
  if (!lines.length) return <p className="p-4 text-sm text-black/60">{emptyText}</p>;
  const tot = totalsByCurrency(lines);
  const m = formatMoney;
  return (
    <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm">
      <thead><tr className="border-b border-black/10 text-left text-black/60"><th className="px-4 py-2 font-medium">What for</th><th className="px-4 py-2 font-medium">Payments</th><th className="px-4 py-2 text-right font-medium">Paid in</th><th className="px-4 py-2 text-right font-medium">Refunded</th><th className="px-4 py-2 text-right font-medium">Provider fees</th><th className="px-4 py-2 text-right font-medium">GSN kept</th><th className="px-4 py-2 text-right font-medium">For others</th></tr></thead>
      <tbody>{lines.map((l) => <tr key={l.key} className="border-b border-black/5"><td className="px-4 py-2">{PURPOSES[l.purpose as Purpose] ?? l.purpose} ({l.currency})</td><td className="px-4 py-2 tabular-nums">{l.count}</td><td className="px-4 py-2 text-right tabular-nums">{m(l.gross, l.currency)}</td><td className="px-4 py-2 text-right tabular-nums">{m(l.refunded, l.currency)}</td><td className="px-4 py-2 text-right tabular-nums">{m(l.providerFee, l.currency)}</td><td className="px-4 py-2 text-right tabular-nums">{m(l.gsn, l.currency)}</td><td className="px-4 py-2 text-right tabular-nums">{m(l.toOthers, l.currency)}</td></tr>)}
        {tot.map((t) => <tr key={t.currency} className="font-semibold"><td className="px-4 py-2">Total {t.currency}</td><td className="px-4 py-2 tabular-nums">{t.count}</td><td className="px-4 py-2 text-right tabular-nums">{m(t.gross, t.currency)}</td><td className="px-4 py-2 text-right tabular-nums">{m(t.refunded, t.currency)}</td><td className="px-4 py-2 text-right tabular-nums">{m(t.providerFee, t.currency)}</td><td className="px-4 py-2 text-right tabular-nums">{m(t.gsn, t.currency)}</td><td className="px-4 py-2 text-right tabular-nums">{m(t.toOthers, t.currency)}</td></tr>)}</tbody>
    </table></div>
  );
}

export function RangeForm({ action, from, to, extra }: { action: string; from: string; to: string; extra?: React.ReactNode }) {
  return (
    <form action={action} className="mb-5 flex flex-wrap items-end gap-3 text-sm">
      <label className="grid gap-1 font-semibold">From<input type="date" name="from" defaultValue={from} className="h-10 border border-black/20 px-2 font-normal" /></label>
      <label className="grid gap-1 font-semibold">To<input type="date" name="to" defaultValue={to} className="h-10 border border-black/20 px-2 font-normal" /></label>
      <button className="h-10 bg-[#14160f] px-4 font-semibold text-white">Show</button>{extra}
    </form>
  );
}

