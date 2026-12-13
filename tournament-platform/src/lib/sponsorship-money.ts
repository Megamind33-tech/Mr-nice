/**
 * Commercial Exchange phase 2: sponsorship money through GSN. Pure rules, tested in tests/sponsorship-money.test.ts.
 * Commitments, payments and deliveries are kept apart: committed is a promise, paid is only what a provider confirmed.
 */
import { feeMinor } from "./sponsor.ts";

/** What a sponsorship is made of. Only cash is paid through GSN; the rest is delivered and confirmed. */
export const CONTRIBUTION_KINDS = {
  cash: "Cash", product: "Products or equipment", discount: "Product discount", service: "Services", accommodation: "Accommodation",
  transport: "Transport", meals: "Meals and catering", infrastructure: "Infrastructure work",
} as const;
export type ContributionKind = keyof typeof CONTRIBUTION_KINDS;
export const isContributionKind = (k: string): k is ContributionKind => k in CONTRIBUTION_KINDS;

/** Delivery of a non-cash contribution: the sponsor marks it delivered, the beneficiary confirms it. */
export const DELIVERY = { pending: "Not delivered yet", delivered: "Delivered: waiting for confirmation", confirmed: "Received and confirmed" } as const;
export type Delivery = keyof typeof DELIVERY;
export function canMoveDelivery(from: Delivery, to: Delivery, side: "brand" | "recipient") {
  if (from === "pending" && to === "delivered") return side === "brand";
  if (from === "delivered" && to === "confirmed") return side === "recipient";
  if (from === "delivered" && to === "pending") return side === "recipient"; // "not received"
  return false;
}

/**
 * The money position of one cash sponsorship from its payments. Only succeeded payments count as paid; partly
 * refunded ones count less their refunds. Pending payments are shown apart and reserve their amount so a sponsor
 * can't start two payments for the same balance.
 */
export function offerMoney(committedMinor: number, pays: { status: string; amountMinor: number; refundedMinor?: number; createdAt?: Date }[], now = new Date()) {
  let paid = 0, pending = 0;
  for (const p of pays) {
    if (p.status === "succeeded" || p.status === "partially_refunded") paid += p.amountMinor - (p.refundedMinor ?? 0);
    else if (p.status === "pending" && (!p.createdAt || now.getTime() - p.createdAt.getTime() < 30 * 6e4)) pending += p.amountMinor;
  }
  const outstanding = Math.max(0, committedMinor - paid - pending);
  return { committed: committedMinor, paid, pending, outstanding, fullyPaid: paid >= committedMinor };
}

/** An instalment must be a positive whole amount and no more than what is outstanding. */
export function instalmentProblem(amountMinor: number, outstandingMinor: number) {
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) return "Enter an amount to pay.";
  if (outstandingMinor <= 0) return "Nothing is left to pay on this sponsorship.";
  if (amountMinor > outstandingMinor) return "That is more than is left to pay.";
  return null;
}

/**
 * One commitment split across beneficiaries. Each line is what the sponsor pays that beneficiary (gross); GSN's
 * disclosed programme allocation is the sponsorship fee on each payment, so the beneficiary receives gross less
 * that (and less the payment provider's own fee, known only when paid).
 */
export function allocate(lines: { key: string; grossMinor: number }[], feeBp: number | null) {
  const out = lines.map((l) => { const gsn = feeBp ? feeMinor(l.grossMinor, feeBp) : 0; return { ...l, gsnMinor: gsn, netMinor: l.grossMinor - gsn }; });
  const total = out.reduce((n, l) => n + l.grossMinor, 0);
  return { lines: out, totalMinor: total, gsnMinor: out.reduce((n, l) => n + l.gsnMinor, 0), netMinor: out.reduce((n, l) => n + l.netMinor, 0) };
}

/** Split an amount equally across n beneficiaries; the remainder goes to the first ones so the parts add up exactly. */
export function splitEqually(totalMinor: number, n: number) {
  if (n <= 0) return [];
  const base = Math.floor(totalMinor / n), extra = totalMinor - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0));
}

export function commitmentProblem(c: { title: string; lines: { grossMinor: number }[]; kind: string }) {
  if (c.title.trim().length < 3) return "Give the commitment a title.";
  if (!isContributionKind(c.kind)) return "Choose what you are contributing.";
  if (c.lines.length < 1) return "Choose at least one club or player.";
  if (c.lines.length > 50) return "At most 50 beneficiaries in one commitment.";
  if (c.lines.some((l) => !Number.isInteger(l.grossMinor) || l.grossMinor <= 0)) return "Every beneficiary needs an amount above zero.";
  return null;
}

/** A renewal runs for the same length, starting the day after the current deal ends. */
export function renewalDates(startsOn: string, endsOn: string) {
  const day = 864e5, s = Date.parse(`${startsOn}T00:00:00Z`), e = Date.parse(`${endsOn}T00:00:00Z`);
  const len = Math.round((e - s) / day);
  const ns = new Date(e + day), ne = new Date(e + day + len * day);
  return { startsOn: ns.toISOString().slice(0, 10), endsOn: ne.toISOString().slice(0, 10) };
}
