export const att = (skillId, correct, o = {}) => ({ skillId, context: 'practise', expected: 3, answer: correct ? 3 : 2, correct, hints: 0, ...o });
export function seqRng(vals) { let i = 0; return () => vals[i++ % vals.length]; }
export const masterSkill = (skillId, n = 5) => [
  ...Array.from({ length: n }, () => att(skillId, true)),
  { ...att(skillId, true), context: 'apply' },
];
