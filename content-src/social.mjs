import { e, t, c, mc, level, track, building, rngFor, pick, shuffle, COLORS } from './lib.mjs';

export function social() {
  building('studio', { title: 'Art Studio', guide: 'Pip', town: 'creative', requires: ['count-1-3'], intro: "Hello! I'm Pip. In my studio we mix colours, make music and draw whatever we imagine." });
  building('museum', { title: 'Time Museum', guide: 'Professor Owl', town: 'history', requires: ['count-1-3'], intro: "Hoo hoo! Welcome to the Time Museum. Long ago, things were very different." });
  building('clinic', { title: 'Healthy Clinic', guide: 'Nurse Joy', town: 'health', requires: ['count-1-3'], intro: "Hello! I'm Nurse Joy. I help everyone stay strong, clean and happy." });

  // ---- colours & art
  const TC = track('colours', { building: 'studio', title: 'Colours', blurb: 'Name, match and mix colours', badge: 'Colour Captain' });
  const COL = ['red', 'blue', 'yellow', 'green', 'orange', 'purple', 'pink', 'brown', 'white', 'black', 'grey'];
  const THINGS = { red: ['apple', 'strawberry', 'tomato', 'rose', 'cherries', 'ladybird'], blue: ['whale', 'blueberries', 'bluecircle', 'blueheart'], yellow: ['banana', 'sun', 'lemon', 'sunflower', 'chick', 'star'], green: ['frog', 'leaf', 'tree', 'greenapple', 'cucumber', 'broccoli', 'crocodile'], orange: ['orange', 'carrot', 'pumpkin2', 'orangeheart'].filter(x => !x.endsWith('2')), purple: ['grapes', 'purpleheart', 'purplecircle'], pink: ['pig', 'cherryblossom', 'flamingo'], brown: ['bear', 'chocolate', 'potato', 'brownheart'], white: ['snowman', 'cloud', 'egg', 'whiteheart', 'milk'], black: ['blackheart', 'bat', 'night'], grey: ['elephant', 'rock', 'wolf'] };
  for (let k = 0; k < 70; k++) { const r = rngFor(`col${k}`); const cs = shuffle(r, COL).slice(0, 6); const items = [];
    cs.forEach((col, i) => { const others = COL.filter(x => x !== col);
      items.push(mc(`n${col}`, 'What colour is this?', t(col), shuffle(r, others).slice(0, 4).map(t), { show: [c(col)], tier: 1 }));
      items.push(mc(`f${col}`, `Tap the colour ${col}.`, c(col), shuffle(r, others).slice(0, 4).map(c), { tier: 1 }));
      const th = THINGS[col]; if (th && i < 4) items.push(mc(`o${col}`, `Which thing is ${col}?`, e(th[(k + i) % th.length]), shuffle(r, COL.filter(x => x !== col).flatMap(x => (THINGS[x] || []).slice(0, 2))).slice(0, 4).map(e), { tier: 2 })); });
    level(TC, { step: k % 6, band: k < 30 ? 0 : 1, title: `Colours: ${cs.slice(0, 3).join(', ')} (${k + 1})`, objective: 'Know and name colours.', learn: { say: `These colours are ${cs.slice(0, 4).join(', ')}.`, show: cs.slice(0, 4).map(c), labels: cs.slice(0, 4) }, items: items.slice(0, 14) }); }
  const MIX = [['red', 'yellow', 'orange'], ['blue', 'yellow', 'green'], ['red', 'blue', 'purple'], ['red', 'white', 'pink'], ['black', 'white', 'grey'], ['blue', 'white', 'light blue']];
  const PRIM = [['red', 'yes'], ['blue', 'yes'], ['yellow', 'yes'], ['green', 'no'], ['orange', 'no'], ['purple', 'no']];
  for (let k = 0; k < 40; k++) { const r = rngFor(`mix${k}`); const items = [];
    shuffle(r, MIX.slice(0, 5)).forEach(([a, b, res], i) => { const o = COL.filter(x => x !== res); items.push(mc(`a${i}`, `What colour do ${a} and ${b} make?`, c(res), shuffle(r, o).slice(0, 4).map(c), { show: [c(a), t('+'), c(b)], tier: 2 })); items.push(mc(`b${i}`, `${a} + ${b} = ?`, t(res), shuffle(r, o).slice(0, 4).map(t), { show: [c(a), t('+'), c(b)], tier: 2 })); });
    PRIM.forEach(([col, yes], i) => items.push(mc(`p${i}`, `Is ${col} a primary colour?`, t(yes === 'yes' ? 'Yes' : 'No'), [t(yes === 'yes' ? 'No' : 'Yes'), t('Maybe')], { show: [c(col)], tier: 2 })));
    level(TC, { step: 6 + (k % 3), band: 2, title: `Mixing colours ${k + 1}`, objective: 'Mix colours.', learn: { say: 'Red and yellow make orange. Blue and yellow make green. Red and blue make purple.', show: [c('red'), c('yellow'), c('orange')], labels: ['red + yellow = orange'] }, items: shuffle(r, items).slice(0, 12) }); }
  const TI = track('music-art', { building: 'studio', title: 'Music & art', blurb: 'Instruments, tools and loud and quiet', badge: 'Little Artist' });
  const INST = [['guitar', 'guitar'], ['piano', 'piano'], ['drum', 'drum'], ['violin', 'violin'], ['trumpet', 'trumpet'], ['saxophone', 'saxophone'], ['xylophone', 'xylophone'], ['bell', 'bell']];
  const ART = [['paintbrush', 'paint'], ['crayon', 'draw'], ['scissors', 'cut'], ['palette', 'mix colours'], ['pencil', 'write or draw'], ['book', 'read']];
  [[INST, 'Which instrument is this?', 'Instruments make music.'], [ART, 'What do we do with this?', 'Artists use different tools.']].forEach(([set, prompt, say], si) => { for (let k = 0; k < 25; k++) { const r = rngFor(`ma${si}${k}`); const sel = shuffle(r, set); const items = [];
    sel.forEach(([o, a], i) => { items.push(mc(`m${o}`, prompt, t(a), shuffle(r, set.map(x => x[1]).filter(x => x !== a)).slice(0, 4).map(t), { show: [e(o)], tier: 1 })); items.push(mc(`w${o}`, si ? `Tap the tool for "${a}".` : `Tap the ${a}.`, e(o), shuffle(r, set.map(x => x[0]).filter(x => x !== o)).slice(0, 4).map(e), { tier: 1 })); });
    level(TI, { step: si, band: 0, title: `${si ? 'Art tools' : 'Instruments'} ${k + 1}`, objective: prompt, learn: { say, show: sel.slice(0, 3).map(x => e(x[0])), labels: sel.slice(0, 3).map(x => x[1]) }, items: items.slice(0, 12) }); } });

  // ---- history
  const TH = track('history', { building: 'museum', title: 'Then and now', blurb: 'Past and present, before and after', badge: 'Time Traveller' });
  const OLD = [['oldphone', 'phone', 'phone'], ['scroll', 'letter', 'letter'], ['castle', 'house', 'house'], ['sailboat', 'ship', 'ship'], ['candle', 'lamp', 'bulb'], ['abacus', 'computer', 'computer'], ['mammoth', 'elephant', 'elephant'], ['dinosaur', 'frog', 'crocodile'], ['oldman', 'baby', 'baby'], ['hourglass', 'alarmclock', 'watch']];
  const SEQ = [[['seedling', 'tulip'], 'seed, then flower'], [['egg', 'chick', 'chicken'], 'egg, chick, hen'], [['baby', 'child', 'man', 'oldman'], 'growing up'], [['caterpillar', 'butterfly'], 'caterpillar, butterfly'], [['sunrise', 'sun', 'moon'], 'day order'], [['tadpole2', 'frog'], 'frog life'].filter(x => !x[0].includes('tadpole2')) ].filter(x => x[0]);
  for (let k = 0; k < 40; k++) { const r = rngFor(`his${k}`); const items = [];
    shuffle(r, OLD).slice(0, 6).forEach(([o, n], i) => { items.push(mc(`o${i}`, 'Which one is OLD (from long ago)?', e(o), [e(n)].concat(shuffle(r, ['phone', 'bus', 'cake']).map(e)), { tier: 1 })); items.push(mc(`n${i}`, 'Which one is NEW (from today)?', e(OLD.find(x => x[0] === o)[2]), [e(o)].concat(shuffle(r, ['castle', 'scroll', 'candle']).filter(x => x !== o).map(e)), { tier: 1 })); });
    const dino = [['dinosaur', 'long ago'], ['mammoth', 'long ago'], ['castle', 'long ago'], ['scroll', 'long ago'], ['rocket', 'today'], ['computer', 'today'], ['tv', 'today'], ['phone', 'today']];
    shuffle(r, dino).slice(0, 4).forEach(([o, a], i) => items.push(mc(`d${i}`, 'Is this from long ago or from today?', t(a), [t(a === 'today' ? 'long ago' : 'today'), t('tomorrow')], { show: [e(o)], tier: 2 })));
    level(TH, { step: k % 3, band: 1, title: `Old and new ${k + 1}`, objective: 'Tell the past from the present.', learn: { say: 'Long ago people used scrolls and candles. Today we use phones and lamps.', show: [e('scroll'), e('letter')], labels: ['old', 'new'] }, items: shuffle(r, items).slice(0, 14) }); }
  for (let k = 0; k < 40; k++) { const r = rngFor(`seq${k}`); const items = [];
    const LIFE = [['seedling', 'tulip'], ['egg', 'chick'], ['baby', 'child'], ['caterpillar', 'butterfly'], ['child', 'man'], ['man', 'oldman'], ['chick', 'chicken'], ['sunrise', 'sun'], ['sun', 'moon'], ['seedling', 'tree']];
    shuffle(r, LIFE).slice(0, 10).forEach(([a, b], i) => items.push(i % 2 ? mc(`f${i}`, 'What happens FIRST?', e(a), [e(b)].concat(shuffle(r, ['car', 'cup', 'book']).map(e)), { tier: 1, show: [] }) : mc(`g${i}`, 'What comes NEXT?', e(b), shuffle(r, ['car', 'cup', 'book', 'bell']).slice(0, 3).map(e), { show: [e(a)], tier: 2 })));
    level(TH, { step: 3 + (k % 2), band: 1, title: `Before and after ${k + 1}`, objective: 'Put things in order of time.', learn: { say: 'A baby grows into a child, and then an adult.', show: [e('baby'), e('child'), e('man')], labels: ['first', 'next', 'then'] }, items }); }

  // ---- health & safety
  const TS = track('health', { building: 'clinic', title: 'Healthy me', blurb: 'Food, washing, sleep, safety and feelings', badge: 'Health Hero' });
  const HF = [['apple', 'yes'], ['carrot', 'yes'], ['broccoli', 'yes'], ['banana', 'yes'], ['milk', 'yes'], ['salad', 'yes'], ['cucumber', 'yes'], ['cake', 'sometimes'], ['doughnut', 'sometimes'], ['candy', 'sometimes'], ['lollipop', 'sometimes'], ['icecream', 'sometimes'], ['cookie', 'sometimes'], ['fries', 'sometimes']];
  const HW = [['toothbrush', 'brush your teeth'], ['soap', 'wash your hands'], ['bath', 'have a bath'], ['bed', 'sleep'], ['shower', 'wash your body'], ['sponge', 'wash'], ['bandage', 'cover a cut'], ['thermometer', 'check for a fever'], ['stethoscope', 'listen to a heartbeat']];
  const SAFE = [['stopsign', 'stop'], ['trafficlight', 'wait for green'], ['helmet', 'wear a helmet on a bike'], ['lifebuoy', 'be safe in water'], ['fire', 'do not touch'], ['knife', 'ask a grown-up'], ['pill', 'ask a grown-up'], ['lock', 'keep safe']];
  const FEEL = [['happy', 'happy'], ['sad', 'sad'], ['angry', 'angry'], ['scared', 'scared'], ['sleepy', 'sleepy'], ['surprised', 'surprised'], ['shy', 'shy'], ['proud', 'proud'], ['cry', 'sad'], ['laugh', 'happy'], ['worried', 'worried'], ['calm', 'calm'], ['love', 'loved'], ['sick', 'sick']];
  const sets = [[HF, 'Is this a healthy food for every day?', ['yes', 'sometimes', 'no'], 'Fruit and vegetables are healthy every day. Sweets are a sometimes food.', 1], [HW, 'What is this for?', null, 'We keep clean and healthy with these.', 0], [SAFE, 'What should we do?', null, 'Stay safe near roads, water and fire.', 1], [FEEL, 'How does this face feel?', null, 'Feelings are okay. Naming them helps.', 0]];
  sets.forEach(([set, prompt, ans, say, band], si) => { for (let k = 0; k < 40; k++) { const r = rngFor(`hl${si}${k}`); const sel = shuffle(r, set).slice(0, 10); const all = [...new Set(set.map(x => x[1]))];
    const items = sel.map(([o, a], i) => mc(`h${o}${i}`, prompt, t(a), ans ? ans.filter(x => x !== a).concat(['never']).map(t) : shuffle(r, all.filter(x => x !== a)).slice(0, 4).map(t), { show: [e(o)], tier: 1 }));
    while (items.length < 9) { const j = items.length; const [o, a] = sel[j % sel.length]; items.push(mc(`w${j}${o}`, ans ? `Tap a picture that is "${a}".` : `Tap the picture for: ${a}.`, e(o), shuffle(r, set.map(x => x[0]).filter(x => x !== o && !(ans && set.find(y => y[0] === x)[1] === a))).slice(0, 4).map(e), { tier: 2 })); }
    level(TS, { step: si, band, title: `${['Healthy food', 'Staying clean', 'Staying safe', 'Feelings'][si]} ${k + 1}`, objective: prompt, learn: { say, show: sel.slice(0, 3).map(x => e(x[0])), labels: sel.slice(0, 3).map(x => ans ? (x[1] === 'yes' ? 'every day' : 'sometimes') : x[1]) }, items }); } });
  return [TC, TI, TH, TS];
}
