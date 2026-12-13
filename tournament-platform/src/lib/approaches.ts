/** A club approaching a free agent. Pure rules, shared by the actions, the pages and the tests. */

export const APPROACH_KINDS = {
  trial: "Invite to a trial",
  contract: "Offer a contract",
  enquiry: "Start a conversation",
} as const;
export type ApproachKind = keyof typeof APPROACH_KINDS;

export const APPROACH_STATUS = {
  open: "Waiting for the player",
  accepted: "Accepted",
  declined: "Declined",
  withdrawn: "Withdrawn by the club",
  closed: "Closed: the player joined another club",
} as const;

export function approachProblem(a: { kind: string; message: string; wageMinor: number | null; wageGiven: boolean }) {
  if (!(a.kind in APPROACH_KINDS)) return "Choose what you are offering.";
  const m = a.message.trim();
  if (m.length < 20) return "Write at least a couple of sentences: who you are and what you are offering.";
  if (m.length > 1000) return "Keep your message under 1000 characters.";
  if (a.wageGiven && (a.wageMinor === null || a.wageMinor <= 0)) return "Enter the monthly wage as a number, for example 1500, or leave it empty.";
  if (a.kind !== "contract" && a.wageGiven) return "A wage goes with a contract offer only.";
  return null;
}

/** Who may do what with an approach in a given state. */
export const canAnswerApproach = (status: string) => status === "open";
export const canWithdrawApproach = (status: string) => status === "open";
