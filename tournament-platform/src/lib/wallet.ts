/**
 * GSN Wallet and the Grand (G): pure rules, no database. Money stays in integer minor units; Grands are only how it
 * is shown. A Grand has a fixed, published price per currency (USD: 10 cents) and never gains or loses value.
 */

export const GRAND = { name: "Grand", plural: "Grands", symbol: "G" } as const;
export const WALLET_PROVIDER = "gsn_wallet";
/** Paying with Grands takes 5% off, out of GSN's own commission (no provider fee is paid on the spend). */
export const WALLET_DISCOUNT_BP = 500;
/** Top-up bundles, in Grands. */
export const BUNDLES = [50, 100, 250, 500, 1000] as const;
export const MAX_TOPUP_GRANDS = 5000;
/**
 * Bonus Grands on larger bundles, in basis points of the Grands bought: G500 +5% (G25), G1,000 and more +10% (G100+).
 * GSN pays for them from its own money (a marketing cost): clubs and players are paid in full whatever is spent.
 */
export const BONUS_TIERS = [{ from: 1000, bp: 1000 }, { from: 500, bp: 500 }] as const;
export function bonusGrands(grands: number) {
  const t = BONUS_TIERS.find((x) => grands >= x.from);
  return t ? Math.floor((grands * t.bp) / 10000) : 0;
}
/** A guardian's top-up link lasts this long. */
export const GUARDIAN_LINK_DAYS = 7;
/** Purposes Grands cannot pay for: gifts stay on their own free path, and Grands never buy Grands. */
export const WALLET_EXCLUDED = new Set(["wallet_topup", "donation", "access_fund", "player_bonus", "commission"]);

/** "G12" or "G12.5": up to one decimal, since a minor unit can be a fraction of a Grand. */
export function formatGrands(minor: number, minorPerGrand: number) {
  const g = minor / minorPerGrand;
  const r = Math.floor(g * 10) / 10;
  return `G${Number.isInteger(r) ? r.toLocaleString("en-US") : r.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
}
export const grandsToMinor = (grands: number, minorPerGrand: number) => grands * minorPerGrand;

/**
 * The discount for paying gross with Grands. GSN funds it from its commission, so where someone else is paid it is
 * never more than that commission: the club or player always gets their full share.
 */
export function walletDiscount(p: { grossMinor: number; commissionBp: number | null; toGsn: boolean }) {
  if (!Number.isInteger(p.grossMinor) || p.grossMinor <= 0) return 0;
  const d = Math.floor((p.grossMinor * WALLET_DISCOUNT_BP) / 10000);
  if (p.toGsn) return d;
  const commission = Math.floor((p.grossMinor * (p.commissionBp ?? 0)) / 10000);
  return Math.max(0, Math.min(d, commission));
}

export type Lot = { id: string; provider: string; providerMode: string | null; currency: string; remainingMinor: number; createdAt: Date };

/**
 * Choose which lots pay `amount`: all from one provider balance (the money behind them must be paid out from one
 * place), oldest first. The balance is the one whose oldest lot is oldest among those that can cover it.
 * Returns null when no single balance covers the amount.
 */
export function pickLots(lots: Lot[], currency: string, amount: number) {
  if (amount <= 0) return null;
  const groups = new Map<string, Lot[]>();
  for (const l of lots.filter((x) => x.currency === currency && x.remainingMinor > 0).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())) {
    const k = `${l.provider}|${l.providerMode ?? "-"}`;
    groups.set(k, [...(groups.get(k) ?? []), l]);
  }
  for (const g of groups.values()) {
    if (g.reduce((a, l) => a + l.remainingMinor, 0) < amount) continue;
    let left = amount; const take: { lot: Lot; amount: number }[] = [];
    for (const l of g) { if (left <= 0) break; const t = Math.min(l.remainingMinor, left); take.push({ lot: l, amount: t }); left -= t; }
    return { provider: g[0].provider, providerMode: g[0].providerMode, take };
  }
  return null;
}

/** Grands back for a refund of `refund` out of a `gross` payment the fan paid `paid` for (after the discount). */
export const refundToWallet = (p: { grossMinor: number; paidMinor: number; refundMinor: number }) =>
  p.grossMinor <= 0 ? 0 : Math.floor((p.refundMinor * p.paidMinor) / p.grossMinor);

export function limitProblem(p: { limitMinor: number | null; spentThisMonthMinor: number; amountMinor: number; show: (m: number) => string }) {
  if (p.limitMinor === null) return null;
  if (p.spentThisMonthMinor + p.amountMinor > p.limitMinor) return `This would pass your monthly limit of ${p.show(p.limitMinor)} (${p.show(Math.max(0, p.limitMinor - p.spentThisMonthMinor))} left). Change it on your wallet page.`;
  return null;
}
