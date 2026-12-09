// State is DERIVED by replaying an append-only event log. Events have globally
// unique ids, so merging two devices' logs is a set union followed by a
// deterministic replay: no conflicts, no lost progress.

export function sortEvents(events) {
  return [...events].sort((a, b) => (a.ts - b.ts) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export function mergeEvents(a, b) {
  const byId = new Map();
  for (const e of [...a, ...b]) if (!byId.has(e.id)) byId.set(e.id, e);
  return sortEvents([...byId.values()]);
}

export function deriveState(events) {
  const s = { identity: null, attempts: [], awards: {}, journeys: {}, placements: {}, settings: {}, creations: [] };
  for (const e of sortEvents(events)) {
    switch (e.type) {
      case 'identity': s.identity = { avatar: e.avatar, color: e.color }; break;
      case 'attempt':
        s.attempts.push({ id: e.id, ts: e.ts, skillId: e.skillId, context: e.context, expected: e.expected,
          answer: e.answer, correct: !!e.correct, hints: e.hints || 0, layout: e.layout });
        break;
      case 'journey': s.journeys[e.journeyId] = { skillId: e.skillId, step: e.step, ts: e.ts }; break;
      case 'award': if (!s.awards[e.awardId]) s.awards[e.awardId] = { ts: e.ts, evidence: e.evidence }; break;
      case 'creation': s.creations.push({ id: e.id, ts: e.ts, kind: e.kind || 'drawing', title: e.title || '' }); break;
      case 'place': if (e.itemId) s.placements[e.slot] = e.itemId; else delete s.placements[e.slot]; break;
    }
  }
  return s;
}
