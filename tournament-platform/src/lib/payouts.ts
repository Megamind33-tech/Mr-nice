/**
 * Payouts: paying clubs, players, sellers and organisations what GSN collected for them. Pure rules only.
 * Money in integer minor units. A payment is paid out only after its provider confirmed it AND the hold period ended,
 * so refunds inside the hold never claw back money already sent.
 */
export const PARTY_TYPES = ["club", "player", "seller", "organization"] as const;
export type PartyType = (typeof PARTY_TYPES)[number];

export const PAYOUT_STATUS = {
  awaiting_approval: "Waiting for GSN to approve",
  queued: "Ready to send",
  processing: "Sent to the payment provider",
  succeeded: "Paid",
  failed: "Failed: money is back in your balance",
  cancelled: "Cancelled: money is back in your balance",
} as const;
export type PayoutStatus = keyof typeof PAYOUT_STATUS;

export const NETWORKS = { mtn: "MTN Mobile Money", airtel: "Airtel Money", zamtel: "Zamtel Kwacha", other: "Other mobile money" } as const;
export type Network = keyof typeof NETWORKS;

/** Days a confirmed payment is held before it can be paid out (matches the 14-day shop refund window by default). */
export const DEFAULT_HOLD_DAYS = 14;
/** A new or changed payout account cannot receive money for this long: time for the owner to notice a hijack. */
export const ACCOUNT_COOLING_HOURS = 24;
/** When a just-saved account may be paid. A seconds override exists for tests only, and only in test mode. */
export function usableFromNow(now: Date, env: Record<string, string | undefined> = {}) {
  const s = env.PAYMENTS_TEST_MODE === "1" && env.PAYOUT_COOLING_SECONDS ? Number(env.PAYOUT_COOLING_SECONDS) : NaN;
  return new Date(now.getTime() + (Number.isFinite(s) && s >= 0 ? s * 1000 : ACCOUNT_COOLING_HOURS * 3600e3));
}

/** When a confirmed payment becomes payable. A seconds override exists for tests only, and only in test mode. */
export function payableAt(confirmedAt: Date, env: Record<string, string | undefined> = {}) {
  const s = env.PAYMENTS_TEST_MODE === "1" && env.PAYOUT_HOLD_SECONDS ? Number(env.PAYOUT_HOLD_SECONDS) : NaN;
  const ms = Number.isFinite(s) && s >= 0 ? s * 1000 : Number(env.PAYOUT_HOLD_DAYS ?? DEFAULT_HOLD_DAYS) * 864e5;
  return new Date(confirmedAt.getTime() + ms);
}

/** What the party is owed from one payment: its share less the same proportion of any refund. */
export function owedFrom(p: { amountMinor: number; beneficiaryMinor: number | null; refundedMinor: number }) {
  const share = p.beneficiaryMinor ?? 0;
  if (p.amountMinor <= 0 || share <= 0) return 0;
  const left = Math.max(0, p.amountMinor - p.refundedMinor);
  return Math.floor((share * left) / p.amountMinor);
}

export type Payable = { id: string; provider: string; providerMode: string | null; currency: string; owed: number; payableAt: Date };

/** Group what is owed by provider, mode and currency: money can only leave from the provider balance it came into. */
export function balances(rows: Payable[], now = new Date()) {
  const m = new Map<string, { provider: string; mode: string; currency: string; available: number; held: number; ids: string[]; nextAt: Date | null }>();
  for (const r of rows) {
    if (r.owed <= 0) continue;
    const key = `${r.provider}|${r.providerMode ?? "-"}|${r.currency}`;
    const b = m.get(key) ?? { provider: r.provider, mode: r.providerMode ?? "-", currency: r.currency, available: 0, held: 0, ids: [], nextAt: null };
    if (r.payableAt <= now) { b.available += r.owed; b.ids.push(r.id); }
    else { b.held += r.owed; if (!b.nextAt || r.payableAt < b.nextAt) b.nextAt = r.payableAt; }
    m.set(key, b);
  }
  return [...m.values()];
}

export function accountProblem(a: { method: string; network?: string; accountNumber: string; accountName: string; bankCode?: string }) {
  if (a.accountName.trim().length < 3) return "Enter the account holder's full name as the provider has it.";
  if (a.method === "mobile_money") {
    if (!a.network || !(a.network in NETWORKS)) return "Choose the mobile money network.";
    if (!/^\+?\d{9,15}$/.test(a.accountNumber.replace(/\s/g, ""))) return "Enter the mobile money number with its country code, digits only, for example 260971234567.";
    return null;
  }
  if (a.method === "bank") {
    if (!/^[A-Za-z0-9]{5,34}$/.test(a.accountNumber.replace(/\s/g, ""))) return "Enter the bank account number.";
    if (!a.bankCode?.trim()) return "Enter the bank code your bank gave you.";
    return null;
  }
  return "Choose mobile money or bank.";
}

export const maskNumber = (n: string) => n.length <= 4 ? n : `${"•".repeat(Math.min(6, n.length - 4))}${n.slice(-4)}`;

/**
 * Whether a payout needs a GSN admin before it leaves: the first payout to an account, or any payout above the
 * party's usual size (three times its largest earlier successful payout), or a provider whose payout API is unconfirmed.
 */
export function needsApproval(p: { amount: number; accountPaidBefore: boolean; largestEarlier: number; providerConfirmed: boolean }) {
  if (!p.providerConfirmed) return "This provider's payouts are not confirmed yet.";
  if (!p.accountPaidBefore) return "First payout to this account.";
  if (p.largestEarlier > 0 && p.amount > p.largestEarlier * 3) return "Much larger than earlier payouts.";
  return null;
}

/** Automatic payouts: a balance at or above the party's minimum goes out on the next run. */
export const autoDue = (available: number, minimum: number) => available > 0 && available >= Math.max(1, minimum);

/** A payout reference the provider will accept: letters, digits and dashes. */
export const payoutReference = (id: string) => `GSN-PO-${id.replace(/-/g, "").slice(0, 16).toUpperCase()}`;
