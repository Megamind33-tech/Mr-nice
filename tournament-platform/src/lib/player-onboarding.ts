import { z } from "zod";
import { randomInt } from "node:crypto";

import { POSITIONS, FEET, GENDERS, STATUSES, LEVELS, AVAILABILITY, VISIBILITY } from "./player-onboarding-options.ts";
export { POSITIONS, FEET, GENDERS, STATUSES, LEVELS, AVAILABILITY, VISIBILITY };
export type { Availability, Visibility } from "./player-onboarding-options.ts";

const text = (max: number) => z.string().trim().max(max);
export const previousTeam = z.object({ name: text(80).min(1), from: z.coerce.number().int().min(1950).max(2100).optional().or(z.literal("").transform(() => undefined)), to: z.coerce.number().int().min(1950).max(2100).optional().or(z.literal("").transform(() => undefined)) });

/** Everything the onboarding form sends. Photo comes separately as an uploaded image key. */
export const onboardingSchema = z.object({
  name: text(80).min(2, "Enter your full name."),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter your date of birth.").refine((d) => { const t = Date.parse(d); const y = new Date().getFullYear() - new Date(d).getFullYear(); return Number.isFinite(t) && t < Date.now() && y >= 5 && y <= 60; }, "Check your date of birth."),
  gender: z.enum(["men", "women", "other"]).optional().or(z.literal("").transform(() => undefined)),
  nationality: text(60).optional(),
  locationCity: text(80).min(1, "Enter your town or city."),
  locationCountry: text(60).min(1, "Enter your country."),
  position: z.enum(POSITIONS, { message: "Choose your main position." }),
  altPositions: z.array(z.enum(POSITIONS)).max(3).default([]),
  preferredFoot: z.enum(["left", "right", "both"], { message: "Choose your preferred foot." }),
  heightCm: z.coerce.number().int().min(100).max(230).optional().or(z.literal("").transform(() => undefined)),
  playingStatus: z.enum(["unattached", "community", "academy", "amateur", "semi_pro", "professional"], { message: "Choose what best describes you today." }),
  playingLevel: z.enum(["community", "amateur", "academy", "semi_pro", "professional"], { message: "Choose your playing level." }),
  currentTeamName: text(80).optional(),
  previousTeams: z.array(previousTeam).max(8).default([]),
  experienceYears: z.coerce.number().int().min(0).max(50).optional().or(z.literal("").transform(() => undefined)),
  achievements: text(600).optional(),
  aspirations: text(400).optional(),
  contactInApp: z.boolean().default(true),
  contactEmail: z.boolean().default(false),
  guardianName: text(80).optional(),
  guardianEmail: z.string().trim().toLowerCase().email().optional().or(z.literal("").transform(() => undefined)),
}).superRefine((v, ctx) => {
  if (v.playingStatus === "unattached" && v.currentTeamName) ctx.addIssue({ code: "custom", path: ["currentTeamName"], message: "Leave the team name empty if you have no team right now." });
});
export type Onboarding = z.infer<typeof onboardingSchema>;

export { ageFrom } from "./player-onboarding-options.ts";
import { ageFrom } from "./player-onboarding-options.ts";
/** Under 18 without a guardian's confirmation: nothing about them is public and no unknown adult may contact them. */
export const needsGuardian = (dob: string, today = new Date()) => ageFrom(dob, today) < 18;

/** A short code players can read out loud: no 0, O, 1, I or L. */
export function newPublicCode(): string {
  const chars = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  return "GSN-" + Array.from({ length: 6 }, () => chars[randomInt(chars.length)]).join("");
}

export type CompletionInput = {
  name: string; photoKey: string | null; position: string; dateOfBirth: string; gender: string | null; nationality: string | null; locationCity: string | null; heightCm: number | null;
  preferredFoot: string | null; playingLevel: string | null; playingStatus: string | null; previousTeams: unknown; achievements: string | null; aspirations: string | null; bio: string | null;
  availabilityShown: boolean; hasVideo: boolean;
};
/** What is still missing on a profile, with the weight each part carries. The percent is the weight that is filled in. */
export function profileCompletion(p: CompletionInput): { percent: number; missing: { key: string; label: string; href: string }[] } {
  const prev = Array.isArray(p.previousTeams) ? p.previousTeams.length : 0;
  const parts: [string, string, number, boolean, string][] = [
    ["identity", "Name and date of birth", 10, !!p.name && !!p.dateOfBirth, "/player/profile"],
    ["photo", "A profile photo", 15, !!p.photoKey, "/player/profile"],
    ["position", "Position and preferred foot", 10, !!p.position && !!p.preferredFoot, "/player/profile"],
    ["body", "Height", 5, !!p.heightCm, "/player/profile"],
    ["where", "Where you are based and your nationality", 10, !!p.locationCity && !!p.nationality, "/player/profile"],
    ["level", "Playing level and status", 10, !!p.playingLevel && !!p.playingStatus, "/player/profile"],
    ["history", "Previous teams", 10, prev > 0, "/player/profile"],
    ["story", "Achievements or aspirations", 10, !!(p.achievements || p.aspirations), "/player/profile"],
    ["bio", "A line about you", 5, !!p.bio, "/player/channel"],
    ["availability", "Say whether you are available", 10, p.availabilityShown, "/player/movement"],
    ["video", "Video of you playing", 5, p.hasVideo, "/player/clips"],
  ];
  const total = parts.reduce((s, x) => s + x[2], 0), done = parts.filter((x) => x[3]).reduce((s, x) => s + x[2], 0);
  return { percent: Math.round((done / total) * 100), missing: parts.filter((x) => !x[3]).map((x) => ({ key: x[0], label: x[1], href: x[4] })) };
}
