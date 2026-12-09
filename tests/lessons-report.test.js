import test from 'node:test';
import assert from 'node:assert/strict';
import { skillStatus } from '../web/js/mastery.js';
import { reviewState } from '../web/js/review.js';
import { deriveState, mergeEvents } from '../web/js/state.js';
import { newAwards } from '../web/js/awards.js';
import { LESSON_SKILLS, LESSON_BUILDINGS } from '../web/js/lessons-report.js';
import { att, at, masteredAtTs, DAYMS } from './helpers.js';

const T0 = 1_700_000_000_000;

test('report list covers the 8 lesson skills of the Godot client', () => {
  assert.equal(LESSON_BUILDINGS.length, 3);
  assert.deepEqual(LESSON_SKILLS.map(s => s.id), ['col-primary', 'col-more', 'col-mix', 'hist-then-now', 'hist-before-after', 'health-food', 'health-clean', 'health-body']);
});

test('mastery and memory-check status work for lesson skills (same rules, generic by skill id)', () => {
  const evs = masteredAtTs('col-primary', T0);
  assert.equal(skillStatus(evs, 'col-primary').mastered, true);
  const r = reviewState(evs, 'col-primary', T0 + 5 * DAYMS);
  assert.ok(r && r.due, 'due after a day');
  assert.equal(skillStatus([att('hist-then-now', true)], 'hist-then-now').state, 'developing');
  assert.equal(skillStatus([], 'health-body').state, 'new');
});

test('creations (drawings/paintings) are kept by replay, merge never duplicates, and counting trophy ignores lessons', () => {
  const ev = [{ id: 'c1', type: 'creation', kind: 'painting', title: 'x', ts: 5 }, { id: 'c2', type: 'creation', kind: 'drawing', ts: 6 }];
  assert.equal(deriveState(mergeEvents(ev, ev)).creations.length, 2);
  const lessonApply = [{ ...att('col-primary', true), context: 'apply' }];
  const got = newAwards({ attempts: lessonApply, awards: {} }).map(a => a.awardId);
  assert.ok(!got.includes('trophy-market-helper'), 'Market Helper is maths-only');
});
