import { e, t, c, sh, clock, mc, from, COLORS, level, track, building, rngFor, pick, shuffle, plural, aOrAn } from './lib.mjs';

export const OBJ = ['apple', 'banana', 'strawberry', 'orange', 'pear', 'cherries', 'carrot', 'cupcake', 'cookie', 'fish', 'duck', 'bee', 'butterfly', 'ladybird', 'frog', 'star', 'heart', 'balloon', 'car', 'bus', 'kite', 'football', 'tulip', 'sunflower', 'tree', 'drop', 'snowflake', 'bird', 'cat', 'dog', 'rabbit', 'mouse', 'pig', 'cow', 'rocket', 'gift', 'candle', 'bell', 'key', 'coin'];
const nums = (n, lo = 0, hi = 30) => { const o = []; for (const d of [1, -1, 2, -2, 3, -3]) if (n + d >= lo && n + d <= hi) o.push(t(String(n + d))); return o; };
const band = (max) => (max <= 5 ? 0 : max <= 10 ? 1 : 2);
const numWord = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const many = (name, n) => Array.from({ length: n }, () => e(name));

export function maths() {
  building('bank', { title: 'Number Bank', guide: 'Penny', town: 'maths', requires: ['count-1-3'], intro: "Welcome to the Number Bank! I'm Penny. Numbers are my favourite things to look after." });
  building('workshop', { title: 'Shape Workshop', guide: 'Sam', town: 'maths', requires: ['count-1-3'], intro: "Hello, I'm Sam! In my workshop we build with shapes, patterns and measuring." });
  building('clocktower', { title: 'Clock Tower', guide: 'Tick', town: 'maths', requires: ['count-1-5'], intro: "Tick-tock! I'm Tick, keeper of the Clock Tower. Shall we learn about time?" });

  // ---------- counting more things (steps = number ranges; siblings = different objects)
  const T1 = track('count-things', { building: 'bank', title: 'Counting things', blurb: 'Count ducks, cars, stars and more', badge: 'Counting Star' });
  const ranges = [[1, 3], [2, 5], [3, 6], [4, 8], [5, 10], [7, 12], [9, 14], [11, 16], [13, 18], [15, 20]];
  ranges.forEach(([lo, hi], step) => OBJ.forEach(o => {
    const items = [];
    for (let n = lo; n <= hi; n++) for (const [vi, ph] of [['a', 'How many {x} are there?'], ['b', 'Count the {x}. How many?'], ['c', 'Tap the number of {x}.']]) {
      if (items.length >= 14) break;
      items.push(mc(`n${n}${vi}`, ph.replace('{x}', plural(o)), t(String(n)), nums(n, 0, hi + 3), { show: many(o, n), tier: n >= hi - 1 ? 2 : 1 }));
    }
    level(T1, { step, band: band(hi), title: `Counting ${plural(o)} to ${hi}`, objective: `Count up to ${hi} ${plural(o)}.`,
      learn: { say: `Let's count ${plural(o)}! Touch each one and say its number.`, show: many(o, Math.min(hi, 5)).map((x) => x), labels: Array.from({ length: Math.min(hi, 5) }, (_, i) => String(i + 1)) }, items });
  }));

  // ---------- numerals 0-100: five different tasks, sliding windows
  const T2 = track('numerals', { building: 'bank', title: 'Numbers and order', blurb: 'Know numbers, what comes next and which is bigger', badge: 'Number Detective' });
  const tapWin = (lo, hi, step, kind) => {
    const items = [];
    const pool = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
    for (const n of pool) {
      const w = from(pool.map(String), String(n), `tap${kind}${lo}${n}`, 4).map(t);
      if (kind === 'tap') items.push(mc(`t${n}`, `Tap the number ${n}.`, t(String(n)), w, { tier: 1 }));
      if (kind === 'next') items.push(mc(`x${n}`, `What comes after ${n}?`, t(String(n + 1)), [t(String(n - 1)), t(String(n + 2)), ...w], { tier: 1, show: [t(String(n))] }));
      if (kind === 'before') items.push(mc(`b${n}`, `What comes before ${n}?`, t(String(n - 1)), [t(String(n + 1)), t(String(n - 2)), ...w], { tier: 1, show: [t(String(n))] }));
      if (kind === 'big') { const m = n === hi ? n - 3 : n + 3; items.push(mc(`g${n}`, 'Which number is bigger?', t(String(Math.max(n, m))), [t(String(Math.min(n, m))), ...w], { tier: 1, show: [] })); }
      if (kind === 'small') { const m = n === hi ? n - 3 : n + 3; items.push(mc(`s${n}`, 'Which number is smaller?', t(String(Math.min(n, m))), [t(String(Math.max(n, m))), ...w], { tier: 1 })); }
      if (kind === 'word' && n <= 20) items.push(mc(`w${n}`, `Which number is "${numWord[n]}"?`, t(String(n)), w, { tier: 2 }));
    }
    return items;
  };
  const kinds = [['tap', 'Find the number', 'Tap the number you hear.'], ['next', 'What comes next?', 'Say what comes after.'], ['before', 'What comes before?', 'Say what comes before.'], ['big', 'Bigger number', 'Find the bigger number.'], ['small', 'Smaller number', 'Find the smaller number.']];
  let step = 0;
  for (let lo = 0; lo <= 91; lo += 1) {
    const hi = lo + 9;
    for (const [kind, name, obj] of kinds) {
      level(T2, { step: Math.floor(lo / 2), band: band(hi), title: `${name}: ${lo} to ${hi}`, objective: `${obj} (${lo} to ${hi})`,
        learn: { say: `Look at these numbers: ${Array.from({ length: 5 }, (_, i) => lo + i).join(', ')}.`, show: Array.from({ length: 5 }, (_, i) => t(String(lo + i))), labels: Array.from({ length: 5 }, (_, i) => String(lo + i)) },
        items: tapWin(lo, hi, 1, kind) });
    }
    if (hi <= 20) level(T2, { step: Math.floor(lo / 2), band: band(hi), title: `Number words: ${lo} to ${hi}`, objective: 'Match number words to numerals.',
      learn: { say: `This is how we say them: ${Array.from({ length: 5 }, (_, i) => numWord[lo + i]).join(', ')}.`, show: Array.from({ length: 5 }, (_, i) => t(String(lo + i))), labels: Array.from({ length: 5 }, (_, i) => numWord[lo + i]) }, items: tapWin(lo, hi, 1, 'word') });
  }

  // ---------- addition & subtraction with pictures
  const T3 = track('adding', { building: 'bank', title: 'Adding', blurb: 'Put groups together', badge: 'Adding Ace' });
  const T4 = track('taking-away', { building: 'bank', title: 'Taking away', blurb: 'Take some away', badge: 'Subtraction Hero' });
  for (let S = 2; S <= 20; S++) OBJ.slice(0, 14).forEach(o => {
    const items = [];
    for (let a = 1; a < S; a++) { const b = S - a; items.push(mc(`p${a}`, `${a} ${plural(o)} and ${b} more. How many altogether?`, t(String(S)), nums(S, 0, 22), { show: [...many(o, a), t('+'), ...many(o, b)], tier: a >= 3 ? 2 : 1 })); if (items.length >= 12) break; }
    for (let j = 1; items.length < 9; j++) { const o2 = OBJ[(OBJ.indexOf(o) + j) % OBJ.length], a = 1 + (j % (S - 1)), b = S - a; items.push(mc(`q${j}`, `Add them up: how many ${plural(o2)} in all?`, t(String(S)), nums(S, 0, 22), { show: [...many(o2, a), t('+'), ...many(o2, b)], tier: 1 })); }
    level(T3, { step: S - 2, band: band(S), title: `Add to make ${S}: ${plural(o)}`, objective: `Add two groups to make ${S}.`, learn: { say: `${Math.ceil(S / 2)} and ${Math.floor(S / 2)} more make ${S}.`, show: [...many(o, Math.min(5, Math.ceil(S / 2))), t('+'), ...many(o, Math.min(4, Math.floor(S / 2)))], labels: [] }, items });
  });
  for (let S = 2; S <= 20; S++) OBJ.slice(0, 14).forEach(o => {
    const items = [];
    for (let k = 1; k < S; k++) { const left = S - k; items.push(mc(`m${k}`, `${S} ${plural(o)}. Take away ${k}. How many are left?`, t(String(left)), nums(left, 0, 22), { show: many(o, S), tier: k >= 3 ? 2 : 1 })); if (items.length >= 12) break; }
    for (let j = 1; items.length < 9; j++) { const o2 = OBJ[(OBJ.indexOf(o) + j) % OBJ.length], k = 1 + (j % (S - 1)); items.push(mc(`r${j}`, `${S} ${plural(o2)}. Take away ${k}. How many are left?`, t(String(S - k)), nums(S - k, 0, 22), { show: many(o2, S), tier: 1 })); }
    level(T4, { step: S - 2, band: band(S), title: `Take away from ${S}: ${plural(o)}`, objective: `Take away from ${S}.`, learn: { say: `We start with ${S}. When we take some away, fewer are left.`, show: many(o, Math.min(S, 6)), labels: [] }, items });
  });
  // number sentences and bonds (numbers only)
  for (let S = 8; S <= 20; S++) {
    const it = []; for (let a = 0; a <= S && it.length < 12; a++) it.push(mc(`s${a}`, `${a} + ? = ${S}`, t(String(S - a)), nums(S - a, 0, 22), { tier: a > 2 ? 2 : 1, show: [t(`${a} + ? = ${S}`)] }));
    level(T3, { step: 30 + S, band: band(S), title: `Number bonds to ${S}`, objective: `Know the pairs that make ${S}.`, learn: { say: `Pairs that make ${S}: ${[0, 1, 2].map(a => `${a} and ${S - a}`).join(', ')}.`, show: [0, 1, 2].map(a => t(`${a}+${S - a}`)), labels: [] }, items: it });
    const it2 = []; for (let a = 0; a <= S && it2.length < 12; a++) it2.push(mc(`d${a}`, `${S} - ${a} = ?`, t(String(S - a)), nums(S - a, 0, 22), { show: [t(`${S} - ${a}`)], tier: a > 2 ? 2 : 1 }));
    level(T4, { step: 30 + S, band: band(S), title: `Subtract from ${S}`, objective: `Take away from ${S} with numbers.`, learn: { say: `${S} take away 1 is ${S - 1}.`, show: [t(`${S}-1`), t(String(S - 1))], labels: [] }, items: it2 });
  }
  // skip counting
  const T5 = track('skip-counting', { building: 'bank', title: 'Counting in steps', blurb: 'Count in 2s, 5s and 10s', badge: 'Step Counter' });
  [[2, 30], [5, 60], [10, 100]].forEach(([by, mx], i) => { for (let start = by; start + by * 4 <= mx; start += by) {
    const seq = Array.from({ length: 5 }, (_, j) => start + j * by);
    const items = seq.slice(1).flatMap((v, j) => [mc(`n${v}`, `Count in ${by}s: what comes after ${seq[j]}?`, t(String(v)), [t(String(v + by)), t(String(v - 1)), t(String(v + 1)), t(String(seq[j]))], { show: seq.slice(0, j + 1).map(x => t(String(x))) }),
      mc(`m${v}`, `Count in ${by}s. Which number is missing?`, t(String(v)), [t(String(v + 1)), t(String(v - 1)), t(String(v + by))], { show: seq.map(x => t(x === v ? '?' : String(x))), tier: 2 })]);
    level(T5, { step: i * 20 + start / by, band: by === 2 ? 1 : 2, title: `${by}s from ${start}`, objective: `Count in ${by}s.`, learn: { say: `Counting in ${by}s: ${seq.join(', ')}.`, show: seq.map(x => t(String(x))), labels: [] }, items: items.concat(seq.slice(0, 4).map((v, j) => mc(`q${v}`, `Which number is ${by} more than ${v}?`, t(String(seq[j + 1])), [t(String(seq[j + 1] + by)), t(String(seq[j + 1] - 1)), t(String(v))], { show: [t(String(v))], tier: 1 }))).slice(0, 16) }); } });

  // ---------- comparing groups
  const T6 = track('comparing', { building: 'bank', title: 'More, fewer, same', blurb: 'Compare groups', badge: 'Comparing Champ' });
  [[1, 5], [2, 9], [4, 12]].forEach(([lo, hi], step) => OBJ.forEach((o, oi) => {
    const r = rngFor(`cmp${step}${o}`), items = [];
    for (let i = 0; i < 12; i++) { let a = lo + Math.floor(r() * (hi - lo + 1)), b = lo + Math.floor(r() * (hi - lo + 1)); if (a === b) b = a < hi ? a + 1 : a - 1; const more = i % 2 === 0;
      const A = e(o), B = e(OBJ[(oi + 1 + (i % 5)) % OBJ.length]); const bigger = a > b;
      const ansN = more === bigger ? a : b, otherN = more === bigger ? b : a;
      items.push(mc(`c${i}`, more ? 'Which group has MORE?' : 'Which group has FEWER?', t(String(ansN)), [t(String(otherN)), ...nums(ansN, 0, 20).filter(x => x !== t(String(otherN))).slice(0, 2)], { show: [...Array(a).fill(A), t('or'), ...Array(b).fill(B)], tier: Math.abs(a - b) === 1 ? 2 : 1 })); }
    level(T6, { step, band: step + 0, title: `More or fewer: ${plural(o)} (${lo}-${hi})`, objective: 'Say which group has more or fewer.', learn: { say: 'More means a bigger group. Fewer means a smaller group.', show: [...many(o, 5), t('or'), ...many(o, 2)], labels: [] }, items });
  }));

  // ---------- shapes
  const SH2 = ['circle', 'square', 'triangle', 'rectangle', 'oval', 'star', 'heart', 'diamond', 'pentagon', 'hexagon'];
  const T7 = track('shapes', { building: 'workshop', title: 'Shapes', blurb: 'Flat and solid shapes', badge: 'Shape Spotter' });
  const SIDES = { circle: 0, square: 4, triangle: 3, rectangle: 4, pentagon: 5, hexagon: 6, diamond: 4 };
  const COLS = ['red', 'blue', 'yellow', 'green', 'orange', 'purple', 'pink'];
  for (let w = 0; w < SH2.length; w++) for (let k = 0; k < 7; k++) {
    const set = [SH2[w], SH2[(w + 1) % 10], SH2[(w + 2 + k % 3) % 10], SH2[(w + 5) % 10]]; const col = COLS[k];
    const items = []; set.forEach((s, i) => { const others = SH2.filter(x => x !== s);
      items.push(mc(`t${s}`, `Tap the ${s}.`, sh(s, col), from(others, s, `sh${w}${k}${s}`, 4).map(x => sh(x, col)), { tier: 1 }));
      items.push(mc(`n${s}`, 'What is this shape called?', t(s), from(SH2, s, `shn${w}${k}${s}`, 4).map(t), { show: [sh(s, col)], tier: 2 }));
      if (SIDES[s] !== undefined) items.push(mc(`c${s}`, `How many sides does a ${s} have?`, t(String(SIDES[s])), [t(String(SIDES[s] + 1)), t(String(Math.max(0, SIDES[s] - 1))), t(String(SIDES[s] + 2))], { show: [sh(s, col)], tier: 2 })); });
    level(T7, { step: w, band: w < 4 ? 0 : w < 8 ? 1 : 2, title: `${set.slice(0, 3).map(x => x[0].toUpperCase() + x.slice(1)).join(', ')} (${col})`, objective: 'Name flat shapes and count their sides.',
      learn: { say: `These shapes are called ${set.join(', ')}.`, show: set.map(s => sh(s, col)), labels: set }, items });
  }
  const RL = [['circle', ['football', 'basketball', 'sun', 'coin', 'tennis']], ['rectangle', ['door', 'book', 'tv', 'phone', 'window']], ['triangle', ['redtriangle', 'tent', 'pizza']], ['square', ['redsquare', 'bluesquare', 'greensquare']], ['heart', ['heart', 'blueheart', 'greenheart', 'purpleheart']], ['star', ['star', 'sparkles', 'starfish']].filter(x => x)];
  for (const [shape, objs] of RL) { const good = objs.filter(x => x in { football: 1, basketball: 1, sun: 1, coin: 1, tennis: 1, door: 1, book: 1, tv: 1, phone: 1, window: 1, redtriangle: 1, tent: 1, pizza: 1, redsquare: 1, bluesquare: 1, greensquare: 1, heart: 1, blueheart: 1, greenheart: 1, purpleheart: 1, star: 1, sparkles: 1 });
    for (let k = 0; k < 6; k++) { const items = good.flatMap((o, i) => [mc(`r${o}`, `Which one is shaped like a ${shape}?`, e(o), from(['bell', 'cupcake', 'key', 'house', 'carrot', 'cloud', 'tree', 'pear'], o, `rl${shape}${k}${o}`, 3).map(e), { tier: 1 })]);
      while (items.length < 9) items.push(mc(`w${items.length}`, `Which shape is a ${shape}?`, sh(shape, COLS[(k + items.length) % 7]), from(SH2, shape, `rw${shape}${k}${items.length}`, 3).map(x => sh(x, COLS[(k + items.length) % 7])), { tier: 1 }));
      level(T7, { step: 10 + k, band: 1, title: `Shapes around us: ${shape} ${k + 1}`, objective: `Find ${shape}s in the world.`, learn: { say: `A ${shape} shape can be found in many places.`, show: [sh(shape, COLS[k]), ...good.slice(0, 3).map(e)], labels: [shape] }, items }); } }
  const T8 = track('solids', { building: 'workshop', title: 'Solid shapes', blurb: 'Cubes, spheres, cones and more', badge: 'Solid Thinker' });
  const SOL = [['sphere', ['football', 'basketball', 'tennis', 'earth', 'orange']], ['cube', ['gift', 'dice', 'puzzle']], ['cylinder', ['bucket', 'drum', 'cup', 'candle']], ['cone', ['icecream', 'cap', 'partyhat']]];
  for (const [s, os] of SOL) for (let k = 0; k < 8; k++) { const items = [];
    for (let i = 0; i < 10; i++) { const col = COLS[(k * 2 + i) % 7]; const o = os[(i + k) % os.length];
      items.push((i + k) % 2 ? mc(`n${i}`, 'What solid shape is this?', t(s), from(SOL.map(x => x[0]), s, `sn${s}${k}${i}`, 3).map(t), { show: [sh(s, col)], tier: 1 })
        : mc(`s${i}`, `Which one is shaped like a ${s}?`, e(o), from(['house', 'book', 'phone', 'door', 'star', 'heart', 'leaf', 'letter', 'bell', 'carrot'], o, `sol${s}${k}${i}`, 3).map(e), { show: i % 3 === 0 ? [sh(s, col)] : [], tier: i > 4 ? 2 : 1 })); }
    level(T8, { step: 0, band: 2, title: `${s[0].toUpperCase() + s.slice(1)}s ${k + 1}`, objective: `Spot ${s}s.`, learn: { say: `A ${s} is a solid shape.`, show: [sh(s, 'blue'), ...os.slice(0, 2).map(e)], labels: [s] }, items }); }

  // ---------- patterns
  const T9 = track('patterns', { building: 'workshop', title: 'Patterns', blurb: 'What comes next in the pattern?', badge: 'Pattern Maker' });
  const pools = [OBJ.map(e), COLORS.slice(0, 8).map(c), SH2.map(x => sh(x, 'blue'))];
  const TEMPL = ['AB', 'AAB', 'ABB', 'ABC', 'AABB', 'ABAC'];
  TEMPL.forEach((tm, ti) => pools.forEach((pool, pi) => { for (let k = 0; k < 12; k++) {
    const r = rngFor(`pat${tm}${pi}${k}`); const picks = shuffle(r, pool).slice(0, 4); const sym = {}; [...new Set(tm)].forEach((ch, i) => { sym[ch] = picks[i]; });
    const items = []; for (let rep = 0; rep < 10; rep++) { const len = tm.length + 1 + rep; const seq = Array.from({ length: len + 1 }, (_, i) => sym[tm[i % tm.length]]);
      items.push(mc(`p${rep}`, 'What comes next in the pattern?', seq[len], picks.concat(pool.filter(x => !picks.includes(x))).filter(x => x !== seq[len]).slice(0, 3), { show: seq.slice(0, len), tier: tm.length > 2 ? 2 : 1 })); }
    level(T9, { step: ti * 3 + pi, band: tm.length <= 2 ? 0 : tm.length === 3 ? 1 : 2, title: `${tm} pattern ${pi === 0 ? 'with pictures' : pi === 1 ? 'with colours' : 'with shapes'} ${k + 1}`, objective: `Continue ${tm} patterns.`,
      learn: { say: 'A pattern repeats again and again. Look for the part that repeats.', show: [...Array(tm.length * 2).keys()].map(i => sym[tm[i % tm.length]]), labels: [] }, items }); } }));

  // ---------- measuring & comparing sizes
  const T10 = track('measuring', { building: 'workshop', title: 'Big and small', blurb: 'Compare size, weight, speed and length', badge: 'Measuring Mate' });
  const CMP = [['bigger', 'smaller', [['elephant', 'mouse'], ['whale', 'fish'], ['tree', 'tulip'], ['bus', 'car'], ['giraffe', 'cat'], ['house', 'key'], ['hippo', 'rabbit'], ['mountain', 'rock']]],
    ['taller', 'shorter', [['giraffe', 'dog'], ['tree', 'seedling'], ['ladder', 'key'], ['palm', 'tulip'], ['horse', 'cat'], ['castle', 'house']]],
    ['heavier', 'lighter', [['elephant', 'feather'], ['rock', 'balloon'], ['bus', 'bicycle'], ['hippo', 'bird'], ['anchor', 'leaf'], ['whale', 'duck']]],
    ['faster', 'slower', [['rocket', 'bicycle'], ['plane', 'ship'], ['train', 'snail'], ['car', 'turtle'], ['horse', 'sloth'], ['helicopter', 'tractor']]],
    ['longer', 'shorter', [['snake', 'ant'], ['train', 'car'], ['crocodile', 'frog'], ['ladder', 'pencil'], ['ship', 'canoe']]]];
  CMP.forEach(([big, small, pairs], gi) => { for (let k = 0; k < 12; k++) { const r = rngFor(`cmpm${gi}${k}`); const sel = shuffle(r, pairs).slice(0, Math.min(5, pairs.length)); const items = [];
    sel.forEach(([b, s2], i) => { items.push(mc(`b${b}`, `Which is ${big}?`, e(b), [e(s2), ...from(OBJ.map(e), e(b), `m${gi}${k}${b}`, 3)].slice(0, 3), { show: [e(b), e(s2)].sort(() => r() - 0.5), tier: 1 }));
      items.push(mc(`s${b}`, `Which is ${small}?`, e(s2), [e(b), ...from(OBJ.map(e), e(s2), `n${gi}${k}${b}`, 3)].slice(0, 3), { show: [e(b), e(s2)].sort(() => r() - 0.5), tier: 2 })); });
    level(T10, { step: gi, band: 0 + (gi > 1 ? 1 : 0), title: `${big[0].toUpperCase() + big.slice(1)} or ${small}? ${k + 1}`, objective: `Compare: ${big} and ${small}.`, learn: { say: `An ${sel[0][0]} is ${big} than a ${sel[0][1]}.`.replace('An ', 'A '), show: [e(sel[0][0]), e(sel[0][1])], labels: [big, small] }, items }); } });

  // ---------- time
  const T11 = track('time', { building: 'clocktower', title: 'Time', blurb: 'Days, months, seasons and clocks', badge: 'Time Keeper' });
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const seqTrack = (list, what, tag, step0) => { for (let off = 0; off < list.length; off++) for (const mode of ['next', 'before', 'missing']) { const items = [];
    for (let j = 0; j < list.length; j++) { const i = (off + j) % list.length, n = list[(i + 1) % list.length], p = list[(i + list.length - 1) % list.length], x = list[i];
      const pool = list.filter(z => z !== n);
      if (mode === 'next') items.push(mc(`n${x}`, `What ${what} comes after ${x}?`, t(n), from(list, n, `${tag}n${off}${x}`, 4).map(t), { tier: 1 }));
      if (mode === 'before') items.push(mc(`b${x}`, `What ${what} comes before ${x}?`, t(p), from(list, p, `${tag}b${off}${x}`, 4).map(t), { tier: 1 }));
      if (mode === 'missing') items.push(mc(`m${x}`, `${p}, ___, ${n}. Which ${what} is missing?`, t(x), from(list, x, `${tag}m${off}${x}`, 4).map(t), { tier: 2 })); }
    if (items.length < 9) for (let j = 0; j < 3; j++) { const x = list[(off + j) % list.length], n = list[(off + j + 1) % list.length], p = list[(off + j + list.length - 1) % list.length];
      if (mode === 'next') items.push(mc(`z${x}`, `${x}, then ___. Which ${what} is next?`, t(n), from(list, n, `${tag}zn${off}${x}`, 4).map(t), { tier: 2 }));
      if (mode === 'before') items.push(mc(`z${x}`, `___, then ${x}. Which ${what} is first?`, t(p), from(list, p, `${tag}zb${off}${x}`, 4).map(t), { tier: 2 }));
      if (mode === 'missing') items.push(mc(`z${x}`, `Fill the gap: ${p}, ___, ${n}.`, t(x), from(list, x, `${tag}zm${off}${x}`, 4).map(t), { tier: 2 })); }
    level(T11, { step: step0 + off, band: list.length === 7 ? 0 : 1, title: `${what[0].toUpperCase() + what.slice(1)} order: ${list[off]} (${mode})`, objective: `Know the order of the ${what}s.`, learn: { say: `The ${what}s in order: ${list.slice(0, 5).join(', ')}...`, show: list.slice(0, 5).map(t), labels: [] }, items: items.slice(0, 12) }); } };
  seqTrack(DAYS, 'day', 'day', 0); seqTrack(MON, 'month', 'mon', 10);
  for (let h = 1; h <= 12; h++) for (let v = 0; v < 4; v++) { const stp = [1, 5, 7, 11][v]; const r = rngFor(`clk${h}${v}`); const items = [];
    for (let i = 0; i < 10; i++) { const hh = ((h - 1 + i * stp) % 12) + 1; items.push(i % 2 ? mc(`r${hh}`, `What time is it?`, t(`${hh} o'clock`), from(Array.from({ length: 12 }, (_, x) => `${x + 1} o'clock`), `${hh} o'clock`, `ck${h}${v}${i}`, 4).map(t), { show: [clock(hh)], tier: 1 })
      : mc(`f${hh}`, `Which clock shows ${hh} o'clock?`, clock(hh), from(Array.from({ length: 12 }, (_, x) => x + 1), hh, `cf${h}${v}${i}`, 4).map(clock), { tier: 1 })); }
    level(T11, { step: 30 + h, band: 2, title: `O'clock around ${h} (${v + 1})`, objective: "Read o'clock times.", learn: { say: `When the short hand points to ${h} and the long hand points to 12, it is ${h} o'clock.`, show: [clock(h)], labels: [`${h} o'clock`] }, items }); }
  const ROUT = [['sunrise', 'morning'], ['sun', 'afternoon'], ['moon', 'night'], ['night', 'night'], ['toothbrush', 'morning'], ['bed', 'night'], ['cupcake', 'afternoon'], ['pancakes', 'morning'], ['sandwich', 'afternoon'], ['zzz', 'night'], ['school', 'morning'], ['football', 'afternoon']];
  for (let k = 0; k < 24; k++) { const r = rngFor(`rt${k}`); const sel = shuffle(r, ROUT).slice(0, 10); const items = sel.map(([o, p], i) => mc(`r${o}${i}`, `When do we usually see or do this: ${o === 'zzz' ? 'sleeping' : o}?`, t(p), ['morning', 'afternoon', 'night'].filter(x => x !== p).map(t), { show: [e(o)], tier: 1 }));
    level(T11, { step: 50, band: 0, title: `Parts of the day ${k + 1}`, objective: 'Morning, afternoon and night.', learn: { say: 'The day has a morning, an afternoon and a night.', show: [e('sunrise'), e('sun'), e('moon')], labels: ['morning', 'afternoon', 'night'] }, items }); }
  const SEAS = [['spring', ['seedling', 'tulip', 'blossom', 'cherryblossom', 'butterfly']], ['summer', ['sun', 'icecream', 'watermelon', 'island', 'sunflower']], ['autumn', ['leaf', 'mapleleaf', 'mushroom', 'pumpkin'].filter(x => x !== 'pumpkin')], ['winter', ['snowflake', 'snowman', 'scarf', 'gloves', 'coat']]];
  for (let k = 0; k < 20; k++) { const r = rngFor(`se${k}`); const items = [];
    SEAS.forEach(([s, os]) => os.forEach((o, i) => { if (items.length < 12 && (i + k) % 2 === 0 || items.length < 9) items.push(mc(`s${s}${o}`, `Which season goes with this?`, t(s), SEAS.map(x => x[0]).filter(x => x !== s).map(t), { show: [e(o)], tier: 1 })); }));
    level(T11, { step: 60, band: 1, title: `Seasons ${k + 1}`, objective: 'Match things to the four seasons.', learn: { say: 'There are four seasons: spring, summer, autumn and winter.', show: [e('seedling'), e('sun'), e('mapleleaf'), e('snowflake')], labels: ['spring', 'summer', 'autumn', 'winter'] }, items: shuffle(r, items).slice(0, 12) }); }
  return [T1, T2, T3, T4, T5, T6, T7, T8, T9, T10, T11];
}
