// Adaptive learning engine. Pure functions over a child's attempt history.
import { SKILLS, MASTERY, skillById, skillIndex } from './curriculum.js';

const independent = (a) => a.correct && (a.hints || 0) === 0;

/** Evidence-based status of one skill. */
export function skillStatus(attempts, skillId) {
  const mine = attempts.filter(a => a.skillId === skillId);
  const practice = mine.filter(a => a.context === 'practise');
  const recent = practice.slice(-MASTERY.window);
  const recentIndependent = recent.filter(independent).length;
  const applyCorrect = mine.filter(a => a.context === 'apply' && independent(a)).length;
  const practiceReady = recent.length >= MASTERY.window && recentIndependent >= MASTERY.needCorrect;
  const applyDone = applyCorrect >= MASTERY.needApply;
  const mastered = practiceReady && applyDone;
  // Misconceptions: a wrong answer exactly one away from the target is the
  // classic "skipped/double-counted an object" error; anything else is "other".
  const wrong = mine.filter(a => !a.correct);
  const offByOne = wrong.filter(a => Math.abs(a.answer - a.expected) === 1).length;
  const recentWrongRun = trailingWrongs(practice);
  return {
    skillId, attempts: mine.length, correct: mine.filter(a => a.correct).length,
    hintsUsed: mine.reduce((n, a) => n + (a.hints || 0), 0),
    recentIndependent, practiceReady, applyDone, mastered,
    started: mine.length > 0,
    state: mastered ? 'mastered' : mine.length ? 'developing' : 'new',
    misconceptions: { offByOne, other: wrong.length - offByOne },
    needsReinforcement: !mastered && (recentWrongRun >= 2 || (practiceReady && !applyDone && mine.some(a => a.context === 'apply'))),
  };
}

export function trailingWrongs(list) {
  let n = 0;
  for (let i = list.length - 1; i >= 0 && !list[i].correct; i--) n++;
  return n;
}

export const isMastered = (attempts, id) => skillStatus(attempts, id).mastered;

/** The skill the child should work on now: first unmastered whose prerequisites are mastered. */
export function currentSkill(attempts) {
  for (const s of SKILLS) {
    if (isMastered(attempts, s.id)) continue;
    if (s.prereq.every(p => isMastered(attempts, p))) return s;
  }
  return null; // everything mastered
}

/**
 * Choose the next practice question. Adapts to recent unaided performance:
 *  - 2 wrong in a row  -> SUPPORT: smaller numbers + guided counting offered
 *  - 3 right unaided   -> STRETCH: numbers at the top of the skill's range
 *  - otherwise         -> full range, avoiding an immediate repeat
 */
/** Smoothed ability 0..1 (exponential average): unaided right=1, helped right=.5, wrong=0. */
export function abilityEstimate(attempts, skillId) {
  let v = 0.5;
  for (const a of attempts) {
    if (a.skillId !== skillId || (a.context !== 'practise' && a.context !== 'review')) continue;
    v = 0.7 * v + 0.3 * (a.correct ? ((a.hints || 0) === 0 ? 1 : 0.5) : 0);
  }
  return v;
}

export function chooseActivity(skill, attempts, rng = Math.random) {
  const practice = attempts.filter(a => a.skillId === skill.id && (a.context === 'practise' || a.context === 'review'));
  const last3 = practice.slice(-3);
  const support = trailingWrongs(practice) >= 2;
  const stretch = !support && last3.length === 3 && last3.every(independent);
  const hi = skill.max;
  const prev = skillIndex(skill.id) > 0 ? SKILLS[skillIndex(skill.id) - 1].max : 0;
  let lo = 1, top = hi;
  if (support) top = Math.max(2, Math.ceil(hi / 2));
  else if (stretch) lo = Math.max(1, prev + 1, hi - 2);
  const lastCount = practice.length ? practice[practice.length - 1].expected : null;
  const pool = [];
  for (let n = lo; n <= top; n++) if (n !== lastCount) pool.push(n);
  if (!pool.length) pool.push(lo);
  const count = pool[Math.floor(rng() * pool.length)];
  // Second difficulty dimension: tidy ROW (easy to count systematically) vs SCATTERED.
  // Scattered only after steady unaided success and no recent off-by-one slips; support always returns to a row.
  const ability = abilityEstimate(attempts, skill.id);
  const recentOffByOne = practice.slice(-5).filter(a => !a.correct && Math.abs(a.answer - a.expected) === 1).length;
  const steady = practice.slice(-2).length === 2 && practice.slice(-2).every(independent);
  const layout = !support && skill.max >= 5 && steady && ability >= 0.7 && recentOffByOne === 0 ? 'scatter' : 'row';
  return { skillId: skill.id, count, options: makeOptions(count, hi, rng), support, stretch, layout, ability };
}

export function makeOptions(count, hi, rng = Math.random) {
  const set = new Set([count]);
  const cand = [count - 1, count + 1, count + 2, count - 2].filter(n => n >= 1 && n <= Math.max(hi, count + 1));
  for (const c of cand) { if (set.size >= 3) break; set.add(c); }
  let guard = 0;
  while (set.size < 3 && guard++ < 50) set.add(1 + Math.floor(rng() * Math.max(hi, 3)));
  const arr = [...set];
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

/** A shopping order sized to the skill. Total never exceeds skill.max. */
export function makeOrder(skill, rng = Math.random) {
  const fruits = ['apple', 'pear', 'orange', 'strawberry'];
  const pick = () => fruits.splice(Math.floor(rng() * fruits.length), 1)[0];
  const total = Math.max(2, Math.min(skill.max, 2 + Math.floor(rng() * (skill.max - 1))));
  if (skill.max <= 3) return [{ fruit: pick(), n: total }];
  const a = 1 + Math.floor(rng() * (total - 1));
  return [{ fruit: pick(), n: a }, { fruit: pick(), n: total - a }];
}

/** What should the child do after the MASTER check? Never a dead end. */
export function masterOutcome(attempts, skillId) {
  const st = skillStatus(attempts, skillId);
  if (st.mastered) {
    const next = currentSkill(attempts);
    return { result: next ? 'next-skill' : 'complete', next: next && next.id, status: st };
  }
  // Not yet: choose the kind of help that fits the evidence.
  if (st.misconceptions.offByOne >= 2) return { result: 'reinforce', via: 'guided-counting', status: st };
  return { result: 'reinforce', via: 'practise-again', status: st };
}
