/**
 * Media earnings: fans support a club's match videos or an adult player's channel, paid through GSN.
 * Pure rules, tested in tests/media-earnings.test.ts. Money is integer minor units.
 *
 * Why this beats YouTube's split: YouTube's Partner Program pays creators 55% of ad revenue on long-form videos
 * (45% kept by YouTube) and 70% of channel memberships. GSN keeps 10% of fan support by default, so the creator
 * keeps 90% less only the payment provider's own fee. The rate is a fee rule administrators can change.
 */
import { feeMinor } from "./sponsor.ts";

export const DEFAULT_MEDIA_BP = 1000;
export const YOUTUBE_AD_SHARE_BP = 5500;
export const SUPPORT_MIN_MINOR = 500; // K5
export const SUPPORT_MAX_MINOR = 500_000; // K5,000
export const SUPPORT_PRESETS_MINOR = [1000, 2500, 5000, 10000];
export const ADULT_AGE = 18;

export function supportProblem(amountMinor: number) {
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) return "Enter an amount.";
  if (amountMinor < SUPPORT_MIN_MINOR) return "The smallest amount is 5.";
  if (amountMinor > SUPPORT_MAX_MINOR) return "The largest single amount is 5,000.";
  return null;
}

/** What the creator keeps of a gift before the provider's fee, and what GSN keeps. */
export function creatorShare(grossMinor: number, bp: number) {
  const gsn = feeMinor(grossMinor, bp);
  return { gsnMinor: gsn, creatorMinor: grossMinor - gsn };
}

/** The share as a whole percentage, for "you keep 90%". */
export const keepPercent = (bp: number) => Math.round((10000 - bp) / 100);

/** Sum the paid support per video (or per anything), for an earnings table. */
export function totalsBy<T extends { key: string; grossMinor: number; providerFeeMinor: number; commissionMinor: number; beneficiaryMinor: number }>(rows: T[]) {
  const out = new Map<string, { gifts: number; grossMinor: number; providerFeeMinor: number; commissionMinor: number; beneficiaryMinor: number }>();
  for (const r of rows) {
    const t = out.get(r.key) ?? { gifts: 0, grossMinor: 0, providerFeeMinor: 0, commissionMinor: 0, beneficiaryMinor: 0 };
    t.gifts++; t.grossMinor += r.grossMinor; t.providerFeeMinor += r.providerFeeMinor; t.commissionMinor += r.commissionMinor; t.beneficiaryMinor += r.beneficiaryMinor;
    out.set(r.key, t);
  }
  return out;
}

/* ------------------------------------------------------------------------------------------ pay-per-view */
export const PPV_MIN_MINOR = 200; // 2.00 in the club's currency
export const PPV_MAX_MINOR = 50_000; // 500.00

export function ppvPriceProblem(priceMinor: number | null) {
  if (priceMinor === null) return null; // free
  if (!Number.isInteger(priceMinor) || priceMinor < PPV_MIN_MINOR) return "The lowest price is 2.00.";
  if (priceMinor > PPV_MAX_MINOR) return "The highest price is 500.00.";
  return null;
}

/**
 * Who may play a pay-per-view video's file. Free videos follow the usual visibility rules only. A priced video plays
 * for the club that posted it, platform admins (to review reports), and anyone holding a paid purchase.
 */
export function canWatch(v: { priceMinor: number | null }, who: { ownsClub: boolean; admin: boolean; purchased: boolean; pass?: boolean }) {
  if (v.priceMinor === null) return true;
  return who.ownsClub || who.admin || who.purchased || !!who.pass;
}

/** Season pass lengths a club can choose. */
export const PASS_DAYS = [30, 90, 180, 365] as const;
export const PASS_MAX_MINOR = 200_000;
export function passProblem(priceMinor: number | null, days: number) {
  if (priceMinor === null) return null; // no pass on sale
  if (!(PASS_DAYS as readonly number[]).includes(days)) return "Choose how long the pass lasts.";
  if (!Number.isInteger(priceMinor) || priceMinor < PPV_MIN_MINOR) return "The lowest pass price is 2.00.";
  if (priceMinor > PASS_MAX_MINOR) return "The highest pass price is 2,000.00.";
  return null;
}
/** A renewal bought while a pass is still running starts when the current one ends, so no paid days are lost. */
export function passWindow(now: Date, days: number, currentEnd: Date | null) {
  const start = currentEnd && currentEnd > now ? currentEnd : now;
  return { start, end: new Date(start.getTime() + days * 864e5) };
}
export const passLabel = (days: number) => (days === 365 ? "1 year" : `${days} days`);
