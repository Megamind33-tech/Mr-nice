// Spaced review: mastered skills come back after growing intervals so that
// learning is retained, not just passed once. Pure functions over the attempt log.
// Reviews NEVER revoke an unlock or a certificate; a slip only triggers gentle reinforcement.
import { SKILLS } from './curriculum.js';
import { skillStatus } from './mastery.js';

export const DAY = 86_400_000;
export const INTERVAL_DAYS = [1, 3, 7, 14, 30];
export const REVIEW = { questions: 3, needCorrect: 2, sessionGapMs: 30 * 60_000 };
const independent = (a) => a.correct && (a.hints || 0) === 0;

/** Timestamp of the attempt at which the skill first became mastered (replay), or null. */
export function masteredAt(attempts, skillId) {
  const mine = attempts.filter(a => a.skillId === skillId && a.context !== 'review');
  for (let i = 1; i <= mine.length; i++) if (skillStatus(mine.slice(0, i), skillId).mastered) return mine[i - 1].ts;
  return null;
}

/** Review attempts grouped into sessions (gap > 30 min starts a new one). */
export function reviewSessions(attempts, skillId) {
  const out = [];
  for (const a of attempts.filter(x => x.skillId === skillId && x.context === 'review')) {
    const s = out[out.length - 1];
    if (s && a.ts - s.ts <= REVIEW.sessionGapMs) { s.items++; s.ok += independent(a) ? 1 : 0; s.ts = a.ts; }
    else out.push({ ts: a.ts, items: 1, ok: independent(a) ? 1 : 0 });
  }
  return out.filter(s => s.items >= REVIEW.questions).map(s => ({ ...s, passed: s.ok >= REVIEW.needCorrect }));
}

/** Where a mastered skill sits in its review schedule. null if not mastered yet. */
export function reviewState(attempts, skillId, now = 0) {
  const m = masteredAt(attempts, skillId);
  if (m == null) return null;
  let level = 0, slipped = false, last = m, due = m + INTERVAL_DAYS[0] * DAY;
  for (const s of reviewSessions(attempts, skillId)) {
    if (s.ts < due) continue;             // early/extra practice neither helps nor hurts the schedule
    if (s.passed) { level++; slipped = false; } else { level = 0; slipped = true; }
    last = s.ts; due = last + INTERVAL_DAYS[Math.min(level, INTERVAL_DAYS.length - 1)] * DAY;
  }
  return { skillId, masteredAt: m, level, slipped, dueAt: due, due: now >= due, fluent: level >= 2 };
}

/** Skills due for review right now, most overdue first. */
export function reviewsDue(attempts, now) {
  return SKILLS.map(s => reviewState(attempts, s.id, now)).filter(r => r && r.due).sort((a, b) => a.dueAt - b.dueAt);
}
