import { money } from "@/lib/site-data";

type Line = { label: string; cents: number; currency: string; n?: number; note?: string };

/**
 * Money in, by stream, as a ledger: figures right-aligned in tabular numerals, per currency (amounts are never added
 * across currencies). Under it, paid orders over the last six months in the main currency as a bar chart.
 */
export function MoneyLedger({ lines, months, currency, empty }: { lines: Line[]; months: { month: string; cents: number }[]; currency: string; empty: string }) {
  const max = Math.max(1, ...months.map((m) => m.cents));
  return (
    <div>
      {lines.length ? (
        <table className="w-full text-sm">
          <caption className="sr-only">Money received by stream</caption>
          <tbody className="divide-y divide-black/[0.07]">{lines.map((l) => (
            <tr key={`${l.label}-${l.currency}`}>
              <th scope="row" className="py-2.5 text-left font-medium">{l.label}{l.note && <span className="block text-xs font-normal text-black/50">{l.note}</span>}</th>
              <td className="py-2.5 text-right text-xs text-black/50">{l.n != null ? `${l.n} ${l.n === 1 ? "payment" : "payments"}` : ""}</td>
              <td className="w-32 py-2.5 text-right font-[family-name:var(--font-display)] text-xl font-bold tabular-nums">{money(l.cents, l.currency)}</td>
            </tr>))}</tbody>
        </table>
      ) : <p className="py-4 text-sm text-black/55">{empty}</p>}
      {months.length > 0 && (
        <figure className="mt-4">
          <figcaption className="text-xs text-black/55">Paid orders by month, {currency}</figcaption>
          <div className="mt-2 flex h-24 items-end gap-2" role="img" aria-label={months.map((m) => `${m.month}: ${money(m.cents, currency)}`).join("; ")}>
            {months.map((m) => (
              <div key={m.month} className="group relative flex h-full flex-1 flex-col justify-end">
                <div className="rounded-t-[4px] bg-[#14160f] transition-colors group-hover:bg-[#7fa80f]" style={{ height: `${Math.max(2, (m.cents / max) * 100)}%` }} />
                <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-[#14160f] px-1.5 py-0.5 text-[11px] text-white group-hover:block">{money(m.cents, currency)}</span>
              </div>))}
          </div>
          <div className="mt-1 flex gap-2 text-[11px] text-black/50">{months.map((m) => <span key={m.month} className="flex-1 text-center">{new Date(`${m.month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}</span>)}</div>
        </figure>)}
    </div>
  );
}
