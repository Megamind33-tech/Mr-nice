import { e, t, c, mc, level, track, building, rngFor, pick, shuffle, COLORS } from './lib.mjs';

const ANIMAL_FACTS = {
  home: [['fish', 'water'], ['whale', 'water'], ['dolphin', 'water'], ['octopus', 'water'], ['crab', 'water'], ['shark', 'water'], ['frog', 'pond'], ['duck', 'pond'], ['camel', 'desert'], ['scorpion', 'desert'], ['penguin', 'ice'], ['bear', 'forest'], ['squirrel', 'forest'], ['owl', 'forest'], ['wolf', 'forest'], ['deer', 'forest'], ['cow', 'farm'], ['pig', 'farm'], ['sheep', 'farm'], ['chicken', 'farm'], ['horse', 'farm'], ['lion', 'grassland'], ['zebra', 'grassland'], ['giraffe', 'grassland'], ['elephant', 'grassland'], ['monkey', 'jungle'], ['parrot', 'jungle'], ['tiger', 'jungle']],
  eats: [['cow', 'grass'], ['rabbit', 'carrot'], ['monkey', 'banana'], ['bee', 'honey'], ['mouse', 'cheese'], ['panda', 'bamboo'], ['squirrel', 'peanuts'], ['bird', 'seeds'], ['giraffe', 'leaf'], ['lion', 'meat'], ['bear', 'honey'], ['horse', 'grass'], ['sheep', 'grass'], ['caterpillar', 'leaf']],
  baby: [['cat', 'kitten'], ['dog', 'puppy'], ['cow', 'calf'], ['sheep', 'lamb'], ['horse', 'foal'], ['duck', 'duckling'], ['chicken', 'chick'], ['frog', 'tadpole'], ['pig', 'piglet'], ['goat', 'kid'], ['bear', 'cub'], ['lion', 'cub']],
  sound: [['dog', 'woof'], ['cat', 'meow'], ['cow', 'moo'], ['duck', 'quack'], ['pig', 'oink'], ['sheep', 'baa'], ['lion', 'roar'], ['bee', 'buzz'], ['horse', 'neigh'], ['frog', 'ribbit'], ['owl', 'hoot'], ['snake', 'hiss'], ['chicken', 'cluck'], ['mouse', 'squeak']],
  move: [['fish', 'swims'], ['bird', 'flies'], ['snake', 'slithers'], ['frog', 'hops'], ['rabbit', 'hops'], ['snail', 'crawls'], ['horse', 'gallops'], ['bee', 'flies'], ['dolphin', 'swims'], ['butterfly', 'flies'], ['turtle', 'crawls'], ['kangaroo', 'hops']],
};
const TXT = (arr) => arr.map(t);

export function science() {
  building('garden', { title: 'Science Garden', guide: 'Dr Fern', town: 'science', requires: ['count-1-3'], intro: "Hello, explorer! I'm Dr Fern. Look closely, ask why, and let's find out together." });

  const TA = track('animals', { building: 'garden', title: 'Animals', blurb: 'Homes, food, babies and sounds', badge: 'Animal Expert' });
  const mkAnimal = (kind, prompt, objective, learnSay) => {
    const list = ANIMAL_FACTS[kind]; const allAns = [...new Set(list.map(x => x[1]))];
    for (let k = 0; k < 40; k++) { const r = rngFor(`an${kind}${k}`); const sel = shuffle(r, list).slice(0, 10);
      level(TA, { step: ['sound', 'baby', 'home', 'eats', 'move'].indexOf(kind), band: kind === 'sound' || kind === 'move' ? 0 : 1, title: `${objective} ${k + 1}`, objective, learn: { say: learnSay, show: sel.slice(0, 3).map(x => e(x[0])), labels: sel.slice(0, 3).map(x => x[1]) },
        items: sel.map(([a, b]) => mc(`${kind}${a}`, prompt(a), t(b), shuffle(r, allAns.filter(x => x !== b)).slice(0, 4).map(t), { show: [e(a)], tier: 1 })) }); }
  };
  mkAnimal('sound', (a) => `What sound does this animal make?`, 'Animal sounds', 'Animals make different sounds.');
  mkAnimal('baby', (a) => `What do we call a baby ${a}?`, 'Animal babies', 'Baby animals have special names.');
  mkAnimal('home', (a) => `Where does this animal live?`, 'Animal homes', 'Animals live in places that suit them.');
  mkAnimal('eats', (a) => `What does this animal like to eat?`, 'What animals eat', 'Different animals eat different foods.');
  mkAnimal('move', (a) => `How does this animal move?`, 'How animals move', 'Animals move in different ways.');
  for (let k = 0; k < 30; k++) { const r = rngFor(`anm${k}`); const pairs = shuffle(r, ANIMAL_FACTS.sound).slice(0, 10);
    level(TA, { step: 5, band: 1, title: `Which animal? ${k + 1}`, objective: 'Pick the animal from a clue.', learn: { say: 'Listen for clues: sounds, homes and food.', show: [e('cow'), e('duck')], labels: ['moo', 'quack'] },
      items: pairs.map(([a, s]) => mc(`w${a}`, `Which animal says "${s}"?`, e(a), shuffle(r, ANIMAL_FACTS.sound.map(x => x[0]).filter(x => x !== a)).slice(0, 4).map(e), { tier: 1 })) }); }

  const TP = track('plants', { building: 'garden', title: 'Plants', blurb: 'How plants grow', badge: 'Green Thumb' });
  const GROW = ['seedling', 'tulip', 'sunflower', 'tree'], PARTS = [['leaf', 'leaf'], ['root', 'root'], ['stem', 'stem'], ['flower', 'flower']];
  const PNEED = ['sun', 'drop', 'earth'];
  for (let k = 0; k < 30; k++) { const r = rngFor(`pl${k}`); const items = [];
    for (let i = 0; i < 10; i++) { const w = ['water', 'sunlight', 'soil', 'air'];
      const q = [['What do plants need to grow?', 'water', ['ice cream', 'toys', 'sweets']], ['Which one helps a plant drink?', 'rain', ['a hat', 'a pencil', 'a sock']], ['A seed grows into a...', 'plant', ['car', 'fish', 'rock']], ['Plants make their food using...', 'sunlight', ['TV light', 'toys', 'noise']], ['Where do roots grow?', 'under the ground', ['in the sky', 'on a cloud', 'in a car']], ['Which part of a plant is green and flat?', 'leaf', ['root', 'seed', 'bee']], ['What comes out of a seed first?', 'a small root', ['a bus', 'a bird', 'a cake']], ['Which one is a fruit?', 'apple', ['spoon', 'leaf', 'rock']], ['Which one is a vegetable?', 'carrot', ['cake', 'sock', 'pencil']], ['What do bees visit?', 'flowers', ['rocks', 'cars', 'books']]][(i + k) % 10];
      items.push(mc(`q${i}`, q[0], t(q[1]), shuffle(r, q[2]).map(t), { tier: 1, show: [e(['seedling', 'drop', 'seedling', 'sun', 'tree', 'leaf', 'seedling', 'apple', 'carrot', 'bee'][(i + k) % 10])] })); }
    level(TP, { step: k % 3, band: 1, title: `Plants ${k + 1}`, objective: 'Learn how plants grow.', learn: { say: 'A seed grows into a seedling and then a big plant. Plants need water and light.', show: [e('seedling'), e('sunflower'), e('tree')], labels: ['seed', 'flower', 'tree'] }, items }); }

  const TW = track('weather', { building: 'garden', title: 'Weather & sky', blurb: 'Sun, rain, snow, moon and stars', badge: 'Weather Watcher' });
  const WTH = [['sun', 'sunny'], ['raincloud', 'rainy'], ['snowcloud', 'snowy'], ['wind', 'windy'], ['thunder', 'stormy'], ['cloud', 'cloudy'], ['rainbow', 'rainbow'], ['tornado', 'windy']];
  const WEAR = [['umbrella', 'rainy'], ['sunglasses', 'sunny'], ['scarf', 'snowy'], ['coat', 'snowy'], ['gloves', 'snowy'], ['tshirt', 'sunny'], ['icecream', 'sunny'], ['kite', 'windy'], ['snowman', 'snowy'], ['umbrella', 'stormy']].filter(x => x[0] !== 'sunglasses');
  for (let k = 0; k < 40; k++) { const r = rngFor(`wt${k}`); const items = [];
    shuffle(r, WTH).slice(0, 5).forEach(([a, b]) => items.push(mc(`w${a}${b}`, 'What is the weather?', t(b), ['sunny', 'rainy', 'snowy', 'windy', 'cloudy', 'stormy'].filter(x => x !== b).map(t), { show: [e(a)], tier: 1 })));
    shuffle(r, WEAR).slice(0, 5).forEach(([a, b]) => items.push(mc(`u${a}`, `When do we use this?`, t(b), ['sunny', 'rainy', 'snowy', 'windy'].filter(x => x !== b).map(t), { show: [e(a)], tier: 2 })));
    level(TW, { step: k % 4, band: 0 + (k > 20 ? 1 : 0), title: `Weather ${k + 1}`, objective: 'Name the weather and what to wear.', learn: { say: 'Weather can be sunny, rainy, snowy, windy or cloudy.', show: [e('sun'), e('raincloud'), e('snowcloud')], labels: ['sunny', 'rainy', 'snowy'] }, items }); }
  const SKY = [['What shines in the sky at night?', 'moon', ['sun', 'kite', 'bus']], ['What gives us light and heat in the day?', 'sun', ['moon', 'star', 'cloud']], ['What twinkles at night?', 'stars', ['clouds', 'cars', 'cups']], ['Which planet do we live on?', 'Earth', ['Mars', 'the Sun', 'the Moon']], ['What do rockets fly to?', 'space', ['the sea', 'a pond', 'a shop']], ['What falls from clouds?', 'rain', ['toys', 'books', 'cars']]];
  for (let k = 0; k < 20; k++) { const r = rngFor(`sky${k}`); const items = shuffle(r, SKY).map(([q, a, o], i) => mc(`k${i}`, q, t(a), o.map(t), { tier: 1, show: [e(['moon', 'sun', 'star', 'earth', 'rocket', 'raincloud'][SKY.findIndex(z => z[0] === q)])] }));
    for (let i = 0; items.length < 9; i++) items.push(mc(`x${i}`, 'Which one is in the sky?', e(['sun', 'moon', 'star', 'cloud', 'rainbow'][i % 5]), shuffle(r, ['car', 'dog', 'house', 'apple', 'book']).slice(0, 3).map(e), { tier: 1 }));
    level(TW, { step: 5, band: 1, title: `Sky and space ${k + 1}`, objective: 'Learn about the Sun, Moon and stars.', learn: { say: 'The Sun shines by day. The Moon and stars come out at night.', show: [e('sun'), e('moon'), e('star')], labels: ['Sun', 'Moon', 'stars'] }, items }); }

  const TB = track('body-senses', { building: 'garden', title: 'Body & senses', blurb: 'Five senses and body parts', badge: 'Sense Scientist' });
  const SENSE = [['eye', 'see'], ['ear', 'hear'], ['nose', 'smell'], ['tongue', 'taste'], ['hand', 'touch']];
  const BODYQ = [['What do we use to see?', 'eyes', ['ears', 'nose', 'feet'], 'eye'], ['What do we use to hear?', 'ears', ['eyes', 'hands', 'knees'], 'ear'], ['What do we use to smell?', 'nose', ['mouth', 'hands', 'toes'], 'nose'], ['What do we use to taste?', 'tongue', ['eyes', 'ears', 'nose'], 'tongue'], ['What do we use to touch?', 'hands', ['ears', 'eyes', 'hair'], 'hand'], ['What helps us walk?', 'legs', ['arms', 'ears', 'eyes'], 'leg'], ['What helps us chew?', 'teeth', ['hair', 'knees', 'ears'], 'tooth'], ['What helps us think?', 'brain', ['foot', 'hand', 'nose'], 'brain'], ['What pumps blood?', 'heart', ['hand', 'ear', 'leg'], 'heart'], ['Which sense do you use for a loud drum?', 'hearing', ['seeing', 'tasting', 'smelling'], 'drum'], ['Which sense do you use for a rose?', 'smell', ['hearing', 'seeing', 'taste'], 'rose'], ['Which sense do you use for a lemon?', 'taste', ['hearing', 'smell', 'touch'], 'lemon']];
  for (let k = 0; k < 40; k++) { const r = rngFor(`bd${k}`); const sel = shuffle(r, BODYQ).slice(0, 10);
    level(TB, { step: k % 3, band: 0 + (k > 20 ? 1 : 0), title: `My senses ${k + 1}`, objective: 'Know the five senses and body parts.', learn: { say: 'We have five senses: seeing, hearing, smelling, tasting and touching.', show: SENSE.map(s => e(s[0])), labels: SENSE.map(s => s[1]) },
      items: sel.map(([q, a, o, em], i) => mc(`b${i}${em}`, q, t(a), o.map(t), { show: [e(em)], tier: 1 })) }); }

  const TM = track('materials', { building: 'garden', title: 'Materials & forces', blurb: 'Float, sink, magnets, hot and cold', badge: 'Little Scientist' });
  const FLOAT = [['duck', 'floats'], ['sailboat', 'floats'], ['balloon', 'floats'], ['leaf', 'floats'], ['feather', 'floats'], ['rock', 'sinks'], ['coin', 'sinks'], ['key', 'sinks'], ['anchor', 'sinks'], ['hammer', 'sinks'], ['lifebuoy', 'floats'], ['wood', 'floats']];
  const MAG = [['key', 'yes'], ['coin', 'yes'], ['scissors', 'yes'], ['hammer', 'yes'], ['paper2', 'no'], ['leaf', 'no'], ['feather', 'no'], ['wood', 'no'], ['balloon', 'no'], ['cup', 'no'], ['book', 'no'], ['teddy', 'no']].filter(x => !x[0].endsWith('2'));
  const STATE = [['icecream', 'solid'], ['rock', 'solid'], ['drop', 'liquid'], ['milk', 'liquid'], ['juice', 'liquid'], ['cloud', 'gas'], ['wind', 'gas'], ['balloon', 'gas'], ['snowflake', 'solid'], ['wood', 'solid']];
  const HOT = [['fire', 'hot'], ['sun', 'hot'], ['snowflake', 'cold'], ['icecream', 'cold'], ['volcano', 'hot'], ['snowman', 'cold'], ['pancakes', 'hot'], ['bath', 'warm'], ['teapot', 'hot'], ['penguin', 'cold'], ['fireworks', 'hot'], ['snowcloud', 'cold']];
  const forceSets = [[FLOAT, 'Will it float or sink?', ['floats', 'sinks'], 'Things that float stay on top of water. Things that sink go to the bottom.'], [MAG, 'Does a magnet pick this up?', ['yes', 'no'], 'Magnets pick up some metal things.'], [STATE, 'Is this a solid, liquid or gas?', ['solid', 'liquid', 'gas'], 'Solids keep their shape. Liquids pour. Gases fill the air.'], [HOT, 'Is this hot or cold?', ['hot', 'cold', 'warm'], 'Some things are hot and some are cold.']];
  forceSets.forEach(([set, prompt, ans, say], si) => { for (let k = 0; k < 25; k++) { const r = rngFor(`mat${si}${k}`); const sel = shuffle(r, set).slice(0, Math.min(10, set.length));
    const items = sel.map(([o, a], i) => mc(`m${o}${i}`, prompt, t(a), ans.filter(x => x !== a).concat(si === 1 ? ['maybe'] : si === 0 ? ['floats and sinks'] : si === 3 ? ['freezing'] : []).map(t), { show: [e(o)], tier: 1 }));
    while (items.length < 9) items.push(mc(`x${items.length}`, prompt, t(sel[items.length % sel.length][1]), ans.filter(x => x !== sel[items.length % sel.length][1]).concat(['maybe']).map(t), { show: [e(sel[items.length % sel.length][0])], tier: 2 }));
    level(TM, { step: si, band: 1 + (si > 1 ? 1 : 0), title: `${['Float or sink', 'Magnets', 'Solid, liquid, gas', 'Hot and cold'][si]} ${k + 1}`, objective: prompt, learn: { say, show: set.slice(0, 3).map(x => e(x[0])), labels: set.slice(0, 3).map(x => x[1]) }, items }); } });

  const TG = track('living-world', { building: 'garden', title: 'Living world', blurb: 'Living and not living, recycling, minibeasts', badge: 'Nature Explorer' });
  const LIVE = [['dog', 'living'], ['tree', 'living'], ['butterfly', 'living'], ['tulip', 'living'], ['bird', 'living'], ['fish', 'living'], ['rock', 'not living'], ['car', 'not living'], ['ball', 'not living'], ['book', 'not living'], ['bicycle', 'not living'], ['cup', 'not living'], ['chair', 'not living'], ['bee', 'living']].map(x => x[0] === 'ball' ? ['football', x[1]] : x);
  const BUG = [['ladybird', 'ladybird'], ['bee', 'bee'], ['butterfly', 'butterfly'], ['snail', 'snail'], ['ant', 'ant'], ['beetle', 'beetle'], ['caterpillar', 'caterpillar'], ['cricket', 'cricket']];
  const REC = [['bottle', 'recycle'], ['book', 'recycle'], ['letter', 'recycle'], ['apple', 'compost'], ['banana', 'compost'], ['carrot', 'compost'], ['bread', 'compost'], ['pear', 'compost'], ['books', 'recycle'], ['scroll', 'recycle'], ['mushroom', 'compost'], ['can2', 'recycle']].filter(x => !x[0].endsWith('2'));
  [[LIVE, 'Is this living or not living?', ['living', 'not living'], 'Living things grow, eat and breathe.'], [BUG, 'Which minibeast is this?', null, 'Minibeasts are small animals, like ants and ladybirds.'], [REC, 'Where does this go?', ['recycle', 'compost', 'bin'], 'We can recycle paper and bottles, and compost food scraps.']].forEach(([set, prompt, ans, say], si) => { for (let k = 0; k < 30; k++) { const r = rngFor(`lw${si}${k}`); const sel = shuffle(r, set).slice(0, Math.min(10, set.length));
    const items = sel.map(([o, a], i) => mc(`l${o}${i}`, prompt, t(a), ans ? ans.filter(x => x !== a).concat(['maybe']).map(t) : shuffle(r, BUG.map(x => x[1]).filter(x => x !== a)).slice(0, 4).map(t), { show: [e(o)], tier: 1 }));
    while (items.length < 9) { const j = items.length; const [o, a] = sel[j % sel.length]; items.push(mc(`y${j}`, prompt === 'Which minibeast is this?' ? 'Tap the minibeast' : prompt, ans ? t(a) : e(o), ans ? ans.filter(x => x !== a).concat(['maybe']).map(t) : shuffle(r, BUG.map(x => x[0]).filter(x => x !== o)).slice(0, 4).map(e), { show: ans ? [e(o)] : [], tier: 2 })); }
    level(TG, { step: si, band: 1, title: `${['Living or not', 'Minibeasts', 'Recycle'][si]} ${k + 1}`, objective: prompt, learn: { say, show: set.slice(0, 3).map(x => e(x[0])), labels: set.slice(0, 3).map(x => x[1]) }, items }); } });
  return [TA, TP, TW, TB, TM, TG];
}
