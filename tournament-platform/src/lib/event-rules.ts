/** Pure rules for the shared events list (no database), so they can be unit-tested. */

export const EVENT_KINDS = { fixture: "Competition fixture", cup: "Club tournament game", tournament: "Tournament open for entries", live: "Live stream", tickets: "Tickets on sale" } as const;
export type EventKind = keyof typeof EVENT_KINDS;

export type EventRow = {
  kind: EventKind; id: string; title: string; detail: string | null; place: string | null;
  /** ISO date (YYYY-MM-DD) or full timestamp; null when the date is not set yet. */
  when: string | null; sport: string; href: string; clubSlugs: string[];
};

const day = (w: string | null) => (w ? w.slice(0, 10) : null);

/** Events grouped by day in date order; events without a date go last under "Date to be confirmed". */
export function groupByDay(rows: EventRow[]): { day: string | null; rows: EventRow[] }[] {
  const sorted = [...rows].sort((a, b) => (a.when === b.when ? a.title.localeCompare(b.title) : a.when === null ? 1 : b.when === null ? -1 : a.when < b.when ? -1 : 1));
  const out: { day: string | null; rows: EventRow[] }[] = [];
  for (const r of sorted) {
    const d = day(r.when);
    const last = out[out.length - 1];
    if (last && last.day === d) last.rows.push(r); else out.push({ day: d, rows: [r] });
  }
  return out;
}

/** The one record a club's live stream and an association fixture share is shown once, as the fixture with a live link. */
export function dropDuplicateLive(rows: EventRow[], liveFixtureIds: Map<string, string>): EventRow[] {
  const linkedLive = new Set(liveFixtureIds.values());
  return rows.filter((r) => !(r.kind === "live" && linkedLive.has(r.id)));
}
