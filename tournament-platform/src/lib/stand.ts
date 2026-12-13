/**
 * The Stand: a club's membership of fans. Pure rules, tested in tests/stand.test.ts.
 * A member number is permanent; founders are the first members by number; members vote once per poll.
 */
export type Membership = { status: string; memberNo: number | null; paidUntil: Date | null };

/** Active: joined, and either free (no end date) or paid up to a date still ahead. */
export const isActive = (m: Membership | null | undefined, now = new Date()) =>
  !!m && m.status === "active" && m.memberNo !== null && (m.paidUntil === null || m.paidUntil > now);

export const isFounder = (memberNo: number | null, founderLimit: number) => memberNo !== null && memberNo <= founderLimit;

/** "#00412": numbers below 100,000 are padded so early numbers read as early. */
export const memberLabel = (n: number) => `#${String(n).padStart(5, "0")}`;

/** A paid year runs from today, or from the end of the current year if the member renews early. */
export function nextPaidUntil(current: Date | null, now = new Date()) {
  const from = current && current > now ? current : now;
  const d = new Date(from);
  d.setUTCFullYear(d.getUTCFullYear() + 1);
  return d;
}

/**
 * Fans decide what fans should decide. Who plays, who is signed and what players are paid stay with the club's
 * coaches and staff: those are people's careers. A question about them is refused.
 */
const OFF_LIMITS = /\b(line-?ups?|starting (eleven|xi|five|team)|team selection|select(ion)? (of|for) (the )?(team|squad)|who (should )?(starts?|plays?)|drop(ped)?|bench(ed)?|contracts?|wages?|salar(y|ies)|transfer|sign(ing)? (a |the )?player|sell (a |the )?player|release (a |the )?player|sack|fire (the )?(coach|manager))\b/i;
export function pollProblem(question: string, options: string[]) {
  const q = question.trim();
  if (q.length < 8 || q.length > 200) return "Write the question in 8 to 200 characters.";
  const opts = options.map((o) => o.trim()).filter(Boolean);
  if (opts.length < 2 || opts.length > 6) return "Give between 2 and 6 choices.";
  if (new Set(opts.map((o) => o.toLowerCase())).size !== opts.length) return "Each choice must be different.";
  if (opts.some((o) => o.length > 80)) return "Keep each choice under 80 characters.";
  if (OFF_LIMITS.test(q) || opts.some((o) => OFF_LIMITS.test(o))) return "Members can't vote on team selection, signings, contracts or pay. Those decisions affect players' careers and stay with the club's staff.";
  return null;
}

/** Results in option order, with whole-number percentages that add up to 100 (largest remainder). */
export function pollResults(options: { id: string; label: string }[], counts: Record<string, number>) {
  const total = options.reduce((s, o) => s + (counts[o.id] ?? 0), 0);
  if (!total) return { total, rows: options.map((o) => ({ ...o, votes: 0, pct: 0, leading: false })) };
  const raw = options.map((o) => ((counts[o.id] ?? 0) * 100) / total);
  const pct = raw.map(Math.floor);
  let left = 100 - pct.reduce((a, b) => a + b, 0);
  raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { pct[i]++; left--; } });
  const top = Math.max(...options.map((o) => counts[o.id] ?? 0));
  return { total, rows: options.map((o, i) => ({ ...o, votes: counts[o.id] ?? 0, pct: pct[i], leading: (counts[o.id] ?? 0) === top })) };
}
