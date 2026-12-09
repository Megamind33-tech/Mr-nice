export const att = (skillId, correct, o = {}) => ({ skillId, context: 'practise', expected: 3, answer: correct ? 3 : 2, correct, hints: 0, ...o });
export function seqRng(vals) { let i = 0; return () => vals[i++ % vals.length]; }
export const masterSkill = (skillId, n = 5) => [
  ...Array.from({ length: n }, () => att(skillId, true)),
  { ...att(skillId, true), context: 'apply' },
];
export const DAYMS = 86_400_000;
/** Build a timeline: an attempt list with timestamps. */
export const at = (ts, a) => ({ ...a, ts });
export function masteredAtTs(skillId, t0) {
  return masterSkill(skillId).map((a, i) => at(t0 + i * 1000, a));
}
export function reviewSession(skillId, t, results) { // results: [true,false,true]
  return results.map((ok, i) => at(t + i * 5000, { ...att(skillId, ok), context: 'review' }));
}
