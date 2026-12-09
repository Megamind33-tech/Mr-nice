import test from 'node:test';
import assert from 'node:assert/strict';
import { skillStatus, currentSkill, chooseActivity, makeOptions, makeOrder, masterOutcome } from '../web/js/mastery.js';
import { SKILLS, skillById } from '../web/js/curriculum.js';
import { worldStatus } from '../web/js/world.js';
import { att, masterSkill, seqRng } from './helpers.js';

test('activity completion is not mastery: many attempts with hints never master', () => {
  const a = Array.from({ length: 30 }, () => att('count-1-3', true, { hints: 1 }));
  assert.equal(skillStatus(a, 'count-1-3').mastered, false);
});

test('mastery needs 4/5 unaided practice answers AND an unaided apply mission', () => {
  const practice = [true, true, false, true, true].map(c => att('count-1-3', c));
  assert.equal(skillStatus(practice, 'count-1-3').mastered, false, 'no mission yet');
  const withApply = [...practice, { ...att('count-1-3', true), context: 'apply' }];
  assert.equal(skillStatus(withApply, 'count-1-3').mastered, true);
  const threeOfFive = [true, false, true, false, true].map(c => att('count-1-3', c));
  assert.equal(skillStatus([...threeOfFive, { ...att('count-1-3', true), context: 'apply' }], 'count-1-3').mastered, false);
});

test('mastery uses a sliding window: early mistakes do not block later success', () => {
  const a = [...[false, false, false].map(c => att('count-1-3', c)), ...masterSkill('count-1-3')];
  assert.equal(skillStatus(a, 'count-1-3').mastered, true);
});

test('curriculum order & prerequisites drive currentSkill', () => {
  assert.equal(currentSkill([]).id, 'count-1-3');
  assert.equal(currentSkill(masterSkill('count-1-3')).id, 'count-1-5');
  assert.equal(currentSkill([...masterSkill('count-1-3'), ...masterSkill('count-1-5'), ...masterSkill('count-1-10')]), null);
  // mastering a later skill out of order cannot skip prerequisites
  assert.equal(currentSkill(masterSkill('count-1-10')).id, 'count-1-3');
});

test('adaptive: two wrong in a row => support (smaller numbers); never beyond range', () => {
  const sk = skillById('count-1-10');
  const wrong = [att('count-1-10', false, { expected: 7, answer: 6 }), att('count-1-10', false, { expected: 8, answer: 9 })];
  for (let i = 0; i < 40; i++) {
    const act = chooseActivity(sk, wrong, Math.random);
    assert.equal(act.support, true);
    assert.ok(act.count >= 1 && act.count <= 5, `support count ${act.count}`);
    assert.ok(act.options.includes(act.count) && new Set(act.options).size === 3);
  }
});

test('adaptive: three unaided correct => stretch toward top of range', () => {
  const sk = skillById('count-1-10');
  const right = [4, 5, 6].map(n => att('count-1-10', true, { expected: n, answer: n }));
  for (let i = 0; i < 40; i++) {
    const act = chooseActivity(sk, right, Math.random);
    assert.equal(act.stretch, true);
    assert.ok(act.count >= 8 && act.count <= 10);
  }
});

test('adaptive: no immediate repeat of the same number', () => {
  const sk = skillById('count-1-5');
  const last = [att('count-1-5', true, { expected: 4, answer: 4 })];
  for (let i = 0; i < 60; i++) assert.notEqual(chooseActivity(sk, last).count, 4);
});

test('options always contain the answer, are unique, and positive', () => {
  for (let c = 1; c <= 10; c++) for (let i = 0; i < 20; i++) {
    const o = makeOptions(c, 10); assert.equal(o.length, 3); assert.ok(o.includes(c)); assert.equal(new Set(o).size, 3); assert.ok(o.every(n => n >= 1));
  }
});

test('shopping orders respect the skill range and use distinct fruit', () => {
  for (const sk of SKILLS) for (let i = 0; i < 100; i++) {
    const o = makeOrder(sk); const total = o.reduce((n, x) => n + x.n, 0);
    assert.ok(total >= 2 && total <= sk.max); assert.ok(o.every(x => x.n >= 1));
    assert.equal(new Set(o.map(x => x.fruit)).size, o.length);
  }
});

test('misconceptions are tracked (off-by-one vs other)', () => {
  const a = [att('count-1-5', false, { expected: 4, answer: 3 }), att('count-1-5', false, { expected: 4, answer: 5 }), att('count-1-5', false, { expected: 5, answer: 2 })];
  const st = skillStatus(a, 'count-1-5');
  assert.deepEqual(st.misconceptions, { offByOne: 2, other: 1 });
  assert.equal(masterOutcome(a, 'count-1-5').via, 'guided-counting');
});

test('master outcome is never a dead end', () => {
  assert.equal(masterOutcome([], 'count-1-3').result, 'reinforce');
  assert.equal(masterOutcome(masterSkill('count-1-3'), 'count-1-3').result, 'next-skill');
  const all = [...masterSkill('count-1-3'), ...masterSkill('count-1-5'), ...masterSkill('count-1-10')];
  assert.equal(masterOutcome(all, 'count-1-10').result, 'complete');
});

test('world unlocking is driven by demonstrated mastery only', () => {
  const find = (w, id) => w.find(t => t.id === id);
  let w = worldStatus({ attempts: [] });
  assert.equal(find(w, 'maths').unlocked, true);
  assert.equal(find(w, 'maths').buildings[0].playable, true);
  assert.equal(find(w, 'english').unlocked, false);
  assert.match(find(w, 'english').hint, /Counting to 3/);
  // lots of unaided-less activity does not unlock
  const noisy = Array.from({ length: 50 }, () => att('count-1-3', true, { hints: 2 }));
  assert.equal(find(worldStatus({ attempts: noisy }), 'english').unlocked, false);
  w = worldStatus({ attempts: masterSkill('count-1-3') });
  assert.equal(find(w, 'english').unlocked, true);
  assert.equal(find(w, 'english').buildings[0].playable, false, 'unlocked but no content loaded is honest');
  assert.equal(find(w, 'maths').buildings.find(b => b.id === 'clocktower').unlocked, false, 'clock tower needs counting to 5');
});
