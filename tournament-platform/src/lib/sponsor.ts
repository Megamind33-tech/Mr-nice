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
  other: "Other",
} as const;
export type Placement = keyof typeof PLACEMENTS;
/** Placements a player (not a club) can offer. */
export const PLAYER_PLACEMENTS: Placement[] = ["social_posts", "video_ads", "appearance", "ambassador", "other"];

export const OFFER_STATUSES = ["sent", "accepted", "declined", "withdrawn", "completed", "cancelled"] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];
export type OfferSide = "brand" | "recipient";

/** Who may move an offer from one status to another. The first decision stands. */
const MOVES: Record<OfferStatus, Partial<Record<OfferStatus, OfferSide[]>>> = {
  sent: { accepted: ["recipient"], declined: ["recipient"], withdrawn: ["brand"] },
  accepted: { completed: ["brand"], cancelled: ["brand", "recipient"] },
  declined: {}, withdrawn: {}, completed: {}, cancelled: {},
};

export function canMoveOffer(from: OfferStatus, to: OfferStatus, side: OfferSide) {
  return MOVES[from]?.[to]?.includes(side) ?? false;
}

export function nextOfferMoves(from: OfferStatus, side: OfferSide): OfferStatus[] {
  return (Object.keys(MOVES[from] ?? {}) as OfferStatus[]).filter((to) => canMoveOffer(from, to, side));
}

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
export function placementsFit(placements: Placement[], target: "club" | "player") {
  return target === "club" || placements.every((p) => PLAYER_PLACEMENTS.includes(p));
}

export const compact = (n: number) => n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K` : String(n);
