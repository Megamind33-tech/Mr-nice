import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { setWalletRate } from "@/app/actions/wallet";
import { WsField, WsForm } from "@/components/workspace/forms";
import { requireAdmin } from "@/lib/admin";
import { formatMoney } from "@/lib/billing/rules";
import { walletLiability, walletRates } from "@/lib/wallet-server";

export const metadata: Metadata = { title: "GSN Wallet | Admin", robots: { index: false } };

export default function AdminWallet() {
  return <Suspense fallback={<p className="py-16 text-black/60">Loading...</p>}><View /></Suspense>;
}

async function View() {
  await connection();
  if (!(await requireAdmin())) return <div className="py-16"><h1 className="mk-h text-4xl">Not available</h1></div>;
  const [rates, owed] = await Promise.all([walletRates(), walletLiability()]);
  return (
    <div className="grid gap-8">
      <div>
        <h1 className="mk-h text-5xl">GSN Wallet</h1>
        <p className="mt-2 max-w-2xl text-black/60">What GSN owes fans in Grands. This money is not GSN&apos;s: keep it apart from operating money, as local law requires. The two columns must match; a difference means a record and the ledger disagree.</p>
      </div>
      <section aria-label="Owed to fans">
        {!owed.length ? <p className="text-sm text-black/60">No Grands held yet.</p> : (
          <table className="w-full text-sm"><thead><tr className="text-left text-black/60"><th className="py-2">Currency</th><th>Held by fans (records)</th><th>Wallet liability (ledger)</th><th>Holders</th></tr></thead>
            <tbody>{owed.map((o) => (
              <tr key={o.currency} className="border-t border-black/10"><td className="py-2">{o.currency}</td><td className="tabular-nums">{formatMoney(o.records, o.currency)}</td>
                <td className={`tabular-nums ${o.records === o.ledger ? "" : "font-semibold text-red-700"}`}>{formatMoney(o.ledger, o.currency)}{o.records === o.ledger ? "" : " (differs)"}</td><td>{o.holders}</td></tr>))}</tbody></table>)}
      </section>
      <section aria-label="Grand prices" className="grid gap-3">
        <h2 className="text-xl font-semibold">Grand price per currency</h2>
        <p className="max-w-2xl text-sm text-black/65">Grands are sold only in currencies listed here. GSN uses no live exchange rate: you set each price, and it stays until you change it. Review the prices when exchange rates move. A new price applies to new top-ups only, so Grands already bought keep what was paid for them.</p>
        <table className="w-full max-w-xl text-sm"><thead><tr className="text-left text-black/55"><th className="py-1 font-medium">Currency</th><th className="font-medium">G1</th><th className="font-medium">G100</th><th className="font-medium">Last changed</th></tr></thead>
          <tbody>{rates.map((r) => <tr key={r.currency} className="border-t border-black/10"><td className="py-1.5">{r.currency}</td><td className="tabular-nums">{formatMoney(r.minorPerGrand, r.currency)}</td><td className="tabular-nums">{formatMoney(r.minorPerGrand * 100, r.currency)}</td><td>{new Date(r.updatedAt).toISOString().slice(0, 10)}</td></tr>)}</tbody></table>
        <WsForm action={setWalletRate} submit="Publish price" saved="Published. It applies to new top-ups.">
          <div className="grid gap-3 sm:grid-cols-2">
            <WsField label="Currency" name="currency" required placeholder="ZMW" maxLength={3} hint="Enter an existing currency to change its price." />
            <WsField label="Price of G1 in the smallest unit" name="minorPerGrand" inputMode="numeric" required placeholder="10" hint="USD: 10 means G1 = USD 0.10." />
          </div>
        </WsForm>
      </section>
    </div>
  );
}
