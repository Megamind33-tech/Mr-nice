/**
 * Player Access Fund: pure rules. Donors and sponsors give money into the fund; administrators grant players plans
 * from it. No database here. Tested in tests/access-fund.test.ts. Money is always integer minor units.
 */
import { z } from "zod";

export const MAX_MONTHS = 6;
export const GIFT_MIN_MINOR = 1000; // K10
export const GIFT_MAX_MINOR = 10_000_000; // K100,000
export const FUND_CURRENCY = "ZMW"; // the fund runs in kwacha while player plans are priced for Zambia

export const REQUEST_STATUS = { requested: "Waiting for a decision", approved: "Approved", declined: "Not approved", withdrawn: "Withdrawn" } as const;
export type RequestStatus = keyof typeof REQUEST_STATUS;

export const requestSchema = z.object({
  plan: z.string().min(1, "Choose a plan."),
  months: z.coerce.number().int().min(1).max(MAX_MONTHS, `Ask for ${MAX_MONTHS} months at most.`),
  reason: z.string().trim().min(20, "Tell us a little more: at least 20 characters.").max(1500, "Keep it under 1,500 characters."),
});

/** What a grant draws from the fund: the plan's monthly price for each month granted. */
export function grantCost(monthMinor: number, months: number) {
  if (!Number.isInteger(monthMinor) || monthMinor <= 0) throw new Error("price must be a positive integer");
  if (!Number.isInteger(months) || months < 1 || months > MAX_MONTHS) throw new Error("months out of range");
  return monthMinor * months;
}

/**
 * The fund's balance from its ledger lines. Gifts credit the access_fund account (negative amounts), grants and
 * refunds of gifts debit it (positive), so the balance is the negated sum.
 */
export function fundBalance(lines: { account: string; amountMinor: number }[]) {
  return -lines.filter((l) => l.account === "access_fund").reduce((s, l) => s + l.amountMinor, 0);
}

/** Balanced ledger lines for a grant: the fund pays GSN for the player's plan. */
export const grantLines = (amountMinor: number) => [{ account: "access_fund", amountMinor }, { account: "revenue", amountMinor: -amountMinor }];

/** Balanced ledger lines for refunding a gift: the money leaves the fund back to the donor. */
export const giftRefundLines = (amountMinor: number) => [{ account: "access_fund", amountMinor }, { account: "provider_clearing", amountMinor: -amountMinor }];

/** Why a grant cannot be approved, or null when it can. */
export function grantProblem(cost: number, balance: number) {
  if (cost > balance) return "The fund does not hold enough for this grant yet. Approve fewer months or wait for more gifts.";
  return null;
}

export function giftProblem(amountMinor: number) {
  if (!Number.isInteger(amountMinor)) return "Enter an amount.";
  if (amountMinor < GIFT_MIN_MINOR) return "The smallest gift is K10.";
  if (amountMinor > GIFT_MAX_MINOR) return "For gifts over K100,000, contact GSN so we can arrange it with you.";
  return null;
}
