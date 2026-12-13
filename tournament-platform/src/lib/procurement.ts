/**
 * Procurement: an accepted supplier quote becomes a purchase order, paid through GSN (or recorded as paid directly),
 * delivered by the supplier and confirmed by the club, then rated. Kept apart from sponsorship: a purchase is paid
 * as purpose `equipment` (gear) or `marketplace` (services), never `sponsorship`. Pure rules only.
 */

export const PO_STATUS = {
  issued: "Ordered", dispatched: "On its way", delivered: "Delivered: waiting for the club",
  received: "Received and confirmed", disputed: "Problem reported", cancelled: "Cancelled",
} as const;
export type PoStatus = keyof typeof PO_STATUS;
export type PoSide = "club" | "supplier";

/** Who may move an order from one state to the next. The club confirms receipt; only the supplier says it shipped. */
const MOVES: Record<PoSide, [PoStatus, PoStatus][]> = {
  supplier: [["issued", "dispatched"], ["issued", "delivered"], ["dispatched", "delivered"], ["disputed", "delivered"], ["issued", "cancelled"]],
  club: [["delivered", "received"], ["delivered", "disputed"], ["dispatched", "disputed"], ["issued", "cancelled"]],
};
export function canMovePo(from: string, to: string, side: PoSide) {
  return MOVES[side].some(([a, b]) => a === from && b === to);
}

/** Cancelling is only possible before anything has been paid through GSN; money already taken is refunded by an admin. */
export function cancelProblem(paidMinor: number, pendingMinor: number) {
  if (paidMinor > 0) return "Part of this order is already paid through GSN. Ask GSN support to cancel and refund it.";
  if (pendingMinor > 0) return "A payment for this order is waiting for the provider. Try again in a few minutes.";
  return null;
}

/** Gear is paid as equipment, everything else as a marketplace service; each has its own fee rule. */
export const poPurpose = (listingKind: string | null) => (listingKind === "gear" ? "equipment" as const : "marketplace" as const);

export function ratingProblem(stars: number, status: string) {
  if (status !== "received") return "You can rate the supplier once you've confirmed the order arrived.";
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return "Choose 1 to 5 stars.";
  return null;
}

/** Average of whole-star ratings to one decimal, or null when there are none. */
export function ratingSummary(stars: number[]) {
  if (!stars.length) return null;
  return { avg: Math.round((stars.reduce((a, b) => a + b, 0) / stars.length) * 10) / 10, count: stars.length };
}

/**
 * A supply agreement's exclusivity is opt-in and must be narrow: a named scope (e.g. "match balls") and an end date
 * no more than three years after the start. Open-ended exclusivity is refused.
 */
export function supplyAgreementProblem(d: { startsOn: string; endsOn: string; exclusive: boolean; scope: string }, today: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.startsOn) || !/^\d{4}-\d{2}-\d{2}$/.test(d.endsOn)) return "Enter a start and end date.";
  if (d.endsOn <= d.startsOn) return "The end date must be after the start date.";
  if (d.endsOn < today) return "The agreement would already have ended.";
  if (d.exclusive) {
    if (d.scope.trim().length < 3) return "Say what the exclusivity covers, for example \"match balls\".";
    const max = new Date(`${d.startsOn}T00:00:00Z`); max.setUTCFullYear(max.getUTCFullYear() + 3);
    if (d.endsOn > max.toISOString().slice(0, 10)) return "Exclusivity can last at most three years.";
  }
  return null;
}

export function supplyTerms(v: { club: string; supplier: string; title: string; value: string; startsOn: string; endsOn: string; exclusive: boolean; scope: string; extra: string }) {
  return [
    `Supply agreement between ${v.club} (the club) and ${v.supplier} (the supplier).`,
    `What is supplied: ${v.title}.`,
    `Agreed value: ${v.value}.`,
    `Period: ${v.startsOn} to ${v.endsOn}.`,
    v.exclusive
      ? `Exclusivity: for ${v.scope} only, the club buys from this supplier during the period. Nothing else is exclusive.`
      : "Exclusivity: none. The club may buy from other suppliers.",
    "Each order is placed as a purchase order on GSN and paid through GSN or directly, as recorded on that order. Delivery counts only when the club confirms receipt.",
    "Either party may end the agreement with 30 days' written notice through GSN. Disputes go first to GSN support.",
    v.extra.trim() ? `Also agreed: ${v.extra.trim()}` : "",
  ].filter(Boolean).join("\n\n");
}

/** Person-to-person gear sales through GSN. */
export const MARKET_ORDER_STATUS = {
  pending: "Waiting for payment", paid: "Paid: seller to send", shipped: "Sent: waiting for the buyer", received: "Received",
  cancelled: "Cancelled", refunded: "Refunded",
} as const;
export type MarketOrderStatus = keyof typeof MARKET_ORDER_STATUS;
export function canMoveMarketOrder(from: string, to: string, side: "buyer" | "seller") {
  if (side === "seller") return from === "paid" && to === "shipped";
  return (from === "shipped" && to === "received") || (from === "pending" && to === "cancelled");
}
/** Only a fixed-price gear listing that is active, priced and not the buyer's own can be bought through GSN. */
export function buyableProblem(l: { kind: string; priceUnit: string; priceMinor: number | null; status: string; hidden: boolean; sellerId: string }, buyerId: string) {
  if (l.sellerId === buyerId) return "This is your own listing.";
  if (l.kind !== "gear" || l.priceUnit !== "fixed" || !l.priceMinor) return "This listing can't be bought online. Message the seller.";
  if (l.hidden || l.status !== "active") return "This listing is no longer available.";
  return null;
}
