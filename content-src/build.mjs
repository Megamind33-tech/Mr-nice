// Content builder: runs every generator, validates, and writes content/ for the Godot and web clients.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { tracks, buildings } from './lib.mjs';
import { maths } from './maths.mjs';
import { english } from './english.mjs';
import { science } from './science.mjs';
import { social } from './social.mjs';
import { handmade } from './handmade.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
maths(); english(); science(); social();
const handCount = handmade();

const errors = [];
const err = (m) => { if (errors.length < 40) errors.push(m); };
const seenIds = new Set(), seenFp = new Map(), usedEmoji = new Set();
const trackOut = []; let dropped = 0, similar = 0;
const BAND_NAME = ['Nursery (3)', 'Pre-K (4)', 'Kindergarten (5)'];

const visCheck = (v, ctx) => {
  if (typeof v !== 'string' || !/^[ketcs]:/.test(v)) return err(`${ctx}: bad visual ${JSON.stringify(v)}`);
  if (v[0] === 'e') { const hex = v.split(':')[1]; if (hex === '0') return err(`${ctx}: missing emoji ${v}`); usedEmoji.add(hex); if (!fs.existsSync(path.join(here, '_emoji', hex + '.png'))) err(`${ctx}: no png for ${v}`); }
};

for (const T of tracks) {
  if (!buildings[T.building]) err(`track ${T.id}: unknown building`);
  // order by step (stable), group siblings
  // drop levels whose questions are identical to an earlier one (different distractors only is not "different")
  const fpOf = (l) => crypto.createHash('sha1').update(JSON.stringify(l.items.map(i => [i.p, i.a, i.s || []]).sort())).digest('hex');
  const uniq0 = []; for (const l of T.levels) { const f = fpOf(l); if (seenFp.has(f)) { dropped++; continue; } seenFp.set(f, T.id); uniq0.push(l); }
  // drop generated levels that mostly repeat an earlier level of this track: if 60% or more of a level's
  // questions (prompt + answer + pictures) already appeared in one kept level, it adds nothing new
  const qset = (l) => new Set(l.items.map(i => i.p + '|' + i.a + '|' + (i.s || []).join(',')));
  const kept = [], uniq = [];
  for (const l of uniq0) {
    const s = qset(l);
    if (!l.hand && kept.some(k => { let n = 0; for (const x of s) if (k.has(x)) n++; return n / s.size >= 0.6; })) { similar++; continue; }
    kept.push(s); uniq.push(l);
  }
  const lv = uniq.map((l, i) => ({ ...l, _i: i })).sort((a, b) => a.step - b.step || a._i - b._i);
  const steps = [...new Set(lv.map(l => l.step))];
  const firstOf = new Map();
  const out = lv.map((l, idx) => {
    const id = `${T.id}:${idx}`;
    if (!firstOf.has(l.step)) firstOf.set(l.step, id);
    return { id, l };
  });
  const levels = out.map(({ id, l }) => {
    const si = steps.indexOf(l.step);
    const pre = si > 0 ? firstOf.get(steps[si - 1]) : '';
    if (seenIds.has(id)) err(`dup id ${id}`); seenIds.add(id);
    if (!l.items || l.items.length < 9) err(`${id} (${l.title}): only ${l.items && l.items.length} items`);
    const keys = new Set();
    l.items.forEach((it, n) => {
      const ctx = `${id} item ${n} "${it.p}"`;
      if (keys.has(it.k)) err(`${ctx}: duplicate key ${it.k}`); keys.add(it.k);
      if (it.w.length < 2) err(`${ctx}: <2 distractors`);
      if (it.w.includes(it.a)) err(`${ctx}: answer among distractors`);
      if (new Set(it.w).size !== it.w.length) err(`${ctx}: repeated distractor`);
      [it.a, ...it.w, ...(it.s || [])].forEach(v => visCheck(v, ctx));
    });
    (l.learn.show || []).forEach(v => visCheck(v, `${id} learn`));
    return { id, pre, step: si, band: Math.max(0, Math.min(2, l.band | 0)), title: l.title, ...(l.hand ? { hand: true } : {}), obj: l.objective, learn: l.learn, items: l.items };
  });
  trackOut.push({ id: T.id, building: T.building, title: T.title, blurb: T.blurb, badge: T.badge, levels });
}

const total = trackOut.reduce((s, t) => s + t.levels.length, 0);
const byBand = [0, 1, 2].map(b => trackOut.reduce((s, t) => s + t.levels.filter(l => l.band === b).length, 0));
const questions = trackOut.reduce((s, t) => s + t.levels.reduce((a, l) => a + l.items.length, 0), 0);
if (total < 2000) err(`only ${total} levels (need >= 2000)`);
if (errors.length) { console.error('CONTENT INVALID:\n' + errors.join('\n')); process.exit(1); }

const manifest = {
  version: 1, levels: total, questions, bands: BAND_NAMES(), perBand: byBand,
  buildings: Object.fromEntries(Object.values(buildings).map(b => [b.id, { title: b.title, guide: b.guide, town: b.town, requires: b.requires, intro: b.intro, tracks: trackOut.filter(t => t.building === b.id).map(t => t.id) }])),
  tracks: trackOut.map(t => ({ id: t.id, building: t.building, title: t.title, blurb: t.blurb, badge: t.badge, levels: t.levels.length, steps: new Set(t.levels.map(l => l.step)).size })),
};
function BAND_NAMES() { return BAND_NAME; }

for (const dest of ['godot/content', 'web/content']) {
  const d = path.join(root, dest);
  fs.rmSync(d, { recursive: true, force: true });
  fs.mkdirSync(path.join(d, 'tracks'), { recursive: true }); fs.mkdirSync(path.join(d, 'emoji'), { recursive: true });
  fs.writeFileSync(path.join(d, 'manifest.json'), JSON.stringify(manifest));
  for (const t of trackOut) fs.writeFileSync(path.join(d, 'tracks', t.id + '.json'), JSON.stringify(t));
  // own art (rendered from the project's Blender models into _art/) replaces the Twemoji picture with the same code
  for (const hex of usedEmoji) { const own = path.join(here, '_art', hex + '.png'); fs.copyFileSync(fs.existsSync(own) ? own : path.join(here, '_emoji', hex + '.png'), path.join(d, 'emoji', hex + '.png')); }
}
const ownArt = [...usedEmoji].filter(h => fs.existsSync(path.join(here, '_art', h + '.png'))).length;
console.log(`OK: own art ${ownArt}/${usedEmoji.size} pictures; ${total} levels (${handCount} hand-written; ${dropped} exact duplicates and ${similar} near-repeats dropped), ${questions} questions, ${trackOut.length} tracks, ${usedEmoji.size} emoji, per band ${byBand.join('/')}`);
