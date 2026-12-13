/** Brands (sponsor accounts) and sponsorship offers: pure rules, no database. Tested in tests/sponsor.test.ts. */
import { z } from "zod";

export const INDUSTRIES = ["Sportswear", "Drinks", "Food", "Telecoms", "Banking and finance", "Betting-free gaming", "Cars and transport", "Health", "Retail", "Media", "Energy", "Other"] as const;

export const PLACEMENTS = {
  shirt_front: "Shirt front",
  sleeve: "Sleeve",
  training_kit: "Training kit",
  stadium_board: "Ground boards",
  social_posts: "Social posts",
  video_ads: "In-video ads",
  appearance: "Appearances",
  ambassador: "Brand ambassador",
  naming_rights: "Naming rights",
  other: "Other",
} as const;
export type Placement = keyof typeof PLACEMENTS;
/** Placements a player (not a club) can offer. */
export const PLAYER_PLACEMENTS: Placement[] = ["social_posts", "video_ads", "appearance", "ambassador", "other"];
/** Placements a tournament or competition can offer: what the organiser controls, not the teams' shirts. */
export const EVENT_PLACEMENTS: Placement[] = ["naming_rights", "stadium_board", "social_posts", "video_ads", "other"];

/** Who an offer or package is for. A competition target is one edition (season) of the competition. */
export type TargetKind = "club" | "player" | "tournament" | "competition";
export const TARGET_KINDS: TargetKind[] = ["club", "player", "tournament", "competition"];
export const isEvent = (k: TargetKind) => k === "tournament" || k === "competition";
export const placementsFor = (k: TargetKind): Placement[] => k === "player" ? PLAYER_PLACEMENTS : isEvent(k) ? EVENT_PLACEMENTS : (Object.keys(PLACEMENTS) as Placement[]).filter((p) => p !== "naming_rights");

export const OFFER_STATUSES = ["sent", "accepted", "declined", "withdrawn", "completed", "cancelled"] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];
export type OfferSide = "brand" | "recipient";

/** Who started a deal: the brand (an offer) or the club or player (an application). */
export type OfferOrigin = "brand" | "recipient";

/**
 * Who may move an offer from one status to another. The first decision stands. While it is "sent", the side that
 * did not start it answers, and the side that started it may withdraw. Once accepted, both sides follow the same rules.
 */
const MOVES: Record<OfferStatus, Partial<Record<OfferStatus, ("starter" | "answerer" | OfferSide)[]>>> = {
  sent: { accepted: ["answerer"], declined: ["answerer"], withdrawn: ["starter"] },
  accepted: { completed: ["brand"], cancelled: ["brand", "recipient"] },
  declined: {}, withdrawn: {}, completed: {}, cancelled: {},
};

export function canMoveOffer(from: OfferStatus, to: OfferStatus, side: OfferSide, origin: OfferOrigin = "brand") {
  const who = MOVES[from]?.[to] ?? [];
  return who.includes(side) || who.includes(side === origin ? "starter" : "answerer");
}

export function nextOfferMoves(from: OfferStatus, side: OfferSide, origin: OfferOrigin = "brand"): OfferStatus[] {
  return (Object.keys(MOVES[from] ?? {}) as OfferStatus[]).filter((to) => canMoveOffer(from, to, side, origin));
}

/* ------------------------------------------------------------------ discovery: packages, interests, deliverables */

export const OBJECTIVES = {
  awareness: "Brand awareness", community: "Community and youth", sales: "Sales and sign-ups", content: "Content and social reach", hospitality: "Hospitality and events",
} as const;
export type Objective = keyof typeof OBJECTIVES;
export const PERIODS = { season: "per season", year: "per year", month: "per month", match: "per match", one_off: "one-off" } as const;
export type Period = keyof typeof PERIODS;
export const DELIVERABLE_STATUSES = ["due", "delivered", "confirmed"] as const;

const money = z.string().trim().regex(/^(\d+(\.\d{1,2})?)?$/, "Enter an amount as a number, for example 2500, or leave it empty.");
const placementList = z.array(z.enum(Object.keys(PLACEMENTS) as [Placement, ...Placement[]]));

export const packageSchema = z.object({
  title: z.string().trim().min(3, "Give the package a short name.").max(80),
  placements: placementList.min(1, "Choose at least one placement."),
  description: z.string().trim().min(20, "Say what a sponsor gets in a sentence or two.").max(1500),
  price: money,
  currency: z.string().trim().regex(/^[A-Z]{3}$/, "Choose a currency."),
  period: z.enum(Object.keys(PERIODS) as [Period, ...Period[]], { message: "Choose how often the price applies." }),
  slots: z.coerce.number().int("Use a whole number.").min(1, "At least one slot.").max(50, "50 slots at most."),
});

export const interestsSchema = z.object({
  budgetMin: money, budgetMax: money,
  budgetCurrency: z.string().trim().regex(/^([A-Z]{3})?$/, "Choose a currency."),
  targetCountries: z.string().trim().max(300),
  wantedPlacements: placementList,
  objectives: z.array(z.enum(Object.keys(OBJECTIVES) as [Objective, ...Objective[]])),
  openToApplications: z.boolean(),
}).refine((d) => !d.budgetMin || !d.budgetMax || Number(d.budgetMin) <= Number(d.budgetMax), { message: "The lowest budget must not be above the highest.", path: ["budgetMax"] })
  .refine((d) => (!d.budgetMin && !d.budgetMax) || Boolean(d.budgetCurrency), { message: "Choose the budget's currency.", path: ["budgetCurrency"] });

/** "Zambia, south africa ,ZM" → ["Zambia", "South Africa", "ZM"], without duplicates, at most 12. */
export function parseCountries(s: string) {
  const seen = new Set<string>();
  return s.split(",").map((c) => c.trim().replace(/\s+/g, " ")).filter(Boolean)
    .map((c) => c.length <= 3 ? c.toUpperCase() : c.replace(/\b\p{L}/gu, (l) => l.toUpperCase()))
    .filter((c) => !seen.has(c.toLowerCase()) && seen.add(c.toLowerCase())).slice(0, 12);
}

export const deliverableSchema = z.object({
  title: z.string().trim().min(3, "Say what must be delivered.").max(140),
  dueOn: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Choose a date, or leave it empty."),
});
export const proofSchema = z.object({
  proofUrl: z.string().trim().max(400).refine((v) => !v || /^https?:\/\/\S+\.\S+$/.test(v), "Enter a full link starting with https://, or leave it empty."),
  proofNote: z.string().trim().max(600),
}).refine((d) => d.proofUrl || d.proofNote, { message: "Add a link or a note that shows it was delivered.", path: ["proofNote"] });

/**
 * Why a brand might suit a club or player, in plain words. Each reason is a fact both sides can check.
 * Used for ordering and for showing the reasons; it never hides a brand.
 */
export function brandFit(b: { targetCountries: string[]; wantedPlacements: string[]; budgetMinMinor: number | null; budgetMaxMinor: number | null; budgetCurrency: string | null; country: string | null },
  me: { country: string | null; placements: string[]; prices: { minor: number; currency: string }[] }) {
  const reasons: string[] = [];
  const c = (me.country ?? "").toLowerCase();
  if (c && (b.targetCountries.some((t) => t.toLowerCase() === c) || (b.country ?? "").toLowerCase() === c)) reasons.push(`Looks for partners in ${me.country}`);
  const shared = b.wantedPlacements.filter((p) => me.placements.includes(p));
  if (shared.length) reasons.push(`Wants ${shared.map((p) => PLACEMENTS[p as Placement] ?? p).join(", ").toLowerCase()}, which you offer`);
  if (b.budgetCurrency && me.prices.some((p) => p.currency === b.budgetCurrency && (b.budgetMinMinor == null || p.minor >= b.budgetMinMinor) && (b.budgetMaxMinor == null || p.minor <= b.budgetMaxMinor)))
    reasons.push("One of your packages is inside their budget");
  return reasons;
}

/* ------------------------------------------------------------------ commission */

export const FEE_KINDS = { sponsorship: "Sponsorship", equipment: "Equipment and kit", services: "Services and accommodation", tickets: "Tickets", advertising: "Advertising", experiences: "Player experiences", media: "Fan support on videos and channels", bonuses: "Club bonuses to players" } as const;
export type FeeKind = keyof typeof FEE_KINDS;

/** The fee on an amount, rounded half up to a whole minor unit. Integers only: never floating-point money. */
export function feeMinor(amountMinor: number, basisPoints: number) {
  if (!Number.isInteger(amountMinor) || !Number.isInteger(basisPoints) || amountMinor < 0 || basisPoints < 0) throw new Error("fee inputs must be non-negative integers");
  return Math.floor((amountMinor * basisPoints + 5000) / 10000);
}
export const percentLabel = (bp: number) => `${(bp / 100).toFixed(bp % 100 ? (bp % 10 ? 2 : 1) : 0)}%`;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const brandSchema = z.object({
  name: z.string().trim().min(2, "Enter your brand's name.").max(80, "The name is too long."),
  industry: z.enum(INDUSTRIES, { message: "Choose your industry." }),
  contactEmail: z.string().trim().email("Enter an email address clubs and players can reach you at."),
  website: z.string().trim().max(200).refine((v) => !v || /^https?:\/\/[^\s]+\.[^\s]+$/.test(v), "Enter a full web address starting with https://, or leave it empty."),
  country: z.string().trim().max(60),
  about: z.string().trim().max(1000, "Keep the description under 1000 characters."),
});

export const offerSchema = z.object({
  title: z.string().trim().min(3, "Give the offer a short title.").max(100),
  placements: z.array(z.enum(Object.keys(PLACEMENTS) as [Placement, ...Placement[]])).min(1, "Choose at least one placement."),
  brief: z.string().trim().min(20, "Describe what you are asking for in at least a sentence or two.").max(4000),
  amount: z.string().trim().regex(/^\d+(\.\d{1,2})?$/, "Enter the amount as a number, for example 2500."),
  currency: z.string().trim().regex(/^[A-Z]{3}$/, "Choose a currency."),
  startsOn: z.string().regex(DATE, "Choose a start date."),
  endsOn: z.string().regex(DATE, "Choose an end date."),
}).refine((o) => o.endsOn >= o.startsOn, { message: "The offer must end on or after its start date.", path: ["endsOn"] })
  .refine((o) => Number(o.amount) > 0, { message: "The amount must be more than zero.", path: ["amount"] });

/** Players a brand may see and approach: adults whose profile and club are visible. Never under-18s. */
export function sponsorCanSeePlayer(p: { dateOfBirth: string; hidden: boolean; clubSuspended: boolean }, today = new Date()) {
  if (p.hidden || p.clubSuspended) return false;
  const d = new Date(p.dateOfBirth);
  const eighteenth = new Date(Date.UTC(d.getUTCFullYear() + 18, d.getUTCMonth(), d.getUTCDate()));
  return eighteenth <= today;
}

/** A player offer may only ask for placements a person can give (no shirt fronts or ground boards). */
export function placementsFit(placements: Placement[], target: TargetKind) {
  const ok = placementsFor(target);
  return placements.every((p) => ok.includes(p));
}

/** Why a set of placements does not fit a target, in the words the form shows. */
export const placementsProblem = (target: TargetKind) => target === "player"
  ? "A player cannot carry shirt, sleeve, training kit, ground board or naming placements. Choose what a person can do."
  : isEvent(target) ? "A tournament or competition sells naming rights, ground boards, social posts and in-video ads. Shirts and sleeves belong to the teams."
  : "Naming rights are sold by tournaments and competitions, not clubs.";

export const compact = (n: number) => n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K` : String(n);
