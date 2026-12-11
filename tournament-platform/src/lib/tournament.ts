/** Pure fixture and table logic for tournaments (no database access, easy to test). */
export type Fx = { round: number; slot: number; homeId: string | null; awayId: string | null; homeGoals: number | null; awayGoals: number | null; winnerId: string | null; done: boolean };

/** Standard bracket seeding so that seed 1 meets seed 2 only in the final. */
export function seedOrder(size: number) {
  let order = [1];
  while (order.length < size) { const n = order.length * 2 + 1; order = order.flatMap((s) => [s, n - s]); }
  return order;
}

export function roundsFor(teams: number) { return Math.max(1, Math.ceil(Math.log2(Math.max(2, teams)))); }

/** Single elimination. `teamIds` must already be in seed order (best first). Byes are resolved immediately. */
export function knockoutFixtures(teamIds: string[]): Fx[] {
  const rounds = roundsFor(teamIds.length), size = 2 ** rounds;
  const order = seedOrder(size);
  const out: Fx[] = [];
  for (let r = 1; r <= rounds; r++) for (let s = 0; s < size / 2 ** r; s++) out.push({ round: r, slot: s, homeId: null, awayId: null, homeGoals: null, awayGoals: null, winnerId: null, done: false });
  const at = (r: number, s: number) => out.find((m) => m.round === r && m.slot === s)!;
  for (let s = 0; s < size / 2; s++) {
    const m = at(1, s);
    m.homeId = teamIds[order[s * 2] - 1] ?? null;
    m.awayId = teamIds[order[s * 2 + 1] - 1] ?? null;
  }
  for (const m of out.filter((x) => x.round === 1)) {
    if (m.homeId && !m.awayId) advance(out, m, m.homeId, true);
    else if (!m.homeId && m.awayId) advance(out, m, m.awayId, true);
  }
  return out;
}

/** Marks `m` as won by `winner` and places the winner in the next round. */
export function advance(all: Fx[], m: Fx, winner: string, bye = false) {
  m.winnerId = winner; m.done = true;
  if (bye) { m.homeGoals = null; m.awayGoals = null; }
  const next = all.find((x) => x.round === m.round + 1 && x.slot === Math.floor(m.slot / 2));
  if (next) { if (m.slot % 2 === 0) next.homeId = winner; else next.awayId = winner; }
}

export function resultWinner(home: string, away: string, hg: number, ag: number, penaltyWinner?: string | null) {
  if (hg > ag) return home; if (ag > hg) return away;
  return penaltyWinner === home || penaltyWinner === away ? penaltyWinner : null;
}

/** Round robin by the circle method: every team meets every other team once. */
export function leagueFixtures(teamIds: string[]): Fx[] {
  const t: (string | null)[] = [...teamIds]; if (t.length % 2) t.push(null);
  const n = t.length, out: Fx[] = [];
  for (let r = 0; r < n - 1; r++) {
    let slot = 0;
    for (let i = 0; i < n / 2; i++) {
      const a = t[i], b = t[n - 1 - i];
      if (a && b) out.push({ round: r + 1, slot: slot++, homeId: r % 2 ? b : a, awayId: r % 2 ? a : b, homeGoals: null, awayGoals: null, winnerId: null, done: false });
    }
    t.splice(1, 0, t.pop()!);
  }
  return out;
}

export type Row = { clubId: string; p: number; w: number; d: number; l: number; gf: number; ga: number; gd: number; pts: number };
export function leagueTable(teamIds: string[], matches: Fx[]): Row[] {
  const rows = new Map<string, Row>(teamIds.map((id) => [id, { clubId: id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0 }]));
  for (const m of matches) {
    if (!m.done || !m.homeId || !m.awayId || m.homeGoals == null || m.awayGoals == null) continue;
    const h = rows.get(m.homeId), a = rows.get(m.awayId); if (!h || !a) continue;
    h.p++; a.p++; h.gf += m.homeGoals; h.ga += m.awayGoals; a.gf += m.awayGoals; a.ga += m.homeGoals;
    if (m.homeGoals > m.awayGoals) { h.w++; a.l++; h.pts += 3; } else if (m.homeGoals < m.awayGoals) { a.w++; h.l++; a.pts += 3; } else { h.d++; a.d++; h.pts++; a.pts++; }
  }
  const list = [...rows.values()].map((r) => ({ ...r, gd: r.gf - r.ga }));
  return list.sort((x, y) => y.pts - x.pts || y.gd - x.gd || y.gf - x.gf);
}

export function roundName(round: number, total: number) {
  const left = total - round;
  return left === 0 ? "Final" : left === 1 ? "Semi-finals" : left === 2 ? "Quarter-finals" : `Round of ${2 ** (left + 1)}`;
}
