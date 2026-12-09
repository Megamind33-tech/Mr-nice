// Browser E2E for Phase 4 (Playwright): seeds a child whose skills were mastered 2 days ago, then checks the warm-up review, Good Memory trophy, scattered layout and parent report.
const { chromium } = require('playwright'); const { spawn } = require('child_process');
const path = require('path'), os = require('os'), fs = require('fs'); const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'lg-e2e-')) + '/'; const ROOT = path.join(__dirname, '..', '..');
(async () => {
  const srv = spawn('node', [path.join(ROOT, 'server', 'server.js')], { env: { ...process.env, PORT: '8098', DATA_FILE: OUT + 'db2.json' } });
  await new Promise(r => setTimeout(r, 700));
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 800 } })).newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://localhost:8098/'); await p.waitForSelector('.bubble');
  // seed: skills 1-3 and 1-5 mastered 2 days ago; 3 unaided practise answers on 1-10 just now
  const kid = await p.evaluate(() => {
    const { store } = window.__lg; const c = store.createChild({ name: 'Zed', avatar: 'fox' });
    const T = Date.now() - 2 * 86400000, ev = []; let i = 0;
    const att = (skillId, context, ts, expected = 3) => ({ id: 'seed' + (i++), childId: c.id, ts, type: 'attempt', skillId, context, expected, answer: expected, correct: true, hints: 0 });
    for (const sk of ['count-1-3', 'count-1-5']) { for (let k = 0; k < 5; k++) ev.push(att(sk, 'practise', T + k * 1000)); ev.push(att(sk, 'apply', T + 6000)); }
    [4, 6, 7].forEach((n, k) => ev.push(att('count-1-10', 'practise', Date.now() - 5000 + k, n)));
    const key = 'lg.events.' + c.id; localStorage.setItem(key, JSON.stringify([...JSON.parse(localStorage.getItem(key)), ...ev])); return c.id;
  });
  await p.reload(); await p.waitForSelector('.kid'); await p.click('.kid'); await p.waitForSelector('.map');
  const unlocked = await p.$$eval('.town:not(.locked) h3', h => h.map(x => x.textContent)); console.log('unlocked towns:', unlocked.join(', '));
  await p.click('[data-act=openMarket]'); await p.waitForSelector('.pill');
  console.log('step header:', await p.textContent('.pill')); await p.screenshot({ path: OUT + 'r1-review.png' });
  for (let q = 0; q < 3; q++) { await p.waitForSelector('.opt:not([disabled])'); const n = await p.$$eval('#fr .fruit', f => f.length); await p.click(`.opt[data-n="${n}"]`); await p.waitForTimeout(1400); }
  console.log('review done text:', (await p.textContent('.bubble')).trim()); await p.screenshot({ path: OUT + 'r2-reviewdone.png' });
  console.log('awards text:', (await p.textContent('.scene')).includes('Good Memory Trophy'));
  await p.click('[data-act=afterReview]'); await p.waitForSelector('[data-s=learn]'); await p.click('[data-s=learn]'); await p.waitForSelector('[data-s=practise]'); await p.click('[data-s=practise]');
  await p.waitForSelector('.options'); console.log('layout scatter?', await p.$('.fruits.scatter') !== null);
  await p.screenshot({ path: OUT + 'r3-scatter.png' });
  // scatter: all fruit visible & non-overlapping count correct
  const n = await p.$$eval('#fr .fruit', f => f.length); console.log('fruit count in scatter:', n);
  // parent report
  await p.evaluate(() => window.__lg.go('profiles')); await p.click('[data-act=openParent]');
  const q = await p.textContent('.card b'); const [x, y] = q.split('+').map(Number); await p.fill('#gans', String(x + y)); await p.press('#gans', 'Enter');
  await p.click('[data-act=toggleChild]'); await p.screenshot({ path: OUT + 'r4-report.png', fullPage: true });
  console.log((await p.textContent('table')).replace(/\s+/g, ' ').slice(0, 520));
  console.log('ERRORS', JSON.stringify(errs)); await b.close(); srv.kill();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
