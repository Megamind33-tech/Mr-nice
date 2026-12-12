/** Player experience rules with no database access: tested in tests/experiences.test.ts. Money is integer minor units. */
import { z } from "zod";
import { feeMinor } from "./sponsor.ts";

export const EXPERIENCE_KINDS = {
  meet_greet: { label: "Meet-and-greet", hint: "Meet fans for photos and a chat, at your club's ground or another public place.", timed: true },
  coaching: { label: "Coaching session", hint: "Coach a fan or a small group: skills, positions, fitness.", timed: true },
  signed_item: { label: "Signed item", hint: "A shirt, ball or photo you sign and send or hand over.", timed: false },
} as const;
export type ExperienceKind = keyof typeof EXPERIENCE_KINDS;

export const BOOKING_STATUS = {
  requested: "Waiting for the player", accepted: "Accepted: waiting for payment", declined: "Declined", cancelled: "Cancelled",
  paid: "Paid: booked", completed: "Done",
} as const;
export type BookingStatus = keyof typeof BOOKING_STATUS;
type Who = "player" | "fan" | "payment";

/** Who may move a booking where. Payment moves are made only by the payment service after a provider confirms. */
export function moveBooking(from: BookingStatus, to: BookingStatus, who: Who): string | null {
  const ok: Record<Who, [BookingStatus, BookingStatus][]> = {
    player: [["requested", "accepted"], ["requested", "declined"], ["accepted", "declined"], ["paid", "completed"]],
    fan: [["requested", "cancelled"], ["accepted", "cancelled"]],
    payment: [["accepted", "paid"]],
  };
  if (ok[who].some(([a, b]) => a === from && b === to)) return null;
  if (from === "paid" && to === "cancelled") return "This booking is paid. Ask for a refund from Plans and billing instead.";
  return "That change is not possible for this booking.";
}

/** Players under 18 cannot offer experiences, and fans must be adults to book one. */
export const ADULT_AGE = 18;

/** What the player and GSN get from a price before the provider's fee, for showing the split up front. */
export function splitPreview(priceMinor: number, commissionBp: number) {
  const gsn = feeMinor(priceMinor, commissionBp);
  return { playerMinor: priceMinor - gsn, gsnMinor: gsn };
}

const money = z.string().trim().regex(/^\d{1,6}(\.\d{1,2})?$/, "Enter a price, for example 150.");
export const offerSchema = z.object({
  kind: z.enum(["meet_greet", "coaching", "signed_item"]),
  title: z.string().trim().min(4, "Give it a short title.").max(80),
  description: z.string().trim().min(20, "Describe what fans get, in a sentence or two.").max(1000),
  price: money,
  duration: z.string().trim().regex(/^(\d{1,3})?$/, "Minutes, as a number.").default(""),
  place: z.string().trim().max(120).default(""),
}).superRefine((d, ctx) => {
  if (EXPERIENCE_KINDS[d.kind].timed) {
    const m = Number(d.duration);
    if (!d.duration || m < 15 || m > 240) ctx.addIssue({ code: "custom", path: ["duration"], message: "Say how long it lasts: 15 to 240 minutes." });
    if (d.place.length < 3) ctx.addIssue({ code: "custom", path: ["place"], message: "Say where it happens: your club's ground or another public place." });
  }
});

export const bookingSchema = z.object({
  preferred: z.string().trim().default(""),
  message: z.string().trim().max(500).default(""),
  delivery: z.string().trim().max(300).default(""),
  adult: z.literal("on", { message: "Confirm you are 18 or over." }),
});

/** Earliest date and time a booking can be for (tomorrow), in the form a datetime-local input takes. */
export const earliestSlot = (now = new Date()) => new Date(now.getTime() + 864e5).toISOString().slice(0, 16);
