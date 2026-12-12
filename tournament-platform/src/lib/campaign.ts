/** Campaign rules with no database access: tested in tests/campaign.test.ts. Money is integer cents throughout. */

export const CAMPAIGN_CATEGORIES = {
  general: "General support", infrastructure: "Pitch, buildings and facilities", equipment: "Kit and equipment",
  travel: "Travel to matches", development: "Youth and player development", medical: "Medical and welfare",
} as const;
export type CampaignCategory = keyof typeof CAMPAIGN_CATEGORIES;
export const isCategory = (c: string): c is CampaignCategory => c in CAMPAIGN_CATEGORIES;

type Milestone = { id: string; title: string; targetCents: number; deliveredAt: Date | null };
export type MilestoneState = "delivered" | "funded" | "next" | "later";

/** Milestones in target order, each marked delivered, funded (money is there), next (the one being raised for) or later. */
export function milestoneStates<M extends Milestone>(ms: M[], raisedCents: number): (M & { state: MilestoneState; pct: number })[] {
  let nextGiven = false;
  return [...ms].sort((a, b) => a.targetCents - b.targetCents).map((m) => {
    const funded = raisedCents >= m.targetCents;
    const state: MilestoneState = m.deliveredAt ? "delivered" : funded ? "funded" : nextGiven ? "later" : "next";
    if (state === "next") nextGiven = true;
    return { ...m, state, pct: Math.min(100, Math.round((raisedCents / m.targetCents) * 100)) };
  });
}

/** Why a spend entry cannot be recorded, or null. Spending never runs ahead of the money actually received. */
export function spendProblem(raisedCents: number, spentCents: number, amountCents: number): string | null {
  if (!Number.isInteger(amountCents) || amountCents <= 0) return "Enter how much was spent.";
  if (spentCents + amountCents > raisedCents) return "That is more than the donations received so far. Record only money from this campaign.";
  return null;
}

/** Why a milestone cannot be added, or null. Targets are steps toward the goal, so none may pass it. */
export function milestoneProblem(goalCents: number | null, targetCents: number, existing: number[]): string | null {
  if (!Number.isInteger(targetCents) || targetCents <= 0) return "Enter the amount needed for this step.";
  if (goalCents && targetCents > goalCents) return "A step cannot need more than the campaign's goal.";
  if (existing.includes(targetCents)) return "Another step already has that amount.";
  if (existing.length >= 10) return "A campaign can have up to 10 steps.";
  return null;
}

/* --------------------------------------------------------------------------- association verification */
export const VERIFY_STATUS = { requested: "Waiting for the association", verified: "Verified", declined: "Not verified", revoked: "Verification withdrawn" } as const;
export type VerifyStatus = keyof typeof VERIFY_STATUS;
const VERIFY_MOVES: Record<VerifyStatus, readonly VerifyStatus[]> = { requested: ["verified", "declined"], verified: ["revoked"], declined: [], revoked: [] };
/** Moves an association may make. A club may ask again after a decline or revocation (back to requested). */
export const canVerify = (from: VerifyStatus, to: VerifyStatus) => VERIFY_MOVES[from].includes(to);
export const canAskAgain = (from: VerifyStatus | null) => from === null || from === "declined" || from === "revoked";
