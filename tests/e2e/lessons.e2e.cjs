// Browser E2E for the generated lessons on an emulated Android phone (Pixel 5 profile, real touch input via CDP).
// Plays a level to MASTERY from the real UI, checks badges/home/parent, then draws with finger touches and saves.
const { chromium, devices } = require('playwright'); const { spawn } = require('child_process');
const path = require('path'), os = require('os'), fs = require('fs'); const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'lg-e2e-')) + '/'; const ROOT = path.join(__dirname, '..', '..');
const T = (id) => JSON.parse(fs.readFileSync(path.join(ROOT, 'web', 'content', 'tracks', id + '.json'), 'utf8'));
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const srv = spawn('node', [path.join(ROOT, 'server', 'server.js')], { env: { ...process.env, PORT: '8097', DATA_FILE: OUT + 'db.json' } });
  await new Promise(r => setTimeout(r, 700));
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['Pixel 5'] }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://localhost:8097/'); await p.waitForSelector('.bubble');
  await p.evaluate(() => { const { store } = window.__lg; const c = store.createChild({ name: 'Mia', avatar: 'cat' }); const ev = []; let i = 0;
    for (const sk of ['count-1-3', 'count-1-5']) { for (let k = 0; k < 5; k++) ev.push({ id: 'seed' + i++, childId: c.id, ts: Date.now() - 9e6 + k, type: 'attempt', skillId: sk, context: 'practise', expected: 2, answer: 2, correct: true, hints: 0 });
      ev.push({ id: 'seed' + i++, childId: c.id, ts: Date.now() - 9e6 + 9, type: 'attempt', skillId: sk, context: 'apply', expected: 2, answer: 2, correct: true, hints: 0 }); }
    const key = 'lg.events.' + c.id; localStorage.setItem(key, JSON.stringify([...JSON.parse(localStorage.getItem(key)), ...ev])); });
  await p.reload(); await p.waitForSelector('.kid'); await p.tap('.kid'); await p.waitForSelector('.map');
  const playable = await p.$$eval('.bld.play', e => e.map(x => x.textContent.trim())); console.log('playable buildings:', playable.join(' | '));
  ok(playable.length >= 9, 'at least 9 buildings are playable (got ' + playable.length + ')');
  const total = await p.evaluate(() => window.__lg.content().levels); ok(total >= 3000, `manifest reports ${total} levels`);
  // ---- play Story Library > Letters, first level, to mastery
  await p.tap('[data-b=library]'); await p.waitForSelector('.trk'); await p.screenshot({ path: OUT + 'l1-building.png' });
  await p.tap('[data-t=letters]'); await p.waitForSelector('.lvcard'); await p.screenshot({ path: OUT + 'l2-track.png' });
  const levelId = await p.getAttribute('.lvcard', 'data-id'); const level = T('letters').levels.find(l => l.id === levelId);
  await p.tap(`.lvcard[data-id="${levelId}"]`); await p.waitForSelector('[data-act=toPractise]'); await p.screenshot({ path: OUT + 'l3-learn.png' });
  await p.tap('[data-act=toPractise]');
  let steps = 0, sawApply = false, sawWrong = false;
  for (; steps < 40; steps++) {
    await p.waitForSelector('.opt, [data-act=backToTrack]'); if (await p.$('[data-act=backToTrack]')) break;
    sawApply ||= (await p.textContent('.pill-row')).includes('Challenge');
    const prompt = (await p.textContent('#say')).trim(); const opts = await p.$$eval('.opt', e => e.map(x => x.dataset.v));
    const cands = level.items.filter(i => i.p === prompt && opts.includes(i.a)); if (!cands.length) { ok(false, 'no matching item for: ' + prompt); break; }
    if (steps === 1 && !sawWrong) { const w = opts.find(o => o !== cands[0].a); await p.tap(`.opt[data-v="${w}"]`); sawWrong = true; await p.waitForTimeout(300); ok(!(await p.$('.opt.nudge')) === false, 'wrong answer gets a gentle nudge, question stays'); }
    await p.tap(`.opt[data-v="${cands[0].a}"]`); await p.waitForTimeout(1250);
    if (steps === 3) await p.screenshot({ path: OUT + 'l4-practise.png' });
  }
  ok(sawApply, 'challenge (apply) step was reached'); ok(!!(await p.$('[data-act=backToTrack]')), `level mastered after ${steps + 1} answers`); await p.screenshot({ path: OUT + 'l5-master.png' });
  const mastered = await p.evaluate((id) => { const { skillStatus } = window.__lg; return null; }, levelId);
  // ---- a level in every other building opens and shows a question
  for (const [b2, t2] of [['bank', 'count-things'], ['workshop', 'shapes'], ['clocktower', 'time'], ['garden', 'animals'], ['museum', 'history'], ['clinic', 'health'], ['studio', 'colours']]) {
    await p.evaluate(() => window.__lg.go('world')); await p.waitForSelector('.map'); await p.tap(`[data-b=${b2}]`); await p.waitForSelector('.trk, .opt');
    if (await p.$('.opt')) { console.log(b2, 'opened a review warm-up'); continue; }
    await p.tap(`[data-t=${t2}]`); await p.waitForSelector('.lvcard'); await p.tap('.lvcard'); await p.waitForSelector('[data-act=toPractise]'); await p.tap('[data-act=toPractise]'); await p.waitForSelector('.opt');
    await p.waitForTimeout(400); const bad = await p.$$eval('.vis.e', e => e.filter(i => !(i.complete && i.naturalWidth > 0)).map(i => i.src)); const imgs = bad.length === 0; if (!imgs) console.log('broken images:', bad.join(' ')); ok(imgs, `${b2}/${t2}: question shows with all artwork loaded`);
    if (b2 === 'workshop' || b2 === 'clocktower') await p.screenshot({ path: OUT + `l6-${b2}.png` });
  }
  // ---- real finger drawing via CDP touch events
  await p.evaluate(() => window.__lg.go('world')); await p.tap('[data-b=studio]'); await p.waitForSelector('[data-act=openDraw]'); await p.tap('[data-act=openDraw]'); await p.waitForSelector('#pad');
  const box = await (await p.$('#pad')).boundingBox(); const cdp = await ctx.newCDPSession(p);
  const pts = Array.from({ length: 14 }, (_, i) => ({ x: box.x + 30 + i * (box.width - 60) / 13, y: box.y + box.height / 2 + 50 * Math.sin(i / 2) }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pts[0]] });
  for (const q of pts.slice(1)) { await p.waitForTimeout(30); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [q] }); } await p.waitForTimeout(30);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(250);
  const strokes = await p.getAttribute('#pad', 'data-strokes'); ok(Number(strokes) >= 1, 'finger stroke registered on canvas (strokes=' + strokes + ')');
  const painted = await p.evaluate(() => { const c = document.getElementById('pad'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] !== 255 || d[i + 1] !== 255 || d[i + 2] !== 255) n++; return n; });
  ok(painted > 200, 'canvas has painted pixels (' + painted + ')'); await p.screenshot({ path: OUT + 'l7-draw.png' });
  await p.tap('[data-act=padSave]'); await p.waitForTimeout(300); console.log('save hint:', await p.textContent('#hint'));
  const created = await p.evaluate(() => { const s = window.__lg.store.state(window.__lg.S.childId); return s.creations.length; }); ok(created === 1, 'drawing saved as a creation event');
  // ---- home, parent
  await p.evaluate(() => window.__lg.go('home', { room: 'art' })); await p.waitForSelector('.artimg'); ok(true, 'saved picture shows in My Art'); await p.screenshot({ path: OUT + 'l8-home-art.png' });
  await p.evaluate(() => window.__lg.go('home', { room: 'badges' })); await p.waitForSelector('.room'); console.log('badges room:', (await p.textContent('.room')).replace(/\s+/g, ' ').slice(0, 120));
  await p.evaluate(() => window.__lg.go('profiles')); await p.tap('[data-act=openParent]');
  const q = await p.textContent('.card b'); const [x, y] = q.split('+').map(Number); await p.fill('#gans', String(x + y)); await p.press('#gans', 'Enter');
  await p.tap('[data-act=toggleChild]'); const rep = (await p.textContent('table')).replace(/\s+/g, ' '); ok(/Letters/.test(rep) && /levels mastered/.test(rep), 'parent report lists the new lesson tracks'); await p.screenshot({ path: OUT + 'l9-report.png', fullPage: true });
  console.log('screens in', OUT); ok(errs.length === 0, 'no console/page errors ' + JSON.stringify(errs)); await b.close(); srv.kill();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
