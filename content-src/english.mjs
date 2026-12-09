import { EMOJI, e, t, c, mc, from, level, track, building, rngFor, pick, shuffle, plural } from './lib.mjs';

const WORDS = ['ant','apple','alligator','bat','bee','bed','book','bus','ball','banana','cat','car','cow','cup','cake','cap','dog','duck','drum','door','doughnut','egg','elephant','ear','eye','fish','frog','fox','fire','flag','goat','gift','grapes','guitar','hat','hen','horse','house','heart','hippo','igloo','iguana','jam','jar','jellyfish','jeans','key','kite','kiwi','koala','lion','leaf','lamp','lemon','lock','moon','mouse','monkey','milk','map','nest','nose','net','owl','orange','octopus','pig','pen','pizza','pear','queen','rabbit','rain','ring','rocket','rose','sun','sock','star','snake','seal','tree','tiger','train','tent','tooth','umbrella','van','violin','volcano','watch','whale','wolf','worm2','fox','box','yoyo','zebra','zipper'].filter(w => !w.endsWith('2'));
WORDS.splice(0, WORDS.length, ...new Set(WORDS.filter(w => EMOJI[w])));
const first = (w) => w[0], last = (w) => w[w.length - 1];
const LET = 'abcdefghijklmnopqrstuvwxyz'.split('');
const up = (s) => s.toUpperCase();
const SIGHT = ['the','and','a','to','is','in','it','you','I','we','my','me','see','go','up','no','can','look','like','at','on','he','she','am','are','was','said','for','of','do','has','have','they','this','that','with','come','play','here','what','not'];
const RHY = [['cat','hat','bat','rat','mat'],['dog','log','frog','fog','jog'],['bee','tree','key','knee'],['sun','bun','run','fun'],['bed','red','head','shed'],['pen','hen','ten','men','den'],['pig','wig','dig','big'],['cake','lake','snake','rake'],['bus','plus'],['star','car','jar','far'],['moon','spoon','balloon'],['ring','king','wing','sing'],['boat','coat','goat'],['mouse','house'],['fish','dish','wish'],['cup','pup','up'],['rain','train','chain','plane'],['ball','tall','wall','fall'],['tent','bent','went'],['light','night','kite','bite']];
const RHY_E = { cat:'cat', hat:'tophat', frog:'frog', dog:'dog', bee:'bee', tree:'tree', key:'key', sun:'sun', bun:'bread', bed:'bed', pen:'pen', hen:'chicken', pig:'pig', cake:'cake', snake:'snake', bus:'bus', star:'star', car:'car', jar:'jar', moon:'moon', spoon:'spoon', balloon:'balloon', ring:'ring', king:'crown2', boat:'sailboat', coat:'coat', goat:'goat', mouse:'mouse', house:'house', fish:'fish', cup:'cup', train:'train', plane:'plane', ball:'football', wall:'castle', tent:'tent', kite:'kite', rain:'raincloud', light:'bulb', night:'night', rat:'mouse', bat:'bat', log:'wood', wing:'eagle', bell:'bell' };
const OPP = [['hot','cold','fire','snowflake'],['big','small','elephant','mouse'],['up','down','rocket','anchor'],['day','night','sun','moon'],['happy','sad','happy','sad'],['wet','dry','drop','desert'],['fast','slow','rocket','snail'],['tall','short','giraffe','dog'],['full','empty','cup','bucket'],['old','new','oldman','baby'],['open','closed','door','lock'],['loud','quiet','trumpet','zzz'],['heavy','light','anchor','feather'],['long','short','snake','ant']];

export function english() {
  building('library', { title: 'Story Library', guide: 'Wren', town: 'english', requires: ['count-1-3'], intro: "Shh… welcome to the Story Library! I'm Wren. Letters make words, and words make stories." });
  const W = (w) => e(w);

  // letters: windows of 4 letters x 4 tasks x 3 phrasings
  const TL = track('letters', { building: 'library', title: 'Letters', blurb: 'Capital and small letters', badge: 'Letter Learner' });
  const TASKS = [['capital', (L, p) => [`Tap the capital letter ${up(L)}.`, `Find ${up(L)}.`, `Which one is the capital ${up(L)}?`][p], (L) => t(up(L)), (x) => t(up(x)), () => []], ['small', (L, p) => [`Tap the small letter ${L}.`, `Find ${L}.`, `Which one is the small ${L}?`][p], (L) => t(L), (x) => t(x), () => []], ['up-to-low', (L, p) => [`Which small letter goes with ${up(L)}?`, `Match ${up(L)} to its small letter.`, `${up(L)} has a small letter. Which is it?`][p], (L) => t(L), (x) => t(x), (L) => [t(up(L))]], ['low-to-up', (L, p) => [`Which capital letter goes with ${L}?`, `Match ${L} to its capital letter.`, `${L} has a capital letter. Which is it?`][p], (L) => t(up(L)), (x) => t(up(x)), (L) => [t(L)]]];
  for (let li = 0; li < 26; li++) TASKS.forEach(([tn, qf, af, df, sf], ti) => { const win = [0, 1, 2, 3].map(i => LET[(li + i) % 26]); const r = rngFor(`let${li}${tn}`); const items = [];
    win.forEach(L => { for (let p = 0; p < 3; p++) items.push(mc(`${tn}${L}${p}`, qf(L, p), af(L), shuffle(r, LET.filter(x => x !== L)).slice(0, 4).map(df), { show: sf(L), tier: ti > 1 ? 2 : 1 })); });
    level(TL, { step: li, band: li < 8 ? 0 : 1, title: `Letters ${win.map(up).join(' ')}: ${['capitals', 'small letters', 'capital to small', 'small to capital'][ti]}`, objective: 'Know capital and small letters.', learn: { say: `Look at the letters ${win.map(L => up(L) + ' ' + L).join(', ')}.`, show: win.map(L => t(up(L) + L)), labels: win.map(up) }, items }); });

  // first sounds: random word sets, two questions per word
  const TS = track('sounds', { building: 'library', title: 'First sounds', blurb: 'What sound does it start with?', badge: 'Sound Seeker' });
  for (let k = 0; k < 140; k++) { const r = rngFor(`snd${k}`); const sel = shuffle(r, WORDS).slice(0, 6); const items = [];
    sel.forEach(w => { const L = first(w); items.push(mc(`s${w}`, 'What letter does this start with?', t(L), shuffle(r, LET.filter(x => x !== L)).slice(0, 4).map(t), { show: [W(w)], tier: 1 }));
      items.push(mc(`p${w}`, `Which one starts with the sound "${L}"?`, W(w), shuffle(r, WORDS.filter(x => first(x) !== L)).slice(0, 4).map(W), { tier: 2 })); });
    level(TS, { step: Math.floor(k / 28), band: k < 50 ? 0 : k < 100 ? 1 : 2, title: `First sounds ${k + 1}`, objective: 'Hear the first sound in a word.', learn: { say: `Words start with sounds. ${sel[0]} starts with "${first(sel[0])}".`, show: sel.slice(0, 3).map(W), labels: sel.slice(0, 3).map(w => `${w}: ${first(w)}`) }, items }); }
  // ending sounds
  for (let k = 0; k < 60; k++) { const r = rngFor(`end${k}`); const sel = shuffle(r, WORDS.filter(w => w.length > 2)).slice(0, 10);
    level(TS, { step: 30 + (k % 6), band: 2, title: `Last sounds ${k + 1}`, objective: 'Find the letter a word ends with.', learn: { say: 'Words have a first sound and a last sound.', show: [W('cat'), t('t')], labels: ['cat ends with t'] },
      items: sel.map(w => mc(`e${w}`, 'What letter does this end with?', t(last(w)), shuffle(r, LET.filter(x => x !== last(w))).slice(0, 4).map(t), { show: [W(w)], tier: 2 })) }); }

  // reading picture words
  const TR = track('reading', { building: 'library', title: 'Reading words', blurb: 'Match words and pictures', badge: 'Word Reader' });
  const short = WORDS.filter(w => w.length <= 6);
  for (let k = 0; k < 160; k++) { const r = rngFor(`rd${k}`); const len = 3 + (k % 4); const pool = short.filter(w => Math.abs(w.length - len) <= 1); const sel = shuffle(r, pool).slice(0, 10);
    const mode = k % 2;
    level(TR, { step: k % 4, band: 0 + (len > 4 ? 1 : 0) + (len > 5 ? 1 : 0), title: `${mode ? 'Picture to word' : 'Word to picture'} ${k + 1}`, objective: 'Read simple words.', learn: { say: 'Words are made of letters. Let us read them.', show: sel.slice(0, 3).map(W), labels: sel.slice(0, 3) },
      items: sel.map(w => mode ? mc(`w${w}`, 'Which word names this picture?', t(w), shuffle(r, pool.filter(x => x !== w)).slice(0, 4).map(t), { show: [W(w)], tier: 1 }) : mc(`p${w}`, `Tap the picture of "${w}".`, W(w), shuffle(r, pool.filter(x => x !== w)).slice(0, 4).map(W), { tier: 1 })) }); }
  // sight words
  for (let s = 0; s < SIGHT.length; s++) for (let k = 0; k < 3; k++) { const r = rngFor(`sw${s}${k}`); const grp = Array.from({ length: 5 }, (_, i) => SIGHT[(s + i) % SIGHT.length]); const items = [];
    grp.forEach(w => { items.push(mc(`f${w}`, `Find the word "${w}".`, t(w), shuffle(r, SIGHT.filter(x => x !== w)).slice(0, 4).map(t), { tier: 1 })); items.push(mc(`g${w}`, 'Which word is this?', t(w), shuffle(r, SIGHT.filter(x => x !== w)).slice(0, 4).map(t), { show: [t(w)], tier: 2 })); });
    level(TR, { step: 10 + Math.floor(s / 5), band: 1 + (s > 20 ? 1 : 0), title: `Sight words: ${grp.slice(0, 3).join(', ')} (${k + 1})`, objective: 'Know common words by sight.', learn: { say: `Words we see a lot: ${grp.join(', ')}.`, show: grp.map(t), labels: grp }, items }); }
  // rhyming
  const TY = track('rhymes', { building: 'library', title: 'Rhymes', blurb: 'Words that sound the same at the end', badge: 'Rhyme Time' });
  const RW = RHY.map(g => g.filter(w => RHY_E[w])).filter(g => g.length >= 3);
  for (let k = 0; k < 80; k++) { const r = rngFor(`rh${k}`); const items = []; const groups = shuffle(r, RW).slice(0, 6);
    groups.forEach((g, gi) => { const [a, b] = shuffle(r, g); const out = shuffle(r, RW.filter(x => x !== g).flat()).slice(0, 3);
      items.push(mc(`r${a}${gi}`, `Which word rhymes with ${a}?`, W(RHY_E[b]), out.map(x => W(RHY_E[x])), { show: [W(RHY_E[a])], tier: 1 }));
      items.push(mc(`t${b}${gi}`, `Which word rhymes with "${b}"?`, t(a), out.map(t), { tier: 2 })); });
    level(TY, { step: k % 5, band: 1 + (k > 40 ? 1 : 0), title: `Rhyme time ${k + 1}`, objective: 'Find words that rhyme.', learn: { say: 'Cat and hat rhyme. They sound the same at the end.', show: [W('cat'), W('tophat')], labels: ['cat', 'hat'] }, items }); }
  // opposites
  const TO = track('opposites', { building: 'library', title: 'Opposites', blurb: 'Hot and cold, big and small', badge: 'Opposite Expert' });
  for (let k = 0; k < 40; k++) { const r = rngFor(`op${k}`); const sel = shuffle(r, OPP).slice(0, 8); const items = [];
    sel.forEach(([a, b], i) => { const o = shuffle(r, OPP.flatMap(x => [x[0], x[1]]).filter(x => x !== a && x !== b)).slice(0, 4).map(t);
      items.push(mc(`a${a}`, `What is the opposite of "${a}"?`, t(b), o, { tier: 1 })); items.push(mc(`b${b}`, `What is the opposite of "${b}"?`, t(a), o, { tier: 2 })); });
    level(TO, { step: k % 4, band: 1, title: `Opposites ${k + 1}`, objective: 'Know opposite words.', learn: { say: 'Opposites are as different as can be: hot and cold.', show: [e('fire'), e('snowflake')], labels: ['hot', 'cold'] }, items: items.slice(0, 14) }); }
  // plurals and counting nouns
  const TP = track('word-play', { building: 'library', title: 'Word play', blurb: 'Singular, plural and categories', badge: 'Word Wizard' });
  const ANIM = ['dog','cat','cow','pig','duck','frog','bee','horse','sheep','bird','fish','lion','tiger','zebra'], FOOD = ['apple','banana','pear','carrot','cookie','cake','pizza','bread','cheese','grapes','orange'], VEH = ['car','bus','train','plane','bicycle','ship','rocket','truck','tractor'], CLO = ['coat','sock','shoe','cap','dress','scarf','gloves','jeans','tshirt'];
  const CATS = [['an animal', ANIM], ['food', FOOD], ['a vehicle', VEH], ['clothing', CLO]];
  for (let k = 0; k < 60; k++) { const r = rngFor(`cat${k}`); const items = [];
    for (let i = 0; i < 20; i++) { const [nmz, pl] = CATS[(i + k) % 4]; const x = pick(r, pl); const ot = shuffle(r, CATS.filter(c => c[0] !== nmz).flatMap(c => c[1])).slice(0, 4);
      items.push(i % 2 ? mc(`z${i}${x}`, `Which of these is ${nmz === 'food' || nmz === 'clothing' ? nmz : nmz}?`, W(x), ot.map(W), { tier: 1 }) : mc(`y${i}${x}`, 'What kind of thing is this?', t(nmz === 'food' ? 'food' : nmz === 'clothing' ? 'clothing' : nmz === 'an animal' ? 'an animal' : 'a vehicle'), CATS.filter(c => c[0] !== nmz).map(c => t(c[0])), { show: [W(x)], tier: 1 })); }
    level(TP, { step: k % 3, band: 0 + (k > 20 ? 1 : 0), title: `Sorting words ${k + 1}`, objective: 'Sort things into groups: animals, food, vehicles, clothes.', learn: { say: 'We can sort things into groups.', show: [W('dog'), W('apple'), W('car'), W('coat')], labels: ['animal', 'food', 'vehicle', 'clothes'] }, items }); }
  return [TL, TS, TR, TY, TO, TP];
}
