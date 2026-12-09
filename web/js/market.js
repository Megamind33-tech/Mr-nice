// The Fruit Market journey: DISCOVER -> LEARN -> PRACTISE -> APPLY -> MASTER,
// driven by the adaptive engine. Every scored answer is recorded as evidence.
import { store, S, views, actions, go, render, later, clearTimers, $, esc, child, cstate } from './ctx.js';
import { use, plural, FRUITS } from './art.js';
import { speak, chime, confetti } from './audio.js';
import { skillById, MASTERY } from './curriculum.js';
import { skillStatus, currentSkill, chooseActivity, makeOrder, masterOutcome, trailingWrongs } from './mastery.js';
import { awardById } from './awards.js';

const JID = 'fruit-market';
let J = null; // journey session (in-memory only; durable facts live in the event log)

function say(text) { J.say = text; speak(text); const b = $('#say'); if (b) b.textContent = text; }
function setStep(step, skillId) { store.record(S.childId, { type: 'journey', journeyId: JID, step, skillId }); J.step = step; J.skillId = skillId; }

actions.openMarket = () => {
  const st = cstate(); const skill = currentSkill(st.attempts);
  J = { hints: 0, asked: 0, newAwards: [], started: Date.now() };
  if (!skill) { J.step = 'done'; J.skillId = 'count-1-10'; return go('market'); }
  const saved = st.journeys[JID];
  J.skillId = skill.id;
  J.step = !saved ? 'discover' : (saved.skillId === skill.id && saved.step !== 'master' ? saved.step : 'learn');
  enterStep();
};
function enterStep() {
  J.hints = 0; J.counted = 0; J.guided = false; J.locked = false;
  if (J.step === 'practise') J.act = chooseActivity(skillById(J.skillId), cstate().attempts);
  if (J.step === 'apply') { J.order = makeOrder(skillById(J.skillId)); J.basket = {}; J.applyHints = 0; J.msg = ''; }
  go('market');
}
const fruitBtn = (f, i, extra = '') => `<button class="fruit ${extra}" data-act="countTap" data-i="${i}" aria-label="${f}">${use(f)}<span class="num"></span></button>`;
const rowFruit = (fruit, n, extra = '') => Array.from({ length: n }, (_, i) => fruitBtn(fruit, i, extra)).join('');

function stageHtml(who, text) {
  return `<div class="stage"><svg class="char bob" viewBox="${who === 'pico' ? '0 0 120 130' : '0 0 130 130'}" aria-label="${who === 'pico' ? 'Pico the star-owl' : 'Mrs Marigold'}"><use href="#${who}"/></svg><div class="bubble" id="say">${esc(text)}</div></div>`;
}
function stars() {
  const st = skillStatus(cstate().attempts, J.skillId);
  return `<div class="stars" aria-label="${st.recentIndependent} of ${MASTERY.needCorrect} stars">${Array.from({ length: MASTERY.window }, (_, i) => `<svg class="${i < st.recentIndependent ? 'on' : ''}" viewBox="0 0 24 24"><use href="#star"/></svg>`).join('')}</div>`;
}
const top = (extra = '') => `<div class="topbar"><button class="btn soft small" data-act="toWorld">← Map</button>${extra}</div>`;

views.market = {
  html() {
    const sk = skillById(J.skillId);
    switch (J.step) {
      case 'done': return `<div class="scene">${top()}${stageHtml('pico', 'You can count all the way to 10! Look in your home for your treasures.')}<div class="row"><button class="btn teal" data-act="toHome">Go to my home 🏠</button></div></div>`;
      case 'discover': return `<div class="scene">${top()}${stageHtml('marigold', 'Oh dear! So many fruits and I can’t count them all. Can you help me?')}
        <div class="shop"><div class="awning"></div><div class="fruits">${['apple', 'pear', 'orange', 'strawberry', 'apple', 'pear'].map(f => `<span class="fruit">${use(f)}</span>`).join('')}</div></div>
        <div class="row"><button class="btn teal" data-act="step" data-s="learn">Yes, I’ll help! 👍</button></div></div>`;
      case 'learn': return `<div class="scene">${top()}${stageHtml('pico', `Watch me count! Then it’s your turn.`)}
        <div class="shop"><div class="awning"></div><div class="fruits" id="fr">${rowFruit(J.demoFruit ||= FRUITS[0], J.demoN = Math.min(sk.max, 3 + (skillById(J.skillId).max > 3 ? 2 : 0)))}</div></div>
        <div class="hint" id="hint"></div>
        <div class="row"><button class="btn soft" data-act="demo">▶ Watch again</button><button class="btn teal" data-act="step" data-s="practise">My turn! ➜</button></div></div>`;
      case 'practise': {
        const a = J.act;
        return `<div class="scene">${top(stars())}${stageHtml('pico', J.say || 'How many are there?')}
        <div class="shop"><div class="awning"></div><div class="fruits" id="fr">${rowFruit(J.fruit ||= FRUITS[Math.floor(Math.random() * 4)], a.count, J.guided ? 'guide' : '')}</div></div>
        <div class="hint" id="hint">${J.guided ? 'Tap each one to count it.' : ''}</div>
        <div class="options">${a.options.map(n => `<button class="opt" data-act="answer" data-n="${n}" aria-label="${n}">${n}</button>`).join('')}</div>
        <div class="row">${J.guided ? '' : `<button class="btn soft small" data-act="guide">👆 Count with me</button>`}${J.asked >= 10 && !J.offered ? `<button class="btn soft small" data-act="rewatch">👀 Watch Pico again</button>` : ''}</div></div>`;
      }
      case 'apply': {
        const o = J.order;
        return `<div class="scene">${top()}${stageHtml('marigold', J.say || `Please fill my basket for the customer!`)}
        <div class="shop"><div class="awning"></div>
          <div class="order" aria-label="Order">${o.map(x => `<div class="want">${x.n}${use(x.fruit)}</div>`).join('')}</div>
          <div class="crate">${[...new Set([...o.map(x => x.fruit), 'orange'].slice(0, 3))].map(f => `<button class="pile" data-act="addFruit" data-f="${f}" aria-label="Add ${f}">${use(f)}</button>`).join('')}</div>
          <div class="basket"><div class="inb" id="inb">${basketHtml()}</div>${use('basket', 'bk')}</div>
        </div>
        <div class="hint" id="hint">${esc(J.msg || '')}</div>
        <div class="row"><button class="btn soft" data-act="countBasket">👆 Count my basket</button><button class="btn teal" data-act="submitOrder">Done! ✔</button></div></div>`;
      }
      case 'master': return masterHtml();
    }
  },
  after() {
    if (J.step === 'learn') later(() => actions.demo(), 700);
    if (J.step === 'practise' && !J.say) say(J.act.support ? 'Let’s try a smaller one. How many?' : 'How many are there?');
    if (J.step === 'practise') J.said = true;
    if (J.step === 'discover') speak('Oh dear! So many fruits and I can’t count them all. Can you help me?');
    if (J.step === 'apply') speak(J.order.map(x => `${x.n} ${plural(x.fruit, x.n)}`).join(' and ') + ', please!');
  },
};

actions.step = (d) => { setStep(d.s, J.skillId); J.say = ''; J.asked = d.s === 'practise' ? 0 : J.asked; enterStep(); };
actions.rewatch = () => { J.offered = true; setStep('learn', J.skillId); J.say = ''; enterStep(); };

// ---- counting animation (learn) & guided counting (hint) --------------------
function countAll(sel, then) {
  const fruits = [...document.querySelectorAll(`${sel} .fruit`)];
  fruits.forEach(f => { f.classList.remove('counted'); f.querySelector('.num') && (f.querySelector('.num').textContent = ''); });
  fruits.forEach((f, i) => later(() => {
    f.classList.add('counted'); const n = f.querySelector('.num'); if (n) n.textContent = i + 1;
    speak(String(i + 1)); chime('ok');
    if (i === fruits.length - 1) later(() => { const h = $('#hint'); if (h) h.textContent = `That’s ${fruits.length}!`; speak(`That makes ${fruits.length}!`); then?.(); }, 800);
  }, 900 * (i + 1)));
}
actions.demo = () => countAll('#fr');
actions.countTap = (d, el) => {
  const wrap = el.closest('.fruits, .inb'); if (!wrap) return;
  if (J.step === 'practise' && !J.guided) return; // tapping fruit only counts in guided mode
  const done = wrap.querySelectorAll('.counted').length;
  if (el.classList.contains('counted')) return;
  el.classList.add('counted', 'pop'); el.querySelector('.num').textContent = done + 1; speak(String(done + 1)); chime('ok');
  const total = wrap.querySelectorAll('.fruit').length;
  if (done + 1 === total) { const h = $('#hint'); if (h) h.textContent = `That makes ${total}!`; speak(`That makes ${total}!`); }
};
actions.guide = () => { J.guided = true; J.hints = 1; render(); };

// ---- practise ----------------------------------------------------------------
actions.answer = (d, el) => {
  if (J.locked) return;
  const n = Number(d.n), a = J.act, correct = n === a.count;
  J.asked++;
  const granted = store.recordAttempt(S.childId, { skillId: J.skillId, context: 'practise', expected: a.count, answer: n, correct, hints: J.hints });
  J.newAwards.push(...granted);
  if (correct) {
    J.locked = true; el.classList.add('right'); chime('ok'); say(`Yes! ${a.count}!`);
    later(() => {
      const st = skillStatus(cstate().attempts, J.skillId);
      if (st.practiceReady) { setStep('apply', J.skillId); J.say = ''; return enterStep(); }
      J.hints = 0; J.guided = false; J.say = ''; J.act = chooseActivity(skillById(J.skillId), cstate().attempts); J.fruit = FRUITS[Math.floor(Math.random() * 4)]; J.locked = false; render();
    }, 1300);
  } else {
    // gentle: no buzzers, no "wrong" screen - offer to count together, then try again
    chime('soft'); el.classList.add('nudge'); el.disabled = true; J.hints = 1; J.guided = true;
    say('Not quite — let’s count them together!'); const h = $('#hint'); if (h) h.textContent = 'Tap each one to count it.';
    document.querySelectorAll('#fr .fruit').forEach(f => f.classList.add('guide'));
  }
};

// ---- apply (mission) ------------------------------------------------------------
const basketList = () => Object.entries(J.basket).flatMap(([f, n]) => Array(n).fill(f));
const basketHtml = () => basketList().map((f, i) => `<button class="fruit" data-act="removeFruit" data-f="${f}" aria-label="Remove ${f}">${use(f)}<span class="num"></span></button>`).join('');
const refreshBasket = () => { $('#inb').innerHTML = basketHtml(); };
actions.addFruit = (d) => { if (basketList().length >= 12) return; J.basket[d.f] = (J.basket[d.f] || 0) + 1; chime('ok'); refreshBasket(); };
actions.removeFruit = (d) => { if (J.basket[d.f]) J.basket[d.f]--; refreshBasket(); };
actions.countBasket = () => { J.applyHints = 1; const h = $('#hint'); if (h) h.textContent = 'Tap each fruit in the basket.'; document.querySelectorAll('#inb .fruit').forEach(f => f.dataset.act = 'countTap'); };
actions.submitOrder = () => {
  const want = Object.fromEntries(J.order.map(x => [x.fruit, x.n]));
  const total = J.order.reduce((n, x) => n + x.n, 0), got = basketList().length;
  const correct = Object.keys({ ...want, ...J.basket }).every(f => (want[f] || 0) === (J.basket[f] || 0));
  const granted = store.recordAttempt(S.childId, { skillId: J.skillId, context: 'apply', expected: total, answer: got, correct, hints: J.applyHints });
  J.newAwards.push(...granted);
  if (correct) { chime('win'); say('Perfect! That’s just what I needed. Thank you!'); J.locked = true; later(() => { setStep('master', J.skillId); J.step = 'master'; go('market'); }, 1600); }
  else {
    chime('soft'); J.applyHints = 1;
    const need = J.order.map(x => `${x.n} ${plural(x.fruit, x.n)}`).join(' and ');
    J.msg = `We need ${need}. Let’s count your basket together!`; say(J.msg);
    const h = $('#hint'); if (h) h.textContent = J.msg;
    document.querySelectorAll('#inb .fruit').forEach(f => f.dataset.act = 'countTap');
  }
};

// ---- master -----------------------------------------------------------------------
function masterHtml() {
  const attempts = cstate().attempts; const out = masterOutcome(attempts, J.skillId); const st = out.status;
  J.outcome = out;
  const awards = [...new Set(J.newAwards)].map(awardById).filter(Boolean);
  const list = awards.length ? `<div class="card"><h3 style="margin-top:0">New for your home</h3>${awards.map(a => `<p><b>${esc(a.title)}</b><br><small>${esc(a.meaning)}</small></p>`).join('')}</div>` : '';
  let msg, buttons;
  if (out.result === 'reinforce') {
    msg = out.via === 'guided-counting' ? 'You’re doing well! Let’s count together a bit more so it feels easy.' : 'Nearly there! A little more practice and it’ll feel easy.';
    buttons = `<button class="btn teal" data-act="step" data-s="${out.via === 'guided-counting' ? 'learn' : 'practise'}">Keep practising 💪</button><button class="btn soft" data-act="toWorld">Play later</button>`;
  } else {
    msg = `You really can do “${skillById(J.skillId).title}”! I saw it myself.`;
    buttons = (out.result === 'next-skill' ? `<button class="btn teal" data-act="nextSkill">Next challenge ➜</button>` : '') + `<button class="btn ${out.result === 'complete' ? 'teal' : 'soft'}" data-act="toHome">See my home 🏠</button>`;
  }
  return `<div class="scene">${top()}${stageHtml('pico', msg)}
    <div class="card"><b>${esc(skillById(J.skillId).title)}</b> — ${st.mastered ? 'mastered ✔' : 'growing'}<br>
    Stars: ${st.recentIndependent} of the last ${MASTERY.window} answers were done all by yourself.</div>${list}
    <div class="row">${buttons}</div></div>`;
}
actions.nextSkill = () => { const sk = currentSkill(cstate().attempts); J.skillId = sk.id; J.newAwards = []; setStep('learn', sk.id); J.say = ''; enterStep(); };
const origAfter = views.market.after;
views.market.after = function () {
  origAfter.call(this);
  if (J.step === 'master') { speak(document.querySelector('#say')?.textContent || ''); if (J.outcome?.status.mastered) { confetti(); chime('win'); } }
};
actions.toWorld = () => go('world');
actions.toHome = () => go('home', { room: 'gallery' });
