/**
 * A player's own team: the people who work for the player, not for a club. Relatives or hired professionals.
 * Pure rules shared by the actions, the pages and the tests.
 */

export const TEAM_ROLES = {
  social_media: "Social media manager",
  finance: "Finance manager",
  nutritionist: "Nutritionist",
  fitness: "Fitness coach",
  physio: "Physiotherapist",
  psychologist: "Sports psychologist",
  lawyer: "Lawyer",
  assistant: "Personal assistant",
  driver: "Driver",
  security: "Security",
  other: "Other",
} as const;
export type TeamRole = keyof typeof TEAM_ROLES;

export const RELATIONS = { relative: "Family or friend", hired: "Hired professional" } as const;
export type Relation = keyof typeof RELATIONS;

export const RATE_UNITS = { month: "a month", session: "a session", hour: "an hour", ask: "ask" } as const;

/** What each role can do by default. The player can change it; money and channel access are never given silently. */
export function defaultAccess(role: string) {
  return { canChannel: role === "social_media", canMoney: role === "finance" };
}

export function memberProblem(m: { name: string; email: string; role: string; relation: string; note: string }) {
  if (m.name.trim().length < 2) return "Enter their name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email.trim())) return "Enter their email. Only they can accept the invite.";
  if (!(m.role in TEAM_ROLES)) return "Choose what they do for you.";
  if (!(m.relation in RELATIONS)) return "Say whether they are family or a hired professional.";
  if (m.note.length > 300) return "Keep the note under 300 characters.";
  return null;
}

export function professionalProblem(p: { name: string; role: string; headline: string; about: string; qualifications: string; rateUnit: string; rateMinor: number | null; currency: string }) {
  if (p.name.trim().length < 2) return "Enter your name as clients know you.";
  if (!(p.role in TEAM_ROLES) || p.role === "other") return "Choose what you offer.";
  if (p.headline.trim().length < 10 || p.headline.length > 120) return "Write one line about what you do, 10 to 120 characters.";
  if (p.about.length > 2000) return "Keep the description under 2000 characters.";
  if (p.qualifications.length > 500) return "Keep qualifications under 500 characters.";
  if (!(p.rateUnit in RATE_UNITS)) return "Choose how you charge.";
  if (p.rateUnit !== "ask" && (p.rateMinor === null || p.rateMinor <= 0)) return "Enter your rate, or choose \"ask\".";
  if (p.rateUnit !== "ask" && !/^[A-Z]{3}$/.test(p.currency)) return "Enter the currency code, for example ZMW.";
  return null;
}

/** The status a member's row moves through. Only the invited person answers; either side can end it. */
export function canAnswer(status: string) { return status === "invited"; }
export function canEnd(status: string) { return status === "invited" || status === "active"; }
