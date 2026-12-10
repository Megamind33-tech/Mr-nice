// Writes docs/store/voice-script.csv: every line the game reads aloud, most-heard first,
// with the file name the recording must have. Recordings go in godot/voice/<file>.ogg;
// the game plays a recording when one exists and falls back to text-to-speech otherwise.
// Key = first 12 hex chars of SHA-1 of the trimmed text (same as Game.voice_key in GDScript).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = path.join(root, 'godot/content');
const M = JSON.parse(fs.readFileSync(path.join(C, 'manifest.json')));
const lines = new Map();
const add = (text, where, n = 1) => { text = text.trim(); if (!text) return; const e = lines.get(text) || { uses: 0, where: new Set() }; e.uses += n; e.where.add(where); lines.set(text, e); };
const FREE = new Set(['bank', 'library']);
for (const [id, b] of Object.entries(M.buildings)) add(b.intro, id, 50);
for (const t of M.tracks) {
  const T = JSON.parse(fs.readFileSync(path.join(C, 'tracks', t.id + '.json')));
  for (const l of T.levels) {
    add(l.learn.say, t.building, 3);
    for (const it of l.items) {
      add(it.p, t.building);
      for (const v of [it.a, ...it.w]) { const [k, a, b] = v.split(':'); if (k === 'e' && b) add(b.replace(/([a-z])2$/, '$1'), t.building); if (k === 't') add(v.slice(2), t.building); }
    }
  }
}
const key = (s) => crypto.createHash('sha1').update(s, 'utf8').digest('hex').slice(0, 12);
const rows = [...lines].map(([text, e]) => ({ text, uses: e.uses, free: [...e.where].some((w) => FREE.has(w)), where: [...e.where].join(' ') }))
  .sort((a, b) => (b.free - a.free) || (b.uses - a.uses));
const csv = (s) => '"' + String(s).replace(/"/g, '""') + '"';
let words = 0, out = 'priority,file,text,times_in_levels,buildings\n';
rows.forEach((r, i) => { words += r.text.split(/\s+/).length; out += [i + 1, key(r.text) + '.ogg', csv(r.text), r.uses, csv(r.where)].join(',') + '\n'; });
fs.writeFileSync(path.join(root, 'docs/store/voice-script.csv'), out);
const top = rows.slice(0, 1000).reduce((a, r) => a + r.text.split(/\s+/).length, 0);
console.log(`voice-script.csv: ${rows.length} lines, ${words} words (first 1000 lines: ${top} words)`);
