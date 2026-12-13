/**
 * Demand aggregation and industry pitches. Open club needs are totalled by kind and country, budgets per currency
 * (never summed across currencies). Club names are never shown on the public board. Pure rules only.
 */
import { feeMinor } from "./sponsor.ts";

type Need = { kind: string; country: string | null; currency: string; budgetMinor: number | null; neededBy: string | null; clubId: string };
export type DemandGroup = { kind: string; country: string; needs: number; clubs: number; budgets: Record<string, number>; earliest: string | null };

export const countryKey = (c: string | null) => (c ?? "").trim() || "Anywhere";

export function aggregate(needs: Need[]): DemandGroup[] {
  const m = new Map<string, DemandGroup & { clubSet: Set<string> }>();
  for (const n of needs) {
    const key = `${n.kind}|${countryKey(n.country).toLowerCase()}`;
    const g = m.get(key) ?? { kind: n.kind, country: countryKey(n.country), needs: 0, clubs: 0, budgets: {}, earliest: null, clubSet: new Set<string>() };
    g.needs++; g.clubSet.add(n.clubId);
    if (n.budgetMinor) g.budgets[n.currency] = (g.budgets[n.currency] ?? 0) + n.budgetMinor;
    if (n.neededBy && (!g.earliest || n.neededBy < g.earliest)) g.earliest = n.neededBy;
    m.set(key, g);
  }
  return [...m.values()].map(({ clubSet, ...g }) => ({ ...g, clubs: clubSet.size })).sort((a, b) => b.clubs - a.clubs || b.needs - a.needs || a.kind.localeCompare(b.kind));
}

/** A supplier offering one price to every matching club. Each club still accepts or not on its own. */
export function bulkOfferProblem(d: { priceMinor: number | null; validDays: number; note: string; matching: number }) {
  if (!d.priceMinor || d.priceMinor <= 0) return "Enter the price for each club.";
  if (!Number.isInteger(d.validDays) || d.validDays < 3 || d.validDays > 90) return "A price must stay valid for 3 to 90 days.";
  if (d.note.trim().length < 10) return "Say what the price includes (at least 10 characters).";
  if (d.matching === 0) return "No open needs in this currency are left to price. You may already have priced them all.";
  return null;
}

/** The pitch calculator: GSN's fee and what the other side receives, from the live fee rule only. */
export function feeBreakdown(amountMinor: number, bp: number | null) {
  const fee = bp == null ? 0 : feeMinor(amountMinor, bp);
  return { amount: amountMinor, fee, net: amountMinor - fee };
}

export const TRANSACTION_MODELS = {
  sponsorship: "Sponsorship (cash or in kind)", purchase: "Clubs buy from you", advertising: "Advertising through clubs", commission: "Referral commission",
} as const;
export type TransactionModel = keyof typeof TRANSACTION_MODELS;
