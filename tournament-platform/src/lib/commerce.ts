/**
 * Commercial Exchange, phase 1: business categories, verification, partnership tiers and agreements.
 * Pure rules only (no database). Tested in tests/commerce.test.ts. Money is integer minor units.
 */
import { createHash } from "node:crypto";

/** The 15 business categories of the Commercial Exchange. */
export const BUSINESS_CATEGORIES = {
  sportswear: "Sportswear manufacturers and retailers", equipment: "Football and sporting equipment", accommodation: "Hotels, lodges and accommodation",
  transport: "Transport and logistics", food: "Food, restaurants and catering", medical: "Medical, physio and rehabilitation", fitness: "Gyms and fitness centres",
  construction: "Construction and infrastructure", media: "Media, broadcasting and production", technology: "Technology and telecoms",
  finance: "Financial services and payments", insurance: "Insurance", education: "Education and training", merchandise: "Sporting merchandise", other: "Other sports and entertainment business",
} as const;
export type BusinessCategory = keyof typeof BUSINESS_CATEGORIES;
export const isBusinessCategory = (c: string): c is BusinessCategory => c in BUSINESS_CATEGORIES;

/** Best match from the older brand industry list, used to fill the category for existing brands. */
export const INDUSTRY_TO_CATEGORY: Record<string, BusinessCategory> = {
  Sportswear: "sportswear", Drinks: "food", Food: "food", Telecoms: "technology", "Banking and finance": "finance", "Betting-free gaming": "other",
  "Cars and transport": "transport", Health: "medical", Retail: "merchandise", Media: "media", Energy: "other", Other: "other",
};

/** Categories whose businesses must give a licence or registration number to be verified. */
export const LICENSED: readonly BusinessCategory[] = ["medical", "finance", "insurance"];

export const VERIFY = { unverified: "Not verified", pending: "Waiting for GSN", verified: "Verified by GSN", rejected: "Not verified: see note" } as const;
export type VerifyStatus = keyof typeof VERIFY;

/** What a business must supply before it can ask GSN to verify it. */
export function verificationProblem(b: { category: string | null; registrationNo: string | null; status: VerifyStatus }) {
  if (b.status === "pending") return "Your request is already with GSN.";
  if (b.status === "verified") return "Your business is already verified.";
  if (!b.category || !isBusinessCategory(b.category)) return "Choose your business category first.";
  const reg = (b.registrationNo ?? "").trim();
  if (reg.length < 3) return LICENSED.includes(b.category) ? "Enter your licence or registration number." : "Enter your company registration number.";
  return null;
}

/**
 * A partnership tier: what a business contributes to reach a GSN partner status in its category.
 * Each part is optional. "any": meeting one listed part is enough. "all": every listed part must be met.
 * Nothing here is a universal charge: tiers exist only where an admin creates them.
 */
export type Tier = { minCashMinor: number | null; minProductMinor: number | null; minDiscountPct: number | null; rule: "any" | "all" };
export type Contribution = { cashMinor: number; productMinor: number; discountPct: number };

export function tierParts(t: Tier) {
  return [
    t.minCashMinor !== null && { key: "cash" as const, need: t.minCashMinor },
    t.minProductMinor !== null && { key: "product" as const, need: t.minProductMinor },
    t.minDiscountPct !== null && { key: "discount" as const, need: t.minDiscountPct },
  ].filter((x) => x !== false);
}
export function tierMet(t: Tier, c: Contribution) {
  const parts = tierParts(t);
  if (!parts.length) return true; // a status with no contribution, e.g. "Verified supplier"
  const met = parts.map((p) => (p.key === "cash" ? c.cashMinor : p.key === "product" ? c.productMinor : c.discountPct) >= p.need);
  return t.rule === "all" ? met.every(Boolean) : met.some(Boolean);
}
export function tierProblem(t: { name: string; category: string; minCashMinor: number | null; minProductMinor: number | null; minDiscountPct: number | null }) {
  if (t.name.trim().length < 3) return "Give the tier a name.";
  if (!isBusinessCategory(t.category)) return "Choose a business category.";
  for (const v of [t.minCashMinor, t.minProductMinor]) if (v !== null && (!Number.isInteger(v) || v < 0)) return "Amounts must be zero or more.";
  if (t.minDiscountPct !== null && (!Number.isInteger(t.minDiscountPct) || t.minDiscountPct < 1 || t.minDiscountPct > 90)) return "The discount must be between 1% and 90%.";
  return null;
}

/** Agreement kinds from section 15 of the prompt. */
export const AGREEMENT_KINDS = {
  partner: "GSN partnership", supplier: "Official supplier", club_sponsorship: "Club sponsorship", player_endorsement: "Player endorsement",
  academy_sponsorship: "Academy sponsorship", advertising: "Advertising", procurement: "Procurement", accommodation: "Accommodation partnership",
  transport: "Transport", tournament: "Tournament partnership", infrastructure: "Infrastructure partnership",
} as const;
export type AgreementKind = keyof typeof AGREEMENT_KINDS;

/** Fills {{placeholders}} in a template. Unknown placeholders stay visible so nothing is silently dropped. */
export function renderTerms(body: string, vars: Record<string, string>) {
  return body.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (m, k: string) => (k in vars ? vars[k] : m));
}
export const unfilled = (text: string) => [...new Set([...text.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)].map((m) => m[1]))];

/** SHA-256 of the exact terms shown; stored with each acceptance so the accepted text can be proven later. */
export const termsHash = (text: string) => createHash("sha256").update(text.replace(/\r\n/g, "\n"), "utf8").digest("hex");
