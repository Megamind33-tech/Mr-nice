// Browser E2E (needs Playwright + Chromium, not an npm dependency): NODE_PATH=$(npm root -g) node tests/e2e/journey.e2e.cjs
// Plays the whole Fruit Market journey in a real browser: parent gate, add child, learn, practise (incl. a wrong answer), mission (incl. a wrong order), reinforcement, mastery, home, reload persistence.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path'), os = require('os'); const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'lg-e2e-')) + '/'; const ROOT = path.join(__dirname, '..', '..');
(async () => {
  const srv = spawn('node', [path.join(ROOT, 'server', 'server.js')], { env: { ...process.env, PORT: '8099', DATA_FILE: OUT + 'db.json' } });
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('console', m => m.type() === 'error' && errs.push('console ' + m.text()));
  await p.goto('http://localhost:8099/'); await p.waitForSelector('.kids, .bubble');
  await p.screenshot({ path: OUT + '1-profiles.png' });
  // parent gate + add child
  await p.click('[data-act=openParent]');
  const q = await p.textContent('.card b'); const [a, c] = q.split('+').map(Number);
  await p.fill('#gans', String(a + c)); await p.press('#gans', 'Enter');
  await p.fill('[data-form=addchild] [name=name]', 'Ada'); await p.click('[data-form=addchild] button');
  await p.screenshot({ path: OUT + '2-parent.png' });
  await p.click('[data-act=gateBack]'); await p.click('[data-act=pick]');
  await p.waitForSelector('.map'); await p.screenshot({ path: OUT + '3-world.png' });
  await p.click('[data-act=openMarket]');
  await p.click('[data-s=learn]'); await p.waitForSelector('#fr .fruit'); await p.waitForTimeout(3500);
  await p.screenshot({ path: OUT + '4-learn.png' });
  await p.click('[data-s=practise]');
  // practise: first answer wrong deliberately to test gentle path
  let wrongDone = false, rounds = 0;
  while (rounds++ < 40) {
    if (await p.$('[data-act=submitOrder]')) break;
    await p.waitForSelector('.opt:not([disabled])');
    const n = await p.$$eval('#fr .fruit', f => f.length);
    if (!wrongDone) { const w = await p.$$eval('.opt', (o, n) => o.map(x => +x.dataset.n).find(v => v !== n), n); await p.click(`.opt[data-n="${w}"]`); await p.waitForTimeout(300); await p.screenshot({ path: OUT + '5-gentle.png' }); wrongDone = true; await p.click(`.opt[data-n="${n}"]`); }
    else await p.click(`.opt[data-n="${n}"]`);
    await p.waitForTimeout(1500);
  }
  console.log('practise rounds', rounds);
  await p.waitForSelector('[data-act=submitOrder]'); await p.screenshot({ path: OUT + '6-apply-empty.png' });
  const wants = await p.$$eval('.want', ws => ws.map(w => ({ n: parseInt(w.textContent), f: w.querySelector('use').getAttribute('href').slice(1) })));
  // first try a wrong submit (empty basket) to test gentle recovery
  await p.click('[data-act=submitOrder]'); await p.waitForTimeout(300);
  console.log('hint after wrong:', await p.textContent('#hint'));
  for (const w of wants) for (let i = 0; i < w.n; i++) await p.click(`.pile[data-f=${w.f}]`);
  await p.screenshot({ path: OUT + '7-apply-full.png' });
  await p.click('[data-act=submitOrder]'); await p.waitForTimeout(2200);
  await p.screenshot({ path: OUT + '8-master.png' });
  console.log('master text:', (await p.textContent('.scene')).replace(/\s+/g, ' ').slice(0, 300));
  // reinforcement loop: not mastered yet -> practise again, then do the order unaided
  await p.click('[data-s=practise]');
  rounds = 0;
  while (rounds++ < 40) {
    if (await p.$('[data-act=submitOrder]')) break;
    await p.waitForSelector('.opt:not([disabled])');
    const n = await p.$$eval('#fr .fruit', f => f.length); await p.click(`.opt[data-n="${n}"]`); await p.waitForTimeout(1500);
  }
  const w2 = await p.$$eval('.want', ws => ws.map(w => ({ n: parseInt(w.textContent), f: w.querySelector('use').getAttribute('href').slice(1) })));
  for (const w of w2) for (let i = 0; i < w.n; i++) await p.click(`.pile[data-f=${w.f}]`);
  await p.click('[data-act=submitOrder]'); await p.waitForTimeout(2200);
  await p.screenshot({ path: OUT + '8b-master.png' });
  console.log('master2:', (await p.textContent('.scene')).replace(/\s+/g, ' ').slice(0, 420));
  await p.click('[data-act=toHome]'); await p.waitForSelector('.room'); await p.screenshot({ path: OUT + '9-home-gallery.png' });
  await p.click('[data-r=collection]'); await p.screenshot({ path: OUT + '10-collection.png' });
  await p.click('[data-r=personal]'); await p.click('[data-act=place]'); await p.screenshot({ path: OUT + '11-personal.png' });
  // reload persistence
  await p.reload(); await p.waitForSelector('.kid'); await p.click('.kid'); await p.click('[data-act=toHome]'); await p.click('[data-r=personal]');
  console.log('placed after reload:', await p.$$eval('.roomart span', s => s.length));
  // parent report
  await p.click('[data-act=toWorld]').catch(()=>{}); 
  console.log('ERRORS', JSON.stringify(errs)); await b.close(); srv.kill();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
