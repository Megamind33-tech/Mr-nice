/**
 * The central payment service's pure rules: purposes, references, the split of a payment and its ledger lines.
 * No database, no provider. Tested in tests/payments.test.ts. Money is always integer minor units.
 */
import { randomBytes } from "node:crypto";
import { feeMinor, type FeeKind } from "../sponsor.ts";

export const PURPOSES = {
  subscription: "Plan subscription", team_registration: "Team registration", tournament_registration: "Tournament registration", ticket: "Ticket",
  merchandise: "Merchandise", equipment: "Equipment", sponsorship: "Sponsorship", donation: "Donation", platform_service: "GSN service", marketplace: "Marketplace", experience: "Player experience", access_fund: "Player Access Fund", media: "Fan support", commission: "Referral commission", player_bonus: "Player bonus", wallet_topup: "GSN Grands top-up", membership: "Club membership",
} as const;
export type Purpose = keyof typeof PURPOSES;
/** "fund": money held in the Player Access Fund for players' plans. Not GSN revenue until a grant is drawn. */
/** "wallet": money fans hold as Grands. Owed to them (wallet_liability) until spent; never GSN revenue. */
export type Party = "gsn" | "club" | "player" | "organization" | "seller" | "fund" | "wallet";

/**
 * Which commission applies when the money is for someone other than GSN. null: no commission.
 * Donations carry none, so community giving reaches the club whole (less the provider's own fee).
 */
export const PURPOSE_FEE: Record<Purpose, FeeKind | null> = {
  subscription: null, platform_service: null, donation: null,
  team_registration: "services", tournament_registration: "services", ticket: "tickets",
  merchandise: "equipment", equipment: "equipment", sponsorship: "sponsorship", marketplace: "services", experience: "experiences", access_fund: null, media: "media", commission: null,
  // GSN's fee on club-to-player bonuses (2% at launch, set by admins under fee rules); the provider fee also applies.
  player_bonus: "bonuses", wallet_topup: null,
  // Membership is fan support for the club: the same fee as fan support on channels.
  membership: "media",
};

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L: read aloud over the phone
/** GSN's own transaction reference, unique per attempt: GSN-7K2M9QXH4RTP. */
export function makeReference(bytes: Buffer = randomBytes(12)) {
  let s = "";
  for (const b of bytes) s += ALPHABET[b % ALPHABET.length];
  return `GSN-${s.slice(0, 12)}`;
}
export const isReference = (s: string) => /^GSN-[A-Z0-9]{12}$/.test(s);

/**
 * How a confirmed gross amount divides. The provider's fee comes off the beneficiary's share (or GSN's revenue when
 * GSN is the beneficiary); GSN's commission is taken on the gross. Nothing here is money anyone can withdraw: it is
 * a record of what the provider settles and to whom it is owed.
 */
export function splitPayment(p: { grossMinor: number; providerFeeMinor: number; beneficiary: Party; commissionBp: number | null }) {
  const { grossMinor: g, providerFeeMinor: f } = p;
  for (const n of [g, f]) if (!Number.isInteger(n) || n < 0) throw new Error("amounts must be non-negative integers");
  if (f > g) throw new Error("the provider fee cannot exceed the payment");
  if (p.beneficiary === "gsn") return { commissionMinor: 0, beneficiaryMinor: 0, gsnRevenueMinor: g - f, netSettlementMinor: g - f };
  const commission = p.commissionBp ? Math.min(feeMinor(g, p.commissionBp), g - f) : 0;
  return { commissionMinor: commission, beneficiaryMinor: g - f - commission, gsnRevenueMinor: commission, netSettlementMinor: g - f };
}

/** Balanced double-entry lines for a confirmed payment (they always sum to zero). */
export function paymentLines(p: { grossMinor: number; providerFeeMinor: number; beneficiary: Party; commissionMinor: number }) {
  const { grossMinor: g, providerFeeMinor: f, commissionMinor: c } = p;
  const lines: { account: string; amountMinor: number }[] = [{ account: "provider_clearing", amountMinor: g - f }];
  if (f) lines.push({ account: "provider_fees", amountMinor: f });
  if (p.beneficiary === "gsn") lines.push({ account: "revenue", amountMinor: -g });
  else {
    if (f) lines.push({ account: "provider_fees_recharged", amountMinor: -f });
    lines.push({ account: p.beneficiary === "fund" ? "access_fund" : p.beneficiary === "wallet" ? "wallet_liability" : "beneficiary_payable", amountMinor: -(g - f - c) });
    if (c) lines.push({ account: "gsn_commission", amountMinor: -c });
  }
  return lines.filter((l) => l.amountMinor !== 0);
}

/** Payment states a person sees, in plain words. */
export const STATE: Record<string, { label: string; tone: "wait" | "ok" | "bad" | "info" }> = {
  initiated: { label: "Waiting for confirmation", tone: "wait" },
  succeeded: { label: "Paid", tone: "ok" },
  failed: { label: "Failed: no money was taken", tone: "bad" },
  abandoned: { label: "Not completed", tone: "bad" },
  refunded: { label: "Refunded", tone: "info" },
  partially_refunded: { label: "Partly refunded", tone: "info" },
};

/** An attempt still unconfirmed after this long is closed as abandoned, once the provider also says it is not paid. */
export const ABANDON_AFTER_MS = 24 * 3600e3;
/** How often to ask the provider again about an unconfirmed payment: quickly at first, then less often. */
export function nextCheckDue(createdAt: Date, checks: number, lastCheckedAt: Date | null, now = new Date()) {
  const gap = [60e3, 2 * 60e3, 5 * 60e3, 15 * 60e3, 60 * 60e3][Math.min(checks, 4)];
  return now.getTime() - (lastCheckedAt ?? createdAt).getTime() >= gap;
}
