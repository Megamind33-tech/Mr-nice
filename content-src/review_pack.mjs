// Builds docs/store/teacher-review.html: everything a teacher needs to review the curriculum on paper or screen.
// All hand-written lessons in full, plus 2 sample levels from every step of every generated track.
// Run after build.mjs:  node content-src/review_pack.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = path.join(root, 'godot/content');
const M = JSON.parse(fs.readFileSync(path.join(C, 'manifest.json')));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const img = new Map();
const vis = (v) => {
  const [k, a, b] = v.split(':');
  if (k === 'e') { if (!img.has(a)) img.set(a, fs.readFileSync(path.join(C, 'emoji', a + '.png')).toString('base64')); return `<span class="pic"><img class="i${a}" alt="${esc(b)}"><small>${esc(b)}</small></span>`; }
  if (k === 'c') return `<span class="sw" style="background:${esc(a)}"></span><small>${esc(a)}</small>`;
  if (k === 's') return `<small>[${esc(a)}${b ? ' ' + esc(b) : ''}]</small>`;
  if (k === 'k') return `<small>[clock ${a}:${String(b).padStart(2, '0')}]</small>`;
  return `<b>${esc(v.slice(2))}</b>`;
};
const level = (l, tr) => `<section class="lv"><h3>${l.hand ? '<span class="hand">HAND-WRITTEN</span> ' : ''}${esc(l.title)} <small>· ${esc(tr.title)} · ${M.bands[l.band]} · ${esc(l.id)}</small></h3>
<p class="say">Guide says: “${esc(l.learn.say)}”</p>
<table><tr><th>#</th><th>Question (read aloud)</th><th>Shown</th><th>Correct ✔</th><th>Wrong choices</th><th>OK?</th><th>Change / comment</th></tr>
${l.items.map((it, n) => `<tr><td>${n + 1}</td><td>${esc(it.p)}</td><td>${(it.s || []).map(vis).join(' ')}</td><td class="ok">${vis(it.a)}</td><td>${it.w.map(vis).join(' ')}</td><td class="box">☐</td><td class="box"></td></tr>`).join('\n')}
</table></section>`;
let hand = '', gen = '', nh = 0, ng = 0;
for (const t of M.tracks) {
  const tr = JSON.parse(fs.readFileSync(path.join(C, 'tracks', t.id + '.json')));
  for (const l of tr.levels.filter((l) => l.hand)) { hand += level(l, tr); nh++; }
  const bystep = new Map();
  for (const l of tr.levels.filter((l) => !l.hand)) { const a = bystep.get(l.step) || []; if (a.length < 2) { a.push(l); bystep.set(l.step, a); } }
  for (const a of bystep.values()) for (const l of a) { gen += level(l, tr); ng++; }
}
const css = [...img].map(([h, b]) => `.i${h}{content:url(data:image/png;base64,${b})}`).join('\n');
const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Little Genius - teacher review pack</title><style>
body{font-family:system-ui,sans-serif;color:#2b2140;margin:1.5rem}h1{color:#1f7a75}h3{margin:1.4rem 0 .3rem}h3 small{font-weight:400;color:#777}
table{border-collapse:collapse;width:100%;font-size:14px}td,th{border:1px solid #ccc;padding:4px 6px;vertical-align:middle;text-align:left}
.ok{background:#e7f7ef}.box{min-width:60px}.say{font-style:italic;margin:.2rem 0}.hand{background:#ffe9a8;padding:1px 6px;border-radius:4px;font-size:12px}
.pic{display:inline-flex;flex-direction:column;align-items:center;margin:0 3px}.pic img{width:44px;height:44px}.pic small{font-size:10px;color:#666}
.sw{display:inline-block;width:22px;height:22px;border-radius:50%;border:1px solid #888;vertical-align:middle;margin-right:3px}
.lv{page-break-inside:avoid}@media print{body{margin:.5cm}}
${css}</style></head><body>
<h1>Little Genius — curriculum review pack</h1>
<p>For an early-years teacher reviewing the content before release. Ages: ${M.bands.join(', ')}. Total: ${M.levels} levels, ${M.questions} questions.</p>
<p><b>Please check:</b> is each question correct and unambiguous for the age? Are the wrong choices clearly wrong? Is the language natural (British/International English)? Is anything inappropriate, scary or culturally insensitive? Tick “OK?” or write the change.</p>
<p>Part 1: all ${nh} hand-written lessons in full. Part 2: ${ng} sample generated levels (2 from each step of each topic; other levels in the same step follow the same pattern with different pictures/numbers).</p>
<h2>Part 1 — Hand-written lessons</h2>${hand}<h2>Part 2 — Samples of generated levels</h2>${gen}</body></html>`;
fs.writeFileSync(path.join(root, 'docs/store/teacher-review.html'), html);
console.log(`teacher-review.html: ${nh} hand-written + ${ng} sample levels, ${img.size} pictures, ${(html.length / 1e6).toFixed(1)} MB`);
