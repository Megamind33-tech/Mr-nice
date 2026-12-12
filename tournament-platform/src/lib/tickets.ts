/** Ticket code rules with no database access: tested in tests/tickets.test.ts. */
import { randomBytes } from "node:crypto";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L: easy to read out at a gate
/** 12 characters from 31: about 59 bits, so codes cannot be guessed. Shown as TKT-XXXX-XXXX-XXXX. */
export function makeTicketCode(bytes: Buffer = randomBytes(12)) {
  let s = "";
  for (const b of bytes.subarray(0, 12)) s += ALPHABET[b % ALPHABET.length];
  return s;
}
export const showCode = (code: string) => `TKT-${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8, 12)}`;

/** What a steward typed or a camera read, back to the stored code, or null when it cannot be one. */
export function readCode(raw: string): string | null {
  const s = raw.trim().toUpperCase().replace(/^TKT/, "").replace(/[\s-]/g, "").replace(/O/g, "0");
  return /^[A-HJ-NP-Z2-9]{12}$/.test(s) ? s : null;
}

export type GateTicket = { clubId: string; status: string; usedAt: Date | null; startsAt: Date | null };
export type GateResult = { ok: true } | { ok: false; reason: "unknown" | "other_club" | "void" | "used" | "ended"; usedAt?: Date | null };

/** Whether a ticket may enter now. A ticket stays good until the end of the day after its event. */
export function gateCheck(t: GateTicket | undefined, clubId: string, now = new Date()): GateResult {
  if (!t) return { ok: false, reason: "unknown" };
  if (t.clubId !== clubId) return { ok: false, reason: "other_club" };
  if (t.status === "void") return { ok: false, reason: "void" };
  if (t.status === "used") return { ok: false, reason: "used", usedAt: t.usedAt };
  if (t.startsAt) {
    const until = new Date(t.startsAt); until.setUTCDate(until.getUTCDate() + 1); until.setUTCHours(23, 59, 59, 999);
    if (now > until) return { ok: false, reason: "ended" };
  }
  return { ok: true };
}

export const GATE_MESSAGE: Record<Exclude<GateResult, { ok: true }>["reason"], string> = {
  unknown: "Not a ticket. Check the code and try again.",
  other_club: "This ticket is for another club's event.",
  void: "This ticket was cancelled. Do not let it in.",
  used: "Already used.",
  ended: "This ticket's event is over.",
};
