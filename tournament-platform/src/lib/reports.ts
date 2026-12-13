/** Phase 7: pure rules for money reports. Money stays in integer minor units; nothing here reads the database. */

/** Payment states that mean a provider confirmed the money at some point. */
export const CONFIRMED = ["succeeded", "refunded", "partially_refunded"] as const;

export type MoneyRow = {
  purpose: string; currency: string; amountMinor: number; providerFeeMinor: number | null;
  commissionMinor: number; beneficiaryType: string; beneficiaryMinor: number | null; refundedMinor: number;
};

export type Line = { key: string; purpose: string; currency: string; count: number; gross: number; refunded: number; providerFee: number; gsn: number; toOthers: number };

/**
 * Group confirmed payments by currency and purpose. What GSN keeps: its commission, or, for GSN's own sales
 * (beneficiary gsn), the gross less the provider fee. Both shares shrink in proportion to what was refunded;
 * the refunded total is shown in its own column.
 */
export function summarize(rows: MoneyRow[]): Line[] {
  const m = new Map<string, Line>();
  for (const r of rows) {
    const key = `${r.currency}|${r.purpose}`;
    const l = m.get(key) ?? { key, purpose: r.purpose, currency: r.currency, count: 0, gross: 0, refunded: 0, providerFee: 0, gsn: 0, toOthers: 0 };
    const fee = r.providerFeeMinor ?? 0;
    l.count++; l.gross += r.amountMinor; l.refunded += r.refundedMinor; l.providerFee += fee;
    // A refund takes back each side's share in proportion; the provider's own fee is not returned.
    const kept = r.amountMinor > 0 ? Math.max(0, r.amountMinor - r.refundedMinor) / r.amountMinor : 0;
    if (r.beneficiaryType === "gsn") l.gsn += Math.round(Math.max(0, r.amountMinor - fee) * kept);
    else { l.gsn += Math.round(r.commissionMinor * kept); l.toOthers += Math.round((r.beneficiaryMinor ?? Math.max(0, r.amountMinor - fee - r.commissionMinor)) * kept); }
    m.set(key, l);
  }
  return [...m.values()].sort((a, b) => a.currency.localeCompare(b.currency) || b.gross - a.gross);
}

/** Totals per currency. Different currencies are never added together. */
export function totalsByCurrency(lines: Line[]) {
  const m = new Map<string, Omit<Line, "key" | "purpose">>();
  for (const l of lines) {
    const t = m.get(l.currency) ?? { currency: l.currency, count: 0, gross: 0, refunded: 0, providerFee: 0, gsn: 0, toOthers: 0 };
    t.count += l.count; t.gross += l.gross; t.refunded += l.refunded; t.providerFee += l.providerFee; t.gsn += l.gsn; t.toOthers += l.toOthers;
    m.set(l.currency, t);
  }
  return [...m.values()];
}

/** A report period from query strings; defaults to the last 30 days. `to` is inclusive. */
export function parseRange(from: unknown, to: unknown, now = new Date()) {
  const ok = (s: unknown) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
  const end = ok(to) ? String(to) : now.toISOString().slice(0, 10);
  const start = ok(from) ? String(from) : new Date(Date.parse(end) - 29 * 864e5).toISOString().slice(0, 10);
  const [a, b] = start <= end ? [start, end] : [end, start];
  return { from: a, to: b, start: new Date(`${a}T00:00:00Z`), endExclusive: new Date(Date.parse(`${b}T00:00:00Z`) + 864e5) };
}

/** CSV with quoting, and a guard against spreadsheet formula injection. */
export function toCsv(rows: (string | number | null)[][]) {
  const cell = (v: string | number | null) => {
    if (v == null) return "";
    let s = String(v);
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

/** Major units with exactly the currency's decimals, for CSV (no symbols, no grouping). */
export function minorToPlain(minor: number, decimals = 2) {
  const neg = minor < 0, a = Math.abs(minor), d = 10 ** decimals;
  return `${neg ? "-" : ""}${Math.floor(a / d)}${decimals ? `.${String(a % d).padStart(decimals, "0")}` : ""}`;
}

/** How an admin closes a purchase-order dispute. */
export const DISPUTE_OUTCOMES = {
  supplier: "Close for the supplier: the order counts as received",
  club: "Close for the club: the order is cancelled and its GSN payments go to the refund queue",
} as const;
export type DisputeOutcome = keyof typeof DISPUTE_OUTCOMES;
export function disputeNoteProblem(note: string) { return note.trim().length < 10 ? "Write what you decided and why, in at least 10 characters. Both sides see it." : null; }
