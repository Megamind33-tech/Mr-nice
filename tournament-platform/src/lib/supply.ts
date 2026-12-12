/**
 * Club needs, quote requests and supplier club discounts: pure rules, no database. Tested in tests/supply.test.ts.
 * Money is an integer in minor units. GSN takes no payment for a quote: price and payment are agreed with the supplier.
 */
import { z } from "zod";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** What a club can ask suppliers for, and the marketplace categories that can answer it. */
export const NEED_KINDS = {
  kit: { label: "Kit and printing", service: ["printing"], gear: ["shirts"] },
  equipment: { label: "Training equipment", service: [], gear: ["balls", "equipment", "goalkeeper", "training", "boots"] },
  coaching: { label: "Coaching and analysis", service: ["coaching", "goalkeeping", "fitness", "analysis"], gear: [] },
  medical: { label: "Medical and physio", service: ["physio", "medical"], gear: [] },
  transport: { label: "Team transport", service: ["travel"], gear: [] },
  accommodation: { label: "Accommodation", service: ["accommodation"], gear: [] },
  catering: { label: "Catering", service: ["catering"], gear: [] },
  facilities: { label: "Pitches and facilities", service: ["facilities"], gear: [] },
  media: { label: "Filming and photography", service: ["video"], gear: [] },
  officials: { label: "Referees", service: ["refereeing"], gear: [] },
  other: { label: "Something else", service: ["other"], gear: ["other"] },
} as const satisfies Record<string, { label: string; service: readonly string[]; gear: readonly string[] }>;
export type NeedKind = keyof typeof NEED_KINDS;
export const needLabel = (k: string) => (NEED_KINDS as Record<string, { label: string }>)[k]?.label ?? k;

export const NEED_STATUS = { open: "Open", filled: "Filled", closed: "Closed" } as const;
export type NeedStatus = keyof typeof NEED_STATUS;

export const needSchema = z.object({
  kind: z.string().refine((k) => k in NEED_KINDS, "Choose what you need."),
  title: z.string().trim().min(4, "Write a short title.").max(90, "Keep the title under 90 characters."),
  detail: z.string().trim().min(20, "Describe what you need in a couple of sentences: quantity, sizes, dates or place.").max(2000, "Keep it under 2000 characters."),
  budget: z.string().trim().max(14),
  currency: z.string().trim().regex(/^[A-Z]{3}$/, "Choose a currency."),
  neededBy: z.string().trim().refine((d) => d === "" || DATE.test(d), "Enter a date, or leave it empty."),
  city: z.string().trim().max(60),
  country: z.string().trim().max(60),
});

/** Quote states. The supplier answers a request; the club accepts or rejects a price, or withdraws its request. */
export const QUOTE_STATUS = {
  sent: "Waiting for the supplier", quoted: "Price received", declined: "Supplier declined",
  accepted: "Accepted", rejected: "Not taken", withdrawn: "Withdrawn",
} as const;
export type QuoteStatus = keyof typeof QUOTE_STATUS;
export type QuoteAction = "quote" | "decline" | "accept" | "reject" | "withdraw";

const MOVES: Record<QuoteAction, { from: QuoteStatus[]; to: QuoteStatus; by: "supplier" | "club" }> = {
  quote: { from: ["sent"], to: "quoted", by: "supplier" },
  decline: { from: ["sent"], to: "declined", by: "supplier" },
  accept: { from: ["quoted"], to: "accepted", by: "club" },
  reject: { from: ["quoted"], to: "rejected", by: "club" },
  withdraw: { from: ["sent", "quoted"], to: "withdrawn", by: "club" },
};

/** The new status, or why the move is refused. A quoted price past its valid-until date cannot be accepted. */
export function moveQuote(q: { status: string; validUntil: string | null }, action: QuoteAction, by: "supplier" | "club", today = new Date().toISOString().slice(0, 10)): { to: QuoteStatus } | { error: string } {
  const m = MOVES[action];
  if (!m) return { error: "Unknown action." };
  if (m.by !== by) return { error: by === "club" ? "Only the supplier can do this." : "Only the club can do this." };
  if (!m.from.includes(q.status as QuoteStatus)) return { error: `This quote is ${QUOTE_STATUS[q.status as QuoteStatus]?.toLowerCase() ?? q.status}, so it can't be changed that way.` };
  if (action === "accept" && q.validUntil && q.validUntil < today) return { error: "This price has expired. Ask the supplier for a new one." };
  return { to: m.to };
}

export const quoteSchema = z.object({
  price: z.string().trim().min(1, "Enter your price."),
  currency: z.string().trim().regex(/^[A-Z]{3}$/, "Choose a currency."),
  validDays: z.coerce.number().int("Use whole days.").min(1, "A price is valid for 1 to 90 days.").max(90, "A price is valid for 1 to 90 days."),
  note: z.string().trim().min(10, "Say what the price includes: quantity, delivery, dates.").max(1500, "Keep the note under 1500 characters."),
});

export const requestSchema = z.object({ message: z.string().trim().max(1000, "Keep the message under 1000 characters.") });

/** Quote requests a club may send for one need: enough to compare, few enough not to spam suppliers. */
export const MAX_REQUESTS_PER_NEED = 8;

/** A listing's club discount, 1 to 50 percent, or none. */
export function parseDiscount(input: string): number | null | undefined {
  const s = input.trim();
  if (!s) return null;
  if (!/^\d{1,2}$/.test(s)) return undefined;
  const n = Number(s);
  return n >= 1 && n <= 50 ? n : undefined;
}

/** The club price after a percentage discount, rounded to the nearest minor unit (half up). */
export function discountedMinor(priceMinor: number, pct: number | null) {
  if (!pct) return priceMinor;
  return priceMinor - Math.floor((priceMinor * pct + 50) / 100);
}

/** Marketplace categories that can answer a need, split by listing kind. */
export function categoriesFor(kind: string) {
  const k = (NEED_KINDS as Record<string, { service: readonly string[]; gear: readonly string[] }>)[kind];
  return k ? { service: [...k.service], gear: [...k.gear] } : { service: [], gear: [] };
}
