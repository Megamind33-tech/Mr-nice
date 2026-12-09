import test from 'node:test';
import assert from 'node:assert/strict';
import { abilityEstimate, chooseActivity } from '../web/js/mastery.js';
import { masteredAt, reviewState, reviewsDue, reviewSessions, INTERVAL_DAYS } from '../web/js/review.js';
import { skillById } from '../web/js/curriculum.js';
import { worldStatus } from '../web/js/world.js';
import { deriveState } from '../web/js/state.js';
import { newAwards } from '../web/js/awards.js';
import { att, at, masteredAtTs, reviewSession, DAYMS } from './helpers.js';

const T0 = 1_700_000_000_000;

test('ability estimate: unaided success rises, helped counts half, errors fall', () => {
  const ok = Array.from({ length: 8 }, () => att('count-1-5', true));
  const helped = Array.from({ length: 8 }, () => att('count-1-5', true, { hints: 1 }));
  const bad = Array.from({ length: 8 }, () => att('count-1-5', false));
  const [a, b, c] = [ok, helped, bad].map(x => abilityEstimate(x, 'count-1-5'));
  assert.ok(a > 0.9 && b > 0.4 && b < 0.6 && c < 0.1, `${a} ${b} ${c}`);
  assert.equal(abilityEstimate([], 'count-1-5'), 0.5);
});

test('layout: tidy row by default, scattered only after steady unaided success', () => {
  const sk = skillById('count-1-10');
  assert.equal(chooseActivity(sk, []).layout, 'row');
  const steady = [att('count-1-10', true, { expected: 4, answer: 4 }), att('count-1-10', true, { expected: 6, answer: 6 }), att('count-1-10', true, { expected: 7, answer: 7 })];
  assert.equal(chooseActivity(sk, steady).layout, 'scatter');
  // a single helped answer breaks "steady"
  assert.equal(chooseActivity(sk, [...steady, att('count-1-10', true, { expected: 5, answer: 5, hints: 1 })]).layout, 'row');
  // counting to 3 never scatters (nothing to organise)
  assert.equal(chooseActivity(skillById('count-1-3'), steady.map(a => ({ ...a, skillId: 'count-1-3' }))).layout, 'row');
});

test('layout: support after mistakes always returns to a tidy row', () => {
  const sk = skillById('count-1-10');
  const hist = [att('count-1-10', true, { expected: 4, answer: 4 }), att('count-1-10', true, { expected: 6, answer: 6 }), att('count-1-10', true, { expected: 7, answer: 7 }),
    att('count-1-10', false, { expected: 8, answer: 7 }), att('count-1-10', false, { expected: 9, answer: 8 })];
  const act = chooseActivity(sk, hist);
  assert.equal(act.support, true); assert.equal(act.layout, 'row');
});

test('layout: a recent off-by-one blocks scatter even after two unaided answers', () => {
  const sk = skillById('count-1-10');
  const hist = [att('count-1-10', false, { expected: 8, answer: 7 }), att('count-1-10', true, { expected: 6, answer: 6 }), att('count-1-10', true, { expected: 7, answer: 7 })];
  assert.equal(chooseActivity(sk, hist).layout, 'row');
});

test('layout survives the event log round trip', () => {
  const s = deriveState([{ id: 'x', ts: 1, type: 'attempt', skillId: 'count-1-5', context: 'practise', expected: 4, answer: 4, correct: true, layout: 'scatter' }]);
  assert.equal(s.attempts[0].layout, 'scatter');
});

test('masteredAt finds the moment mastery was first demonstrated', () => {
  const a = masteredAtTs('count-1-3', T0);
  assert.equal(masteredAt(a, 'count-1-3'), T0 + 5000);
  assert.equal(masteredAt(a.slice(0, 5), 'count-1-3'), null);
  assert.equal(reviewState(a.slice(0, 5), 'count-1-3', T0), null, 'no review before mastery');
});

test('first review is due 1 day after mastery, not before', () => {
  const a = masteredAtTs('count-1-3', T0);
  assert.equal(reviewState(a, 'count-1-3', T0 + 0.5 * DAYMS).due, false);
  assert.equal(reviewState(a, 'count-1-3', T0 + 1.1 * DAYMS).due, true);
  assert.deepEqual(reviewsDue(a, T0 + 2 * DAYMS).map(r => r.skillId), ['count-1-3']);
  assert.deepEqual(reviewsDue(a, T0 + 0.1 * DAYMS), []);
});

test('passing reviews stretches the interval 1 -> 3 -> 7 days and reaches fluency', () => {
  let a = masteredAtTs('count-1-3', T0);
  const d1 = T0 + 1.2 * DAYMS; a = [...a, ...reviewSession('count-1-3', d1, [true, true, false])];
  let r = reviewState(a, 'count-1-3', d1 + 1000);
  assert.equal(r.level, 1); assert.equal(r.slipped, false); assert.equal(r.fluent, false);
  assert.equal(Math.round((r.dueAt - d1) / DAYMS), INTERVAL_DAYS[1]);
  const d2 = d1 + 3.1 * DAYMS; a = [...a, ...reviewSession('count-1-3', d2, [true, true, true])];
  r = reviewState(a, 'count-1-3', d2 + 1000);
  assert.equal(r.level, 2); assert.equal(r.fluent, true);
  assert.equal(Math.round((r.dueAt - d2) / DAYMS), INTERVAL_DAYS[2]);
});

test('a failed review resets to 1 day and flags a slip - but never revokes mastery or unlocks', () => {
  let a = masteredAtTs('count-1-5', T0);
  a = [...masteredAtTs('count-1-3', T0 - 10 * DAYMS), ...a];
  const d1 = T0 + 1.2 * DAYMS; a = [...a, ...reviewSession('count-1-5', d1, [false, false, true])];
  const r = reviewState(a, 'count-1-5', d1 + 1000);
  assert.equal(r.level, 0); assert.equal(r.slipped, true);
  assert.equal(Math.round((r.dueAt - d1) / DAYMS), 1);
  const english = worldStatus({ attempts: a }).find(t => t.id === 'english');
  assert.equal(english.unlocked, true, 'unlocks are permanent');
});

test('reviews done early are ignored by the schedule; incomplete sessions too', () => {
  let a = masteredAtTs('count-1-3', T0);
  a = [...a, ...reviewSession('count-1-3', T0 + 0.2 * DAYMS, [true, true, true])];       // too early
  assert.equal(reviewState(a, 'count-1-3', T0 + 0.3 * DAYMS).level, 0);
  const d = T0 + 1.5 * DAYMS; a = [...a, ...reviewSession('count-1-3', d, [true, true])];  // child left after 2 questions
  assert.equal(reviewSessions(a, 'count-1-3').length, 1, 'only the complete early session is a session');
  assert.equal(reviewState(a, 'count-1-3', d + 1).level, 0);
  assert.equal(reviewState(a, 'count-1-3', d + 1).due, true, 'still due');
});

test('helped answers do not count towards passing a review', () => {
  let a = masteredAtTs('count-1-3', T0);
  const d = T0 + 1.5 * DAYMS;
  a = [...a, ...[true, true, true].map((ok, i) => at(d + i * 1000, { ...att('count-1-3', ok, { hints: 1 }), context: 'review' }))];
  assert.equal(reviewState(a, 'count-1-3', d + 1).level, 0);
  assert.equal(reviewState(a, 'count-1-3', d + 1).slipped, true);
});

test('Good Memory trophy needs a genuinely passed review, with evidence of delay', () => {
  let a = masteredAtTs('count-1-3', T0);
  const noReview = newAwards({ attempts: a, awards: {} }).map(x => x.awardId);
  assert.ok(!noReview.includes('trophy-good-memory'));
  a = [...a, ...reviewSession('count-1-3', T0 + 2 * DAYMS, [true, true, true])];
  assert.ok(newAwards({ attempts: a, awards: {} }).map(x => x.awardId).includes('trophy-good-memory'));
});

test('review attempts feed the adaptive difficulty (ability) but not the mastery window', () => {
  const a = masteredAtTs('count-1-3', T0);
  const before = abilityEstimate(a, 'count-1-3');
  const after = abilityEstimate([...a, ...reviewSession('count-1-3', T0 + DAYMS, [false, false, false])], 'count-1-3');
  assert.ok(after < before);
});
