import "server-only";
import { providersFor, providersWithWallet } from "@/lib/billing/providers";
import { feeRate } from "@/lib/sponsorship-data";
import { PURPOSE_FEE, type Purpose } from "@/lib/payments/rules";
import { formatGrands, walletDiscount, WALLET_EXCLUDED, WALLET_PROVIDER } from "@/lib/wallet";
import { walletBalance, walletRate } from "@/lib/wallet-server";

const METHOD = { card: "Card", mobile_money: "Mobile money" } as const;
export type PayChoice = { id: string; name: string; title: string; sub: string; test: boolean; mode: string; checked: boolean; wallet: boolean };

/**
 * The ways to pay at one checkout, ready to show: GSN Grands first where they can pay for this purpose, with the
 * buyer's balance and the price in Grands after the 5% discount. Grands are pre-chosen only when the balance covers it.
 */
export async function payChoices(o: { userId: string | null; country: string | null; currency: string; includeSandbox: boolean; purpose: Purpose; grossMinor?: number; toGsn?: boolean }): Promise<PayChoice[]> {
  const allowWallet = Boolean(o.userId) && !WALLET_EXCLUDED.has(o.purpose);
  const list = allowWallet ? await providersWithWallet(o.country, o.currency, { includeSandbox: o.includeSandbox }) : await providersFor(o.country, o.currency, { includeSandbox: o.includeSandbox });
  let balance = 0, rate: number | null = null, due: number | null = null;
  if (allowWallet && list.some((p) => p.id === WALLET_PROVIDER)) {
    [rate, balance] = await Promise.all([walletRate(o.currency), walletBalance(o.userId!, o.currency)]);
    if (o.grossMinor) {
      const kind = PURPOSE_FEE[o.purpose];
      const bp = o.toGsn ? null : kind ? await feeRate(kind) : null;
      due = o.grossMinor - walletDiscount({ grossMinor: o.grossMinor, commissionBp: bp, toGsn: Boolean(o.toGsn) });
    }
  }
  const walletFirst = rate !== null && balance > 0 && (due === null || balance >= due);
  let chosen = false;
  return list.map((p) => {
    const isW = p.id === WALLET_PROVIDER;
    const checked = !chosen && (isW ? walletFirst : true);
    if (checked) chosen = true;
    return isW && rate !== null
      ? { id: p.id, name: p.name, title: `GSN Grands${due !== null ? `: ${formatGrands(due, rate)}` : ""}`, sub: `Balance ${formatGrands(balance, rate)} · 5% off, no payment fee`, test: false, mode: p.mode, checked, wallet: true }
      : { id: p.id, name: p.name, title: p.methods.map((m) => METHOD[m]).join(" or "), sub: `Processed securely by ${p.name}.`, test: p.testMode, mode: p.mode, checked, wallet: false };
  });
}
