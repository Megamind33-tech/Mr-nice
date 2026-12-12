/** Pure rules for an officiated game (no database), unit-tested in tests/officiating.test.ts. */

export const EVENT_KINDS = ["kickoff", "goal", "own_goal", "yellow", "red", "half_time", "second_half", "full_time", "note"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
export type Side = "home" | "away";
export type MatchEvent = { kind: EventKind; side: Side | null; playerId: string | null; assistPlayerId: string | null };

export const EVENT_LABEL: Record<EventKind, string> = {
  kickoff: "Kick-off", goal: "Goal", own_goal: "Own goal", yellow: "Yellow card", red: "Red card",
  half_time: "Half time", second_half: "Second half", full_time: "Full time", note: "Note",
};

/**
 * The score is whatever the official's log says. A goal and an own goal both count for `side`, the team credited
 * (an own goal's player belongs to the other team).
 */
export function scoreFrom(events: readonly MatchEvent[]): { home: number; away: number } {
  let home = 0, away = 0;
  for (const e of events) if ((e.kind === "goal" || e.kind === "own_goal") && e.side) { if (e.side === "home") home++; else away++; }
  return { home, away };
}

/** Goals and assists per player from the log; own goals are not credited to anyone. */
export function scorersFrom(events: readonly MatchEvent[]): { playerId: string; goals: number; assists: number }[] {
  const m = new Map<string, { goals: number; assists: number }>();
  const add = (id: string, k: "goals" | "assists") => { const r = m.get(id) ?? { goals: 0, assists: 0 }; r[k]++; m.set(id, r); };
  for (const e of events) {
    if (e.kind !== "goal") continue;
    if (e.playerId) add(e.playerId, "goals");
    if (e.assistPlayerId && e.assistPlayerId !== e.playerId) add(e.assistPlayerId, "assists");
  }
  return [...m].map(([playerId, r]) => ({ playerId, ...r }));
}

/** A match minute as officials write it: 1 to 150, optionally with added time ("45+2"). Returns the tidy form or null. */
export function cleanMinute(raw: string): string | null {
  const m = /^\s*(\d{1,3})\s*(?:\+\s*(\d{1,2}))?\s*'?\s*$/.exec(raw);
  if (!m) return null;
  const base = Number(m[1]), extra = m[2] ? Number(m[2]) : 0;
  if (base < 1 || base > 150 || extra > 30) return null;
  return extra ? `${base}+${extra}'` : `${base}'`;
}

/** Minutes since kick-off for the live clock, given the phase. Returns null at half time or before kick-off. */
export function clockMinute(kickedOffAt: Date | null, now: Date, phase: "first" | "half_time" | "second", halfLength = 45): string | null {
  if (!kickedOffAt || phase === "half_time") return phase === "half_time" ? "HT" : null;
  const mins = Math.floor((now.getTime() - kickedOffAt.getTime()) / 60000) + 1;
  if (phase === "first") return mins > halfLength ? `${halfLength}+${mins - halfLength}'` : `${Math.max(1, mins)}'`;
  return `${Math.max(halfLength + 1, mins)}'`;
}
