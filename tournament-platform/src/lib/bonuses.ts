/** Player bonuses paid by a club through GSN. Pure rules, shared by the actions and the tests. */

export const BONUS_REASONS = {
  win: "Win bonus",
  draw: "Draw bonus",
  appearance: "Appearance",
  goal: "Goal",
  clean_sheet: "Clean sheet",
  trophy: "Trophy or promotion",
  signing: "Signing-on",
  other: "Other",
} as const;
export type BonusReason = keyof typeof BONUS_REASONS;

export const BONUS_STATUS = { awaiting_payment: "Waiting for payment", paid: "Paid", cancelled: "Cancelled" } as const;

/** At most this many players in one bonus run, to keep a run checkable at a glance. */
export const MAX_PLAYERS_PER_RUN = 40;

export function bonusRunProblem(r: { playerIds: string[]; amountMinor: number | null; reason: string; note: string }) {
  if (!r.playerIds.length) return "Tick at least one player.";
  if (r.playerIds.length > MAX_PLAYERS_PER_RUN) return `Pay at most ${MAX_PLAYERS_PER_RUN} players in one run.`;
  if (new Set(r.playerIds).size !== r.playerIds.length) return "A player is ticked twice.";
  if (r.amountMinor === null || r.amountMinor <= 0) return "Enter the bonus for each player, for example 250.";
  if (!(r.reason in BONUS_REASONS)) return "Choose what the bonus is for.";
  if (r.reason === "other" && r.note.trim().length < 3) return "Say what the bonus is for.";
  if (r.note.length > 200) return "Keep the note under 200 characters.";
  return null;
}

/** The line the player and the club see, e.g. "Win bonus: 3-1 v Lusaka City". */
export function bonusLabel(reason: string, note: string) {
  const base = BONUS_REASONS[reason as BonusReason] ?? "Bonus";
  const n = note.trim();
  return reason === "other" ? n || base : n ? `${base}: ${n}` : base;
}

/** Totals by status and currency, for the summary line. Money stays in integer minor units. */
export function bonusTotals(rows: { status: string; currency: string; amountMinor: number }[]) {
  const out: Record<string, { paid: number; waiting: number }> = {};
  for (const r of rows) {
    const t = (out[r.currency] ??= { paid: 0, waiting: 0 });
    if (r.status === "paid") t.paid += r.amountMinor;
    else if (r.status === "awaiting_payment") t.waiting += r.amountMinor;
  }
  return out;
}

/**
 * Share what reached GSN (`net`, after the provider's fee) between the receivers of one payment, in proportion to
 * what each was owed (`gross`). Integer minor units, largest remainder, so the shares always add up to `net` exactly.
 */
export function splitShares(gross: number[], net: number) {
  const total = gross.reduce((a, b) => a + b, 0);
  if (!gross.length || total <= 0 || net <= 0) return gross.map(() => 0);
  if (!Number.isInteger(net) || gross.some((g) => !Number.isInteger(g) || g < 0)) throw new Error("amounts must be non-negative integers");
  const exact = gross.map((g) => (g * net) / total);
  const out = exact.map(Math.floor);
  let left = net - out.reduce((a, b) => a + b, 0);
  const order = exact.map((e, i) => ({ i, r: e - Math.floor(e) })).sort((a, b) => b.r - a.r || a.i - b.i);
  for (const o of order) { if (left <= 0) break; out[o.i]++; left--; }
  return out;
}
