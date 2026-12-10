// Validates the generated curriculum (3,000+ levels) and runs the real engine over it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setManifest, manifest, pickItem, levelStatuses, nextLevels, unlocked, contentReviewsDue, unitAwardDefs, trackProgress, UNIT } from '../web/js/content.js';
import { skillStatus } from '../web/js/mastery.js';
import { registerAwardDefs, newAwards } from '../web/js/awards.js';
import { vis, words } from '../web/js/vis.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web', 'content');
const M = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
setManifest(M);
const TRACK = Object.fromEntries(M.tracks.map(t => [t.id, JSON.parse(fs.readFileSync(path.join(ROOT, 'tracks', t.id + '.json'), 'utf8'))]));
const ALL = Object.values(TRACK).flatMap(t => t.levels);
let seq = 0;
const rng = (() => { let a = 12345; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
const att = (id, ctx, correct, extra = {}) => ({ id: 'a' + seq++, ts: 1000 + seq, skillId: id, context: ctx, expected: 'x', answer: correct ? 'x' : 'y', correct, hints: 0, ...extra });

test('curriculum has thousands of levels across every subject and age band', () => {
  assert.ok(M.levels >= 2000, `levels ${M.levels}`);
  assert.ok(ALL.filter(l => l.hand).length >= 80, `hand-written ${ALL.filter(l => l.hand).length}`);
  assert.equal(ALL.length, M.levels);
  assert.ok(M.questions >= 20000);
  for (const b of [0, 1, 2]) assert.ok(M.perBand[b] >= 500, `band ${b} has ${M.perBand[b]}`);
  for (const t of ['letters', 'sounds', 'reading', 'shapes', 'solids', 'animals', 'plants', 'weather', 'colours', 'history', 'health', 'numerals', 'adding', 'time']) assert.ok(TRACK[t], 'track ' + t);
  for (const b of ['bank', 'workshop', 'clocktower', 'library', 'garden', 'museum', 'studio', 'clinic']) assert.ok(M.buildings[b]?.tracks.length, 'building ' + b);
});

test('every level and question is well formed; every picture exists on disk', () => {
  const ids = new Set(); const fp = new Set();
  for (const l of ALL) {
    assert.ok(!ids.has(l.id), 'dup ' + l.id); ids.add(l.id);
    assert.ok(l.items.length >= 9, `${l.id} has ${l.items.length} items`);
    assert.ok(l.pre === '' || ids.has(l.pre) || ALL.some(x => x.id === l.pre), `${l.id} prereq ${l.pre}`);
    const keys = new Set();
    for (const it of l.items) {
      assert.ok(!keys.has(it.k), `${l.id} dup key ${it.k}`); keys.add(it.k);
      assert.ok(it.w.length >= 2 && !it.w.includes(it.a) && new Set(it.w).size === it.w.length, `${l.id} ${it.p} options`);
      for (const v of [it.a, ...it.w, ...(it.s || [])]) {
        assert.match(v, /^[ketcs]:/); if (v[0] === 'e') assert.ok(fs.existsSync(path.join(ROOT, 'emoji', v.split(':')[1] + '.png')), 'missing art ' + v);
        assert.ok(vis(v).length > 0 && words(v).length > 0);
      }
    }
    fp.add(JSON.stringify(l.items.map(i => [i.p, i.a, i.s || []]).sort()));
  }
  assert.equal(fp.size, ALL.length, 'no two levels ask the same questions');
});

test('a child who answers well masters EVERY level within a handful of answers', () => {
  for (const l of ALL) {
    const attempts = []; let n = 0, mastered = false;
    while (!mastered && n < 14) {
      const sk = skillStatus(attempts, l.id), ctx = sk.practiceReady && !sk.applyDone ? 'apply' : 'practise';
      const { item, options } = pickItem(l, attempts, rng, ctx);
      assert.ok(options.includes(item.a) && options.length >= 2, `${l.id} options`);
      attempts.push(att(l.id, ctx, true, { layout: item.k })); n++;
      mastered = skillStatus(attempts, l.id).mastered;
    }
    assert.ok(mastered, `${l.id} not mastered after ${n}`);
    assert.ok(n <= 7, `${l.id} took ${n}`);
  }
});

test('adaptivity: support after 2 wrong, stretch after 3 unaided, never an immediate repeat', () => {
  const l = TRACK['count-things'].levels[3]; let at = [];
  at.push(att(l.id, 'practise', false, { layout: 'n1a' }), att(l.id, 'practise', false, { layout: 'n2a' }));
  const s = pickItem(l, at, rng); assert.equal(s.support, true); assert.equal(s.options.length, 2); assert.ok(s.item.t <= 1 || l.items.every(i => i.t > 1));
  at = [1, 2, 3].map(i => att(l.id, 'practise', true, { layout: l.items[i].k }));
  const st = pickItem(l, at, rng); assert.equal(st.stretch, true);
  for (let i = 0; i < 60; i++) { const last = at[at.length - 1].layout; const p = pickItem(l, at, rng); assert.notEqual(p.item.k, last); at.push(att(l.id, 'practise', true, { layout: p.item.k })); }
});

test('helped answers never count towards mastery; the challenge must be unaided', () => {
  const l = TRACK.shapes.levels[0]; const a = [];
  for (let i = 0; i < 12; i++) a.push(att(l.id, 'practise', true, { hints: 1 }));
  a.push(att(l.id, 'apply', true, { hints: 1 }));
  assert.equal(skillStatus(a, l.id).mastered, false);
  const b = []; for (let i = 0; i < 5; i++) b.push(att(l.id, 'practise', true));
  assert.equal(skillStatus(b, l.id).mastered, false, 'practice alone is not mastery');
  b.push(att(l.id, 'apply', true)); assert.equal(skillStatus(b, l.id).mastered, true);
});

test('levels unlock by mastery of the previous step and next-up skips mastered ones', () => {
  const t = TRACK.letters; const first = t.levels.find(l => l.pre === ''); const second = t.levels.find(l => l.pre === first.id);
  assert.ok(second, 'a level depends on the first');
  assert.equal(unlocked(second, new Set()), false); assert.equal(unlocked(second, new Set([first.id])), true);
  const at = []; for (let i = 0; i < 5; i++) at.push(att(first.id, 'practise', true)); at.push(att(first.id, 'apply', true));
  const ids = nextLevels(t, at, 50).map(l => l.id); assert.ok(!ids.includes(first.id)); assert.ok(ids.includes(second.id));
});

test('one unit badge per 10 mastered levels, granted once from evidence', () => {
  registerAwardDefs(unitAwardDefs()); registerAwardDefs(unitAwardDefs());
  const t = TRACK.colours; const at = [];
  for (const l of t.levels.slice(0, UNIT - 1)) { for (let i = 0; i < 5; i++) at.push(att(l.id, 'practise', true)); at.push(att(l.id, 'apply', true)); }
  const st = (attempts, awards = {}) => ({ attempts, awards });
  assert.ok(!newAwards(st(at)).some(a => a.awardId === 'unit-colours-1'), '9 levels is not enough');
  const l10 = t.levels[UNIT - 1]; for (let i = 0; i < 5; i++) at.push(att(l10.id, 'practise', true)); at.push(att(l10.id, 'apply', true));
  const got = newAwards(st(at)).filter(a => a.awardId === 'unit-colours-1'); assert.equal(got.length, 1); assert.equal(got[0].evidence.mastered, UNIT);
  assert.equal(newAwards(st(at, { 'unit-colours-1': {} })).some(a => a.awardId === 'unit-colours-1'), false);
  assert.equal(trackProgress(at, 'colours').mastered, UNIT);
});

test('spaced review applies to generated levels and never revokes mastery', () => {
  const l = TRACK.time.levels[0]; const T = 1_000_000; const at = [];
  for (let i = 0; i < 5; i++) at.push({ ...att(l.id, 'practise', true), ts: T + i });
  at.push({ ...att(l.id, 'apply', true), ts: T + 9 });
  assert.equal(contentReviewsDue(at, T + 3600_000).length, 0);
  const due = contentReviewsDue(at, T + 2 * 86400000); assert.equal(due.length, 1); assert.equal(due[0].skillId, l.id);
  for (let i = 0; i < 3; i++) at.push({ ...att(l.id, 'review', false), ts: T + 2 * 86400000 + i });
  assert.equal(levelStatuses(at).get(l.id).mastered, true, 'a slip does not revoke mastery');
});

test('performance: status for every level of a child who tried 500 levels is fast', () => {
  const at = []; for (const l of ALL.slice(0, 500)) for (let i = 0; i < 6; i++) at.push(att(l.id, i < 5 ? 'practise' : 'apply', true));
  const t0 = Date.now(); for (let i = 0; i < 20; i++) levelStatuses(at); const ms = (Date.now() - t0) / 20;
  assert.ok(ms < 100, `levelStatuses took ${ms}ms`); console.log(`  levelStatuses(3000 attempts): ${ms.toFixed(1)} ms`);
});
