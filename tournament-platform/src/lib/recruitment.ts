/**
 * The rules of player recruitment, kept pure so they can be tested and used on both server and page.
 * An expression of interest is never a confirmed move: the ladder below is the only way a record can advance.
 */
export const OPP_KINDS = { vacancy: "Team vacancy", trial: "Open trial", academy: "Academy recruitment", talent_id: "Talent identification event", development: "Development programme" } as const;
export type OppKind = keyof typeof OPP_KINDS;
export const TEAM_KINDS = { club: "Club", academy: "Academy", community: "Community team", amateur: "Amateur team", university: "University team", independent: "Independent team" } as const;

export const STATUS_LABEL = {
  interest: "Interest expressed", submitted: "Application sent", viewed: "Seen by the team", shortlisted: "Shortlisted", trial_invited: "Trial invitation", trial_confirmed: "Trial confirmed",
  discussion: "Transfer or joining discussion", agreed: "Agreement reached", registered: "Registration completed", declined: "Declined by the player", rejected: "Not taken forward", withdrawn: "Withdrawn",
} as const;
export type AppStatus = keyof typeof STATUS_LABEL;
export const OPEN_STATUSES: AppStatus[] = ["interest", "submitted", "viewed", "shortlisted", "trial_invited", "trial_confirmed", "discussion", "agreed"];
export const isOpenStatus = (s: string) => (OPEN_STATUSES as string[]).includes(s);

/** What each side may do next from each status. The team moves a record forward; the player confirms, declines or withdraws. */
const TEAM_NEXT: Record<string, AppStatus[]> = {
  interest: ["viewed", "shortlisted", "trial_invited", "rejected"],
  submitted: ["viewed", "shortlisted", "trial_invited", "rejected"],
  viewed: ["shortlisted", "trial_invited", "rejected"],
  shortlisted: ["trial_invited", "discussion", "rejected"],
  trial_invited: ["rejected"],
  trial_confirmed: ["discussion", "rejected"],
  discussion: ["agreed", "rejected"],
  agreed: ["rejected"],
};
const PLAYER_NEXT: Record<string, AppStatus[]> = {
  interest: ["withdrawn"], submitted: ["withdrawn"], viewed: ["withdrawn"], shortlisted: ["withdrawn"],
  trial_invited: ["trial_confirmed", "declined", "withdrawn"],
  trial_confirmed: ["withdrawn"],
  discussion: ["declined", "withdrawn"],
  agreed: ["registered", "declined", "withdrawn"], // only the player completes registration: nobody can register them
};
export const nextFor = (side: "team" | "player", from: string): AppStatus[] => (side === "team" ? TEAM_NEXT : PLAYER_NEXT)[from] ?? [];
export const canMove = (side: "team" | "player", from: string, to: string) => (nextFor(side, from) as string[]).includes(to);

export type Eligibility = { ok: boolean; reasons: string[] };
export type OppForCheck = { status: string; ageMin: number | null; ageMax: number | null; gender: string; positions: string; deadline: string | null; eventDate?: string | null };
export type PlayerForCheck = { age: number; gender: string | null; position: string; altPositions: string | null };
/** Whether a player meets the stated requirements. A failed check is advice, shown to the player; the team decides in the end. */
export function eligibility(o: OppForCheck, p: PlayerForCheck, today = new Date()): Eligibility {
  const reasons: string[] = [];
  if (o.status !== "open") reasons.push("This opportunity is closed.");
  if (o.deadline && new Date(o.deadline + "T23:59:59") < today) reasons.push("The application deadline has passed.");
  if (o.ageMin != null && p.age < o.ageMin) reasons.push(`Players must be at least ${o.ageMin}.`);
  if (o.ageMax != null && p.age > o.ageMax) reasons.push(`Players must be ${o.ageMax} or under.`);
  if (o.gender !== "mixed" && p.gender && p.gender !== "other" && p.gender !== o.gender) reasons.push(o.gender === "women" ? "This is for women's football." : "This is for men's football.");
  const wanted = o.positions.split(",").map((x) => x.trim()).filter(Boolean);
  if (wanted.length) {
    const mine = [p.position, ...(p.altPositions ?? "").split(",")].map((x) => x.trim()).filter(Boolean);
    if (!wanted.some((w) => mine.includes(w))) reasons.push(`They are looking for: ${wanted.join(", ")}.`);
  }
  return { ok: reasons.length === 0, reasons };
}

/** Words that mean a payment is being asked for. Opportunities may never charge a player to be seen, tried out or signed. */
const PAYMENT = /\b(registration fee|trial fee|application fee|entry fee|pay (?:a |the )?(?:fee|deposit|us)|deposit|send money|mobile money|western union|moneygram|bank transfer|processing fee|pay to (?:play|trial|apply|join)|fee of|\$\s?\d|usd\s?\d|k\s?\d{2,}\s?(?:fee|to apply))\b/i;
export const paymentRequest = (text: string) => PAYMENT.test(text);
/** Promises GSN cannot keep and the ones scams use. */
const GUARANTEE = /\b(guaranteed? (?:contract|trial|transfer|signing|place|move)|100% (?:guarantee|sure)|sign(?:ed)? for sure|get(?:s)? you (?:a )?(?:contract|club abroad)|abroad contract|europe(?:an)? club guaranteed)\b/i;
export const guaranteeClaim = (text: string) => GUARANTEE.test(text);

export type OppInput = { kind: string; title: string; description: string; requirements: string; ageMin: number | null; ageMax: number | null; deadline: string | null; eventDate: string | null };
/** Why an opportunity cannot be published, or null. `verified` is whether GSN has checked the organiser. */
export function opportunityProblem(o: OppInput, org: { verified: boolean }, today = new Date()): string | null {
  const text = `${o.title} ${o.description} ${o.requirements}`;
  if (paymentRequest(text)) return "Opportunities cannot ask players to pay anything: no fees, deposits or payments to apply, trial or join. Remove the payment wording.";
  if (guaranteeClaim(text)) return "Do not promise a contract, trial or transfer. Describe the opportunity and what you look for instead.";
  if (o.ageMin != null && o.ageMax != null && o.ageMin > o.ageMax) return "The youngest age cannot be above the oldest age.";
  if (!org.verified && (o.ageMin == null || o.ageMin < 18)) return "Teams that GSN has not verified yet can only recruit players aged 18 and over. Set the youngest age to 18 or more, or ask GSN to verify your team.";
  const day = today.toISOString().slice(0, 10);
  if (o.deadline && o.deadline < day) return "The deadline is in the past.";
  if (o.eventDate && o.eventDate < day) return "The date is in the past.";
  if (o.deadline && o.eventDate && o.deadline > o.eventDate) return "The deadline should be on or before the event date.";
  return null;
}

/** Whether an application can be completed as a registration with this team. A player registered elsewhere needs the formal transfer, not this shortcut. */
export function registrationCheck(p: { clubId: string | null }, teamId: string): { ok: boolean; reason?: string } {
  if (p.clubId && p.clubId !== teamId) return { ok: false, reason: "You are registered with another club. A move between clubs goes through the transfer process, which needs your current club and your consent." };
  return { ok: true };
}

export type Visibility = "public" | "verified" | "private";
export type Viewer = { kind: "owner" | "verified_team" | "team" | "anonymous" };
/** Who may see a player's availability. A minor's is never public, and nothing is shown at all before the guardian has confirmed. */
export function mayViewAvailability(visibility: Visibility, viewer: Viewer, p: { minor: boolean; guardianConfirmed: boolean }): boolean {
  if (viewer.kind === "owner") return true;
  if (p.minor && !p.guardianConfirmed) return false;
  if (visibility === "private") return false;
  if (visibility === "public") return !p.minor;
  return viewer.kind === "verified_team";
}
