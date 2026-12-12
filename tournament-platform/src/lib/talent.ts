/**
 * Agents and scouts, transfers, marketplace and player growth: pure rules, no database. Tested in tests/talent.test.ts.
 * Money is always an integer in minor units; nothing here takes a payment.
 */
import { z } from "zod";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const text = (min: number, max: number, what: string) => z.string().trim().min(min, `Write ${what}.`).max(max, `Keep it under ${max} characters.`);

/* ------------------------------------------------------------------ agencies */

export const AGENCY_KINDS = { agent: "Player agents", scout: "Scouting", both: "Agents and scouts" } as const;
export type AgencyKind = keyof typeof AGENCY_KINDS;
export const canRepresent = (kind: string) => kind === "agent" || kind === "both";
export const canScout = (kind: string) => kind === "scout" || kind === "both";

export const agencySchema = z.object({
  name: z.string().trim().min(2, "Enter the agency's name.").max(80, "The name is too long."),
  kind: z.enum(["agent", "scout", "both"], { message: "Choose what the agency does." }),
  contactEmail: z.string().trim().email("Enter an email address clubs and players can reach you at."),
  licenceNumber: z.string().trim().max(60),
  licenceAuthority: z.string().trim().max(80),
  country: z.string().trim().max(60),
  about: z.string().trim().max(1000, "Keep the description under 1000 characters."),
}).refine((d) => d.kind === "scout" || (d.licenceNumber.length >= 3 && d.licenceAuthority.length >= 2), {
  message: "Player agents need a licence number and the body that issued it (for example FIFA or your national association).",
});

export const REP_STATUSES = ["requested", "active", "declined", "ended"] as const;
export type RepStatus = (typeof REP_STATUSES)[number];

/** A representation becomes active only with the player's consent and, for a minor, a recorded guardian consent. */
export function representationReady(r: { playerConsentAt: Date | null; guardianConsentAt: Date | null }, minor: boolean) {
  return Boolean(r.playerConsentAt) && (!minor || Boolean(r.guardianConsentAt));
}

/* ------------------------------------------------------------------ scouting */

export const AREAS = { technical: "Technical", tactical: "Tactical", physical: "Physical", mental: "Mental" } as const;
export type Area = keyof typeof AREAS;
export const POTENTIAL = { local: "Local level", national: "National level", continental: "Continental level", international: "International level" } as const;
export const RECOMMENDATION = { pass: "Pass", monitor: "Keep monitoring", trial: "Invite to trial", sign: "Sign" } as const;
export const STAGES = { watch: "Watching", scouted: "Scouted", contacted: "Contacted", trial: "On trial" } as const;

const score = z.coerce.number({ message: "Score each area from 1 to 10." }).int("Use whole numbers from 1 to 10.").min(1, "Scores run from 1 to 10.").max(10, "Scores run from 1 to 10.");

export const scoutReportSchema = z.object({
  watchedOn: z.string().regex(DATE, "Enter the date you watched the player."),
  context: text(3, 160, "where you watched them (match, opponent, competition)"),
  technical: score, tactical: score, physical: score, mental: score,
  potential: z.enum(["local", "national", "continental", "international"], { message: "Choose the level you think they can reach." }),
  recommendation: z.enum(["pass", "monitor", "trial", "sign"], { message: "Choose a recommendation." }),
  strengths: text(10, 1500, "the player's strengths"),
  weaknesses: text(10, 1500, "what the player needs to work on"),
  summary: text(20, 3000, "a summary of at least a couple of sentences"),
  sharedWithClub: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
});

export const assessmentSchema = z.object({
  assessedOn: z.string().regex(DATE, "Enter the date of the assessment."),
  technical: score, tactical: score, physical: score, mental: score,
  strengths: text(10, 1500, "what the player does well"),
  targets: text(10, 1500, "the targets for the next period"),
});

/* ------------------------------------------------------------------ physical tests */

/** Standard field tests. lower = a smaller value is better (times). Bounds reject typos, not athletes. */
export const PHYSICAL_TESTS = {
  sprint_10m: { label: "10 m sprint", unit: "s", lower: true, min: 1, max: 4, step: 0.01 },
  sprint_30m: { label: "30 m sprint", unit: "s", lower: true, min: 3, max: 8, step: 0.01 },
  agility_505: { label: "5-0-5 agility", unit: "s", lower: true, min: 1.5, max: 5, step: 0.01 },
  cmj: { label: "Countermovement jump", unit: "cm", lower: false, min: 10, max: 90, step: 0.5 },
  yoyo_ir1: { label: "Yo-Yo IR1 distance", unit: "m", lower: false, min: 40, max: 4000, step: 40 },
  height: { label: "Height", unit: "cm", lower: false, min: 100, max: 230, step: 0.5 },
  weight: { label: "Body mass", unit: "kg", lower: false, min: 25, max: 150, step: 0.1 },
} as const;
export type PhysicalTest = keyof typeof PHYSICAL_TESTS;

export function testProblem(test: string, value: number): string | null {
  const t = PHYSICAL_TESTS[test as PhysicalTest];
  if (!t) return "Choose a test.";
  if (!Number.isFinite(value)) return "Enter the result as a number.";
  if (value < t.min || value > t.max) return `${t.label} results are between ${t.min} and ${t.max} ${t.unit}. Check the number.`;
  return null;
}

/** Change from the first to the latest result, signed so that positive always means better. */
export function improvement(test: PhysicalTest, values: number[]) {
  if (values.length < 2) return null;
  const d = values[values.length - 1] - values[0];
  return PHYSICAL_TESTS[test].lower ? -d : d;
}

/* ------------------------------------------------------------------ match stats by season */

/** Football seasons here run on the calendar year unless a club's competitions say otherwise. */
export const seasonOf = (isoDate: string) => isoDate.slice(0, 4);

export type MatchLine = { playedOn: string; goals: number; assists: number; minutes: number | null; rating: number | null };
export function seasonTotals(lines: MatchLine[]) {
  const by = new Map<string, { season: string; apps: number; goals: number; assists: number; minutes: number; rated: number; ratingSum: number }>();
  for (const l of lines) {
    const s = seasonOf(l.playedOn);
    const r = by.get(s) ?? { season: s, apps: 0, goals: 0, assists: 0, minutes: 0, rated: 0, ratingSum: 0 };
    r.apps++; r.goals += l.goals; r.assists += l.assists; r.minutes += l.minutes ?? 0;
    if (l.rating != null) { r.rated++; r.ratingSum += l.rating; }
    by.set(s, r);
  }
  return [...by.values()].sort((a, b) => a.season.localeCompare(b.season)).map((r) => ({
    season: r.season, apps: r.apps, goals: r.goals, assists: r.assists, minutes: r.minutes,
    /** average rating, one decimal, or null when no match was rated */
    rating: r.rated ? Math.round(r.ratingSum / r.rated) / 10 : null,
    per90: r.minutes >= 90 ? Math.round(((r.goals + r.assists) / r.minutes) * 90 * 100) / 100 : null,
  }));
}

/** "7.5" → 75 (tenths), empty → null; null also for anything outside 1.0-10.0. */
export function parseRating(input: string): number | null | undefined {
  const s = input.trim();
  if (!s) return null;
  if (!/^\d{1,2}(\.\d)?$/.test(s)) return undefined;
  const v = Math.round(Number(s) * 10);
  return v >= 10 && v <= 100 ? v : undefined;
}

/* ------------------------------------------------------------------ audience growth */

/** Running totals per week from dated events, so a chart shows growth rather than spikes. */
export function weeklyCumulative(dates: Date[], weeks: number, now = new Date()) {
  const end = now.getTime(), week = 7 * 864e5, start = end - weeks * week;
  let total = dates.filter((d) => d.getTime() < start).length;
  const out: { label: string; value: number; title: string }[] = [];
  for (let i = 0; i < weeks; i++) {
    const a = start + i * week, b = a + week;
    total += dates.filter((d) => d.getTime() >= a && d.getTime() < b).length;
    const day = new Date(b - 864e5).toISOString().slice(5, 10);
    out.push({ label: day, value: total, title: `Week to ${day}` });
  }
  return out;
}

/** Weekly sums from per-day counts ("YYYY-MM-DD" → n). */
export function weeklySums(days: { day: string; n: number }[], weeks: number, now = new Date()) {
  const end = now.getTime(), week = 7 * 864e5, start = end - weeks * week;
  return Array.from({ length: weeks }, (_, i) => {
    const a = start + i * week, b = a + week;
    const value = days.filter((d) => { const t = Date.parse(`${d.day}T12:00:00Z`); return t >= a && t < b; }).reduce((s, d) => s + d.n, 0);
    const day = new Date(b - 864e5).toISOString().slice(5, 10);
    return { label: day, value, title: `Week to ${day}` };
  });
}

/* ------------------------------------------------------------------ transfers */

export const TRANSFER_KINDS = { permanent: "Permanent transfer", loan: "Loan", free: "Free transfer" } as const;
export type TransferKind = keyof typeof TRANSFER_KINDS;
export type TransferStatus = "negotiating" | "agreed" | "completed" | "declined" | "withdrawn" | "player_declined";
export type Side = "buyer" | "seller";
export const OFFER_DAYS = 14;

export const TRANSFER_STATUS: Record<TransferStatus, string> = {
  negotiating: "Negotiating", agreed: "Clubs agreed", completed: "Completed", declined: "Declined", withdrawn: "Withdrawn", player_declined: "Player said no",
};

export type OfferState = {
  status: TransferStatus; turn: Side; expiresAt: Date; playerConsentAt: Date | null; guardianConsentAt: Date | null;
};
export type TransferAction = "accept" | "counter" | "decline" | "withdraw" | "consent" | "refuse" | "guardian" | "complete";

/**
 * Who may do what, and when. Clubs alternate while negotiating: only the club whose turn it is accepts, counters or
 * declines; the buyer can withdraw until completion. The player (or the selling club recording their signed consent
 * when the profile is not claimed) consents once the clubs agree; a minor also needs the guardian's consent, recorded
 * by the selling club. Only the buyer completes, and only when every consent is in. Expired offers cannot move.
 */
export function transferProblem(o: OfferState, action: TransferAction, actor: Side | "player", minor: boolean, now = new Date()): string | null {
  const open = o.status === "negotiating" || o.status === "agreed";
  if (!open) return "This offer is closed.";
  if (o.status === "negotiating" && o.expiresAt.getTime() < now.getTime() && action !== "withdraw") return "This offer expired. The buying club can send a new one.";
  switch (action) {
    case "accept": case "counter": case "decline":
      if (o.status !== "negotiating") return "The clubs have already agreed terms.";
      if (actor !== o.turn) return actor === "player" ? "Only the clubs negotiate the fee." : "It is the other club's turn to reply.";
      return null;
    case "withdraw":
      return actor === "buyer" ? null : "Only the buying club can withdraw its offer.";
    case "consent": case "refuse":
      if (o.status !== "agreed") return "The player is asked once the clubs have agreed terms.";
      if (o.playerConsentAt) return "The player has already agreed.";
      return actor === "player" || actor === "seller" ? null : "Only the player, or their club recording the player's signed consent, can answer.";
    case "guardian":
      if (!minor) return "Guardian consent is only needed for players under 18.";
      if (o.status !== "agreed") return "Guardian consent is recorded once the clubs have agreed terms.";
      if (o.guardianConsentAt) return "Guardian consent is already recorded.";
      return actor === "seller" ? null : "The player's club records the guardian's consent.";
    case "complete":
      if (actor !== "buyer") return "The buying club completes the transfer.";
      if (o.status !== "agreed") return "The clubs have not agreed terms yet.";
      if (!o.playerConsentAt) return "The player has not agreed yet.";
      if (minor && !o.guardianConsentAt) return "A player under 18 needs a guardian's consent before the transfer completes.";
      return null;
  }
}

export const transferTermsSchema = z.object({
  kind: z.enum(["permanent", "loan", "free"], { message: "Choose the type of transfer." }),
  fee: z.string().trim().max(14),
  loanEndsOn: z.string().trim().refine((v) => !v || DATE.test(v), "Enter the loan end date."),
  sellOnPercent: z.coerce.number().int("Use a whole percentage.").min(0, "Sell-on is 0 to 50%.").max(50, "Sell-on is 0 to 50%."),
  terms: z.string().trim().max(1500, "Keep the terms under 1500 characters."),
}).refine((d) => d.kind !== "loan" || Boolean(d.loanEndsOn), { message: "A loan needs an end date." });

/* ------------------------------------------------------------------ marketplace */

export const SERVICE_CATEGORIES = {
  coaching: "Coaching", goalkeeping: "Goalkeeper coaching", fitness: "Fitness and conditioning", physio: "Physio and recovery",
  analysis: "Video and match analysis", video: "Filming and photography", printing: "Kit printing", refereeing: "Refereeing", travel: "Team travel and transport",
  accommodation: "Accommodation", catering: "Catering", medical: "Medical cover", facilities: "Pitches and facilities", other: "Other",
} as const;
export const GEAR_CATEGORIES = { boots: "Boots", shirts: "Shirts and kits", training: "Training wear", goalkeeper: "Goalkeeper gear", balls: "Balls", equipment: "Training equipment", other: "Other" } as const;
export const CONDITIONS = { new: "New with tags", like_new: "Like new", good: "Good", fair: "Fair" } as const;
export const PRICE_UNITS = { fixed: "", hour: "per hour", session: "per session", day: "per day", month: "per month", ask: "Price on request" } as const;

export const listingSchema = z.object({
  kind: z.enum(["service", "gear"], { message: "Choose a service or gear." }),
  title: text(4, 90, "a short title"),
  description: text(20, 3000, "a description of at least a couple of sentences"),
  category: z.string().trim().min(1, "Choose a category."),
  price: z.string().trim().max(14),
  currency: z.string().trim().regex(/^[A-Z]{3}$/, "Choose a currency."),
  priceUnit: z.enum(["fixed", "hour", "session", "day", "month", "ask"], { message: "Choose how the price works." }),
  condition: z.string().trim(),
  size: z.string().trim().max(20),
  city: z.string().trim().max(60),
  country: z.string().trim().max(60),
  contactEmail: z.string().trim().email("Enter an email address buyers can reach you at."),
  clubDiscount: z.string().trim().max(3).optional().default(""),
  adult: z.literal("on", { message: "Confirm you are 18 or over. Under-18s cannot sell on the marketplace." }),
}).superRefine((d, ctx) => {
  const cats = d.kind === "service" ? SERVICE_CATEGORIES : GEAR_CATEGORIES;
  if (!(d.category in cats)) ctx.addIssue({ code: "custom", message: "Choose a category." });
  if (d.kind === "gear" && !(d.condition in CONDITIONS)) ctx.addIssue({ code: "custom", message: "Choose the condition." });
  if (d.kind === "gear" && !["fixed", "ask"].includes(d.priceUnit)) ctx.addIssue({ code: "custom", message: "Gear is sold at a fixed price or price on request." });
  if (d.priceUnit !== "ask" && !d.price) ctx.addIssue({ code: "custom", message: "Enter a price, or choose price on request." });
  if (d.clubDiscount && !/^([1-9]|[1-4]\d|50)$/.test(d.clubDiscount)) ctx.addIssue({ code: "custom", message: "A club discount is a whole number from 1 to 50, or leave it empty." });
});
