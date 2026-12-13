/**
 * Club shop checkout on GSN: promo codes, referral attribution and commissions. Pure rules only.
 * Money in integer minor units. A commission is earned only on a provider-confirmed payment and stays pending
 * through the refund window; a refund cancels it.
 */

export const REF_COOKIE = "gsn_ref";
export const REFUND_WINDOW_DAYS = 14;
export const ORDER_PURPOSE = { product: "merchandise", ticket: "ticket", donation: "donation" } as const;

export type Promo = { code: string; percentOff: number | null; amountOffMinor: number | null; appliesTo: string; maxUses: number | null; used: number; startsOn: string | null; endsOn: string | null; active: boolean };

export const normCode = (s: string) => s.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 24);

/** Why a code can't be used on this order, or null. Donations never take codes. */
export function promoProblem(p: Promo | null, kind: string, today: string) {
  if (!p || !p.active) return "That code isn't valid.";
  if (kind === "donation") return "Codes can't be used on donations.";
  if (p.appliesTo !== "all" && p.appliesTo !== kind) return `That code is for ${p.appliesTo === "product" ? "shop items" : "tickets"} only.`;
  if (p.startsOn && today < p.startsOn) return "That code isn't active yet.";
  if (p.endsOn && today > p.endsOn) return "That code has expired.";
  if (p.maxUses != null && p.used >= p.maxUses) return "That code has been used up.";
  return null;
}

/** The discount in minor units, never more than the subtotal less one minor unit... unless it is a full 100% code. */
export function promoDiscount(p: Pick<Promo, "percentOff" | "amountOffMinor">, subtotalMinor: number) {
  const raw = p.percentOff != null ? Math.floor((subtotalMinor * p.percentOff) / 100) : (p.amountOffMinor ?? 0);
  return Math.max(0, Math.min(subtotalMinor, raw));
}

export function promoShapeProblem(d: { percentOff: number | null; amountOffMinor: number | null; code: string; startsOn: string; endsOn: string }) {
  if (d.code.length < 3) return "Use at least 3 letters or numbers for the code.";
  if ((d.percentOff == null) === (d.amountOffMinor == null)) return "Give either a percentage or an amount off, not both.";
  if (d.percentOff != null && (!Number.isInteger(d.percentOff) || d.percentOff < 1 || d.percentOff > 100)) return "A percentage must be 1 to 100.";
  if (d.amountOffMinor != null && d.amountOffMinor <= 0) return "Enter an amount off.";
  if (d.startsOn && d.endsOn && d.endsOn < d.startsOn) return "The end date is before the start date.";
  return null;
}

/** Commission on what the buyer actually paid (after any discount), rounded down. 0.01%-30%. */
export function commissionFor(paidMinor: number, bp: number) {
  if (!Number.isInteger(bp) || bp <= 0) return 0;
  return Math.floor((paidMinor * bp) / 10_000);
}
export const commissionRateProblem = (bp: number) => (!Number.isInteger(bp) || bp < 1 || bp > 3000 ? "Set a commission between 0.01% and 30%." : null);

export const COMMISSION_STATUS = { pending: "Pending: refund window open", approved: "Approved: due to the player", paid: "Paid to the player", cancelled: "Cancelled (refunded)" } as const;
export type CommissionStatus = keyof typeof COMMISSION_STATUS;

/** Pending becomes approved once the refund window has passed; the stored status is updated lazily. */
export function commissionState(c: { status: string; holdUntil: Date }, now: Date): CommissionStatus {
  if (c.status === "pending" && now >= c.holdUntil) return "approved";
  return c.status as CommissionStatus;
}
/** End of the refund window. A test-only override (PAYMENTS_TEST_MODE) shortens it so end-to-end tests can pass it. */
export function holdUntil(paidAt: Date, env: Record<string, string | undefined> = typeof process === "undefined" ? {} : process.env) {
  const s = env.PAYMENTS_TEST_MODE === "1" && env.COMMISSION_HOLD_SECONDS ? Number(env.COMMISSION_HOLD_SECONDS) : NaN;
  return new Date(paidAt.getTime() + (Number.isFinite(s) && s >= 0 ? s * 1000 : REFUND_WINDOW_DAYS * 864e5));
}

export const isRefCode = (s: string) => /^[A-Z0-9]{6,12}$/.test(s);
