// Hand-written lessons: each one is a small story or real-life situation written by hand,
// not produced from a template. They are placed between the generated steps of each track.
//
// One question per line:   prompt | answer | wrong1; wrong2; wrong3 | show1 show2
//   @name = picture, #red = colour swatch, anything else = words.
import { e, t, c, mc, level, tracks } from './lib.mjs';
import { more } from './handmade2.mjs';

const vis = (s) => { s = s.trim(); if (/^[ts]:/.test(s)) return s; return s[0] === '@' ? e(s.slice(1)) : s[0] === '#' ? c(s.slice(1)) : t(s); };

export const HAND = [];
function L(track, step, band, title, say, show, lines) { HAND.push({ track, step, band, title, say, show, lines }); }

export function handmade() {
  more(L);
  for (const h of HAND) {
    const T = tracks.find(x => x.id === h.track);
    if (!T) throw new Error('handmade: no track ' + h.track);
    const items = h.lines.trim().split('\n').map((ln, i) => {
      const [p, a, w, s] = ln.split('|').map(x => x.trim());
      if (!p || !a || !w) throw new Error(`handmade "${h.title}" line ${i + 1}: ${ln}`);
      const show = s ? s.split(/\s+/).filter(Boolean).map(vis) : [];
      if (w.split(";").map(x => x.trim()).filter(x => x !== a).length < 2) throw new Error(`handmade "${h.title}": ${ln}`);
      return mc(`h${i}`, p, vis(a), w.split(';').map(vis), { show, tier: i < 5 ? 1 : 2 });
    });
    level(T, { step: h.step + 0.5, band: h.band, title: h.title, objective: h.say.split('.')[0] + '.', hand: true,
      learn: { say: h.say, show: h.show.map(vis), labels: h.show.map(x => x.replace(/^[@#]/, '')) }, items });
  }
  return HAND.length;
}

// ============================== SCIENCE GARDEN ==============================

L('plants', 1, 0, 'Grow a sunflower', 'A seed needs soil, water and sunshine. Then it grows into a plant.', ['@seedling', '@drop', '@sun', '@sunflower'], `
What do we put in the soil first? | @seedling | @cake; @car; @shoe
Plants need a drink. What do we give them? | @drop | @juice; @milk; @fire
What helps a plant grow from the sky? | @sun | @moon; @snowflake; @tornado
The little seed grew tall. What is it now? | @sunflower | @mushroom; @rock; @balloon | @seedling
Which one is a plant? | @tulip | @teddy; @bus; @spoon
Which part of a tree is green? | leaves | roots; trunk; seed | @tree
What grows on an apple tree? | @apple | @carrot; @fish; @egg
Which plant lives in the hot desert? | @cactus | @tulip; @mushroom; @rose
A plant was left in the dark cupboard. How does it feel? | weak | strong; happy; wet | @seedling
Where do roots grow? | under the ground | in the sky; on the leaves; in the water`);

L('plants', 1, 1, 'The vegetable patch', 'Some food grows under the ground and some grows above it.', ['@carrot', '@potato', '@tomato', '@corn'], `
Which one grows under the ground? | @carrot | @apple; @banana; @cherries
Which one grows on a tall stalk? | @corn | @potato; @onion; @carrot
We dig this up from the soil. What is it? | @potato | @tomato; @pear; @grapes
Which one is red and grows on a vine? | @tomato | @cucumber; @broccoli; @onion
Which vegetable looks like a little tree? | @broccoli | @carrot; @corn; @peanuts
Which one is a fruit? | @strawberry | @onion; @garlic; @broccoli
Which one is a vegetable? | @cucumber | @banana; @orange; @kiwi
What do we use to water the patch? | @bucket | @sock; @book; @guitar
How many carrots? | 3 | 2; 4; 5 | @carrot @carrot @carrot
What do farmers drive in the field? | @tractor | @rocket; @ship; @plane`);

L('plants', 2, 2, 'Seasons of a tree', 'A tree changes through the year: blossom in spring, green in summer, red leaves in autumn, bare in winter.', ['@cherryblossom', '@tree', '@mapleleaf', '@snowflake'], `
In spring a tree gets... | @cherryblossom | @snowman; @fire; @rock
In autumn, leaves turn... | orange and red | blue; purple; black | @mapleleaf
What falls from trees in autumn? | @leaf | @snowflake; @apple; @star
In winter, what can cover the tree? | @snowflake | @sun; @rainbow; @wave
Which season is hottest? | summer | winter; autumn; spring | @sun
A pine tree keeps its needles in winter. Which tree is it? | @pine | @palm; @cactus; @tree
Which tree grows on a sunny beach? | @palm | @pine; @mushroom; @tulip
What do trees give us to breathe? | air | juice; sand; plastic
What do we make from trees? | @wood | @rock; @glasses; @drop
Who lives in trees? | @bird | @fish; @whale; @crab`);

L('plants', 3, 2, 'Plant detective', 'Living plants grow, drink water and need light.', ['@herb', '@clover', '@lotus', '@mushroom'], `
Which one is alive? | @clover | @rock; @pencil; @coin
Which flower floats on a pond? | @lotus | @cactus; @rose; @sunflower
Which one is NOT a plant? | @snail | @tulip; @herb; @palm
A mushroom is a fungus. Where does it grow? | damp woods | the sea; the sky; a desert | @mushroom
What do bees take from flowers? | nectar | milk; sand; leaves | @bee @blossom
Which one turns to face the sun? | @sunflower | @mushroom; @shell; @rock
What colour are most leaves? | #green | #blue; #purple; #black
A four-leaf one is lucky. What is it? | @clover | @mapleleaf; @rose; @palm
Which one has sharp prickles to keep safe? | @cactus | @lotus; @clover; @tulip
Seeds can travel by... | wind | car; phone; spoon`);

L('body-senses', 0, 0, 'My five senses', 'We see with our eyes, hear with our ears, smell with our nose, taste with our tongue and touch with our hands.', ['@eye', '@ear', '@nose', '@tongue', '@hand'], `
What do we see with? | @eye | @ear; @foot; @nose
What do we hear music with? | @ear | @eye; @hand; @tongue
What do we smell flowers with? | @nose | @foot; @ear; @eye
What do we taste food with? | @tongue | @ear; @hand; @eye
What do we feel soft things with? | @hand | @nose; @ear; @tooth
Which sense do we use to hear a drum? | hearing | taste; smell; sight | @drum
Which sense tells us a lemon is sour? | taste | hearing; sight; smell | @lemon
Which sense tells us a cake smells yummy? | smell | hearing; touch; sight | @cake
Which sense tells us the rainbow has colours? | sight | taste; smell; hearing | @rainbow
A teddy feels... | soft | loud; sour; bright | @teddy`);

L('body-senses', 1, 1, 'Head, shoulders, knees and toes', 'Our body has many parts. Each part has a job.', ['@brain', '@muscle', '@foot', '@tooth'], `
What do we think with? | @brain | @foot; @nose; @tooth
What do we chew with? | @tooth | @ear; @eye; @hand
What do we walk on? | @foot | @hand; @ear; @mouth
What helps us lift heavy things? | @muscle | @eye; @nose; @ear
What is inside our body and keeps us standing up? | @bone | @drop; @feather; @leaf
Which part pumps blood all the time? | @heart | @tooth; @ear; @foot
How many eyes do you have? | 2 | 1; 3; 5
How many fingers on one hand? | 5 | 3; 4; 10 | @hand
What do we put on our feet? | @shoe | @glasses; @cap; @gloves
What do we put on our hands when it is cold? | @gloves | @sock; @shoe; @scarf`);

L('body-senses', 2, 2, 'Sense detective', 'Our senses help us learn about the world. Some things we can hear but not see.', ['@eye', '@ear', '@nose'], `
You hear a bell but cannot see it. Which sense helps? | hearing | sight; taste; touch | @bell
In the dark, which sense works best? | touch | sight; colour; reading
Which one is LOUD? | @drum | @feather; @leaf; @cloud
Which one is quiet? | @feather | @trumpet; @drum; @thunder
Which one smells nice? | @rose | @rock; @spoon; @coin
Which one feels hot? | @fire | @snowflake; @icecream; @snowman
Which one feels cold? | @icecream | @fire; @sun; @teapot
Which one feels prickly? | @cactus | @teddy; @feather; @bubble
What do glasses help? | seeing | hearing; tasting; smelling | @glasses
What do headphones help us do? | listen | eat; walk; sleep | @headphones`);

L('weather', 0, 0, 'What shall I wear?', 'We dress for the weather: a coat when it is cold, sun hat when it is hot, an umbrella when it rains.', ['@sun', '@raincloud', '@snowflake'], `
It is raining. What do we take? | @umbrella | @icecream; @kite; @tshirt | @raincloud
It is snowing. What do we wear? | @coat | @tshirt; @dress; @sock | @snowflake
It is very sunny. What do we put on? | @cap | @scarf; @gloves; @coat | @sun
It is windy. What can we fly? | @kite | @umbrella; @bed; @book | @wind
What do we build in the snow? | @snowman | @sandwich; @tent; @car
After the rain, the sun comes out. What can we see? | @rainbow | @moon; @tornado; @snowman
Which weather is good for the beach? | @sun | @snowflake; @thunder; @tornado
What keeps our neck warm? | @scarf | @cap; @shoe; @sock
Thunder is very... | loud | quiet; sweet; soft | @thunder
Rain makes... | puddles | sand; fire; snow | @drop`);

L('weather', 1, 1, 'Day and night', 'In the day we see the sun. At night we see the moon and stars.', ['@sun', '@moon', '@star'], `
What do we see in the sky in the day? | @sun | @moon; @star; @night
What do we see at night? | @moon | @sun; @rainbow; @sunrise
What twinkles at night? | @star | @sun; @cloud; @rainbow
What do we do at night? | sleep | swim; go to school; eat lunch | @night
When the sun comes up in the morning, it is called... | @sunrise | @night; @moon; @comet
Which one is the biggest light in the day? | @sun | @bulb; @candle; @star
Which one is round and full some nights? | @fullmoon | @sun; @cloud; @drop
What do we live on? | @earth | @moon; @sun; @planet
Which one flies to space? | @rocket | @bus; @bicycle; @canoe
An owl wakes up at... | night | morning; lunchtime; breakfast | @owl`);

L('materials', 0, 1, 'Float or sink?', 'Light things like a leaf float. Heavy things like a rock sink.', ['@leaf', '@rock', '@ship'], `
A leaf in the water will... | float | sink; melt; fly | @leaf
A rock in the water will... | sink | float; melt; sing | @rock
Which one floats? | @duck | @rock; @key; @coin
Which one sinks? | @coin | @leaf; @feather; @duck
Which one is made to float? | @ship | @car; @house; @bus
What keeps us safe in water? | @lifebuoy | @rock; @book; @hammer
A sponge in the bath... | floats | sinks; melts; flies | @sponge
Which one is heavy? | @anchor | @feather; @leaf; @bubble
Ice cubes in a drink... | float | sink; burn; sing
A key dropped in a pond will... | sink | float; swim; grow | @key`);

L('materials', 1, 1, 'What is it made of?', 'Things are made of wood, metal, glass, cloth and more.', ['@wood', '@key', '@window', '@tshirt'], `
A chair is often made of... | wood | water; glass; paper | @chair
A key is made of... | metal | wood; cloth; paper | @key
A window is made of... | glass | wool; wood; bread | @window
A T-shirt is made of... | cloth | metal; glass; rock | @tshirt
A book is made of... | paper | metal; glass; ice | @book
Which one is made of wood? | @wood | @spoon; @glasses; @sock
A magnet picks up... | metal | paper; wood; cloth | @magnet
Which one is soft? | @sock | @rock; @key; @hammer
Which one can break if we drop it? | @glasses | @teddy; @sock; @ball
Which one is see-through? | @window | @door; @wood; @book`);

L('materials', 2, 2, 'Hot and cold kitchen', 'Heat melts ice and cooks food. Cold freezes water into ice.', ['@fire', '@snowflake', '@icecream'], `
What happens to ice cream in the sun? | it melts | it grows; it sings; it freezes | @icecream @sun
What does a freezer make water into? | ice | juice; sand; steam
Which one is hot? | @teapot | @icecream; @snowman; @snowflake
Which one melts in a warm hand? | @chocolate | @rock; @key; @spoon
Which one is safe to touch? | @teddy | @fire; @knife; @teapot
Water heated up a lot turns into... | steam | ice; sand; milk
A snowman on a hot day will... | melt | grow; dance; freeze | @snowman
Which one keeps food cold? | fridge | oven; candle; sun
Which one bakes a cake? | oven | fridge; freezer; bucket | @cake
What do we blow to cool hot soup? | air | sand; water; leaves | @bowl`);

L('living-world', 0, 0, 'Alive or not alive?', 'Living things grow, eat and breathe. A rock is not alive.', ['@dog', '@tree', '@rock'], `
Which one is alive? | @dog | @rock; @car; @spoon
Which one is NOT alive? | @rock | @cat; @tree; @bird
Which one grows bigger? | @baby | @chair; @ball; @book
Which one needs food? | @rabbit | @car; @lamp; @bed
Which one is alive and green? | @frog | @greensquare; @greenheart; @cucumber
Which one is a toy, not alive? | @teddy | @bear; @dog; @fish
Is a flower alive? | yes | no; only at night | @tulip
Is a car alive? | no | yes; sometimes | @car
Which one breathes? | @fish | @shell; @rock; @bucket
Which one came from an egg? | @chick | @dog; @tree; @car`);

L('living-world', 1, 1, 'Tidy town recycling', 'We sort rubbish so it can be used again. That is called recycling.', ['@bottle', '@book', '@cup'], `
Where does litter go? | in the bin | on the grass; in the pond; in the street
Paper can be... | recycled | eaten; planted; worn | @book
Which one should not go in the sea? | @bottle | @fish; @wave; @shell
We can use a bag again and again. Is that good? | yes | no; only on Mondays | @basket
Turning off the light saves... | energy | apples; water; paper | @bulb
Turning off the tap saves... | water | sand; stones; light | @drop
Which one can we plant to help the Earth? | @seedling | @bottle; @tv; @car
Which is the best way to go to the park nearby? | @bicycle | @plane; @rocket; @ship
Who helps keep the town clean? | everyone | nobody; only dogs; only birds
An old T-shirt can be... | reused | thrown in the sea; eaten; burned | @tshirt`);

L('living-world', 2, 2, 'Minibeast hunt', 'Minibeasts are tiny creatures. Look under leaves and logs to find them.', ['@ladybird', '@snail', '@ant', '@caterpillar'], `
Which minibeast carries its house on its back? | @snail | @ant; @bee; @ladybird
Which one is red with black spots? | @ladybird | @ant; @snail; @caterpillar
Which one makes honey? | @bee | @ant; @snail; @beetle
A caterpillar will turn into a... | @butterfly | @bee; @frog; @snail | @caterpillar
How many legs does an insect have? | 6 | 2; 4; 8
Which one lives in a big busy group? | @ant | @snail; @butterfly; @owl
Which one is NOT a minibeast? | @elephant | @ant; @beetle; @cricket
Which one makes a chirping sound at night? | @cricket | @snail; @ant; @butterfly
Where might we find a beetle? | under a log | in the sky; on the moon; in a cup | @wood
Be kind to minibeasts. We should... | look, not squash | squash them; shout at them; chase them`);

L('animals', 0, 0, 'Morning on the farm', 'On the farm the hen lays eggs, the cow gives milk and the sheep gives wool.', ['@chicken', '@cow', '@sheep', '@pig'], `
Who lays eggs? | @chicken | @cow; @pig; @horse
Who gives us milk? | @cow | @chicken; @duck; @pig
Who gives us wool? | @sheep | @pig; @duck; @dog
Who says "oink"? | @pig | @cow; @sheep; @horse
Who wakes up the farm with "cock-a-doodle-doo"? | @rooster | @pig; @cat; @frog
Who swims in the farm pond? | @duck | @pig; @sheep; @horse
Who pulls the cart? | @horse | @chicken; @cat; @duck
What does the hen sit on? | @egg | @cake; @ball; @moon
How many eggs? | 4 | 3; 5; 2 | @egg @egg @egg @egg
What does the farmer drive? | @tractor | @rocket; @ship; @helicopter`);

L('animals', 1, 0, 'Pet care', 'Pets need food, water, a cosy bed, and gentle hands.', ['@dog', '@cat', '@rabbit', '@fish'], `
What does a pet dog need every day? | water | sweets; a phone; a hat | @dog
How should we stroke a cat? | gently | roughly; never; with a stick | @cat
Which pet lives in water? | @fish | @rabbit; @hamster; @dog
Which pet loves carrots? | @rabbit | @fish; @cat; @parrot
Which pet can talk back to you? | @parrot | @fish; @hamster; @turtle
Which pet has a shell? | @turtle | @dog; @cat; @rabbit
Which pet is very small and runs on a wheel? | @hamster | @horse; @dog; @turtle
A dog wags its tail when it is... | happy | asleep; hungry; wet | @dog
Where does a pet sleep? | @bed | @bath; @tree; @car
What do we use to walk a dog? | a lead | a spoon; a hat; a cup`);

L('animals', 2, 1, 'Safari adventure', 'On safari we see big wild animals that live on the grassy plains.', ['@lion', '@elephant', '@giraffe', '@zebra'], `
Who has the longest neck? | @giraffe | @lion; @zebra; @hippo
Who has black and white stripes? | @zebra | @lion; @elephant; @giraffe
Who has a long trunk? | @elephant | @rhino; @giraffe; @lion
Who is called king of the jungle? | @lion | @zebra; @hippo; @monkey
Who loves to sit in muddy rivers? | @hippo | @giraffe; @zebra; @parrot
Who swings in the trees? | @monkey | @hippo; @elephant; @rhino
Who has a big horn on its nose? | @rhino | @zebra; @monkey; @lion
Which one is the tallest? | @giraffe | @monkey; @lion; @zebra
What do we ride in on safari? | @van | @ship; @rocket; @bicycle
Wild animals should be watched from... | far away | very close; their beds; inside their home`);

L('animals', 3, 1, 'Under the sea', 'Many animals live in the sea: fish, whales, crabs and octopuses.', ['@whale', '@octopus', '@crab', '@fish'], `
Who has eight arms? | @octopus | @crab; @fish; @whale
Who walks sideways on the beach? | @crab | @fish; @dolphin; @whale
Who is the biggest animal in the sea? | @whale | @fish; @crab; @shrimp
Who jumps and plays and clicks? | @dolphin | @crab; @snail; @octopus
Who has sharp teeth? | @shark | @jellyfish; @fish; @turtle
Who looks like a wobbly umbrella? | @jellyfish | @whale; @crab; @seal
Which one is NOT a sea animal? | @lion | @whale; @crab; @octopus
What do fish breathe with? | gills | a nose; ears; a trunk | @fish
Where do sea turtles lay eggs? | on the beach | in a tree; on a cloud; in a car | @turtle
What do we find on the beach? | @shell | @tree; @snowman; @bed`);

L('animals', 4, 2, 'Animal babies', 'Baby animals have special names: a puppy, a kitten, a chick and a calf.', ['@dog', '@cat', '@chick', '@cow'], `
A baby dog is a... | puppy | kitten; calf; chick | @dog
A baby cat is a... | kitten | puppy; lamb; foal | @cat
A baby hen is a... | chick | kitten; calf; cub | @chicken
A baby cow is a... | calf | lamb; puppy; chick | @cow
A baby sheep is a... | lamb | foal; kitten; cub | @sheep
A baby horse is a... | foal | lamb; chick; puppy | @horse
A baby frog is a... | tadpole | kitten; chick; calf | @frog
A baby lion is a... | cub | lamb; puppy; foal | @lion
Which baby hatches from an egg? | @hatchingchick | @dog; @cow; @rabbit
Who looks after baby animals? | their mum and dad | nobody; the moon; a car`);

L('animals', 5, 2, 'Who is awake at night?', 'Some animals sleep in the day and wake up at night. They are nocturnal.', ['@owl', '@bat', '@hedgehog'], `
Which bird hoots at night? | @owl | @chicken; @duck; @parrot
Which animal flies at night and hangs upside down? | @bat | @bee; @owl; @butterfly
Which animal has prickles and snuffles at night? | @hedgehog | @rabbit; @cat; @cow
Which one sleeps all winter? | @bear | @chicken; @bee; @fish
Which one is awake in the day? | @butterfly | @bat; @owl; @hedgehog
Owls have big eyes to see in the... | dark | water; snow; mud | @owl
Which animal is very slow and sleeps in trees? | @sloth | @horse; @monkey; @lion
Fireflies glow at... | night | lunchtime; breakfast; school | @night
A fox looks for food at... | night | noon; breakfast; school | @fox
Animals that wake at night are called... | nocturnal | sleepy; noisy; spotty`);

// ============================== HEALTHY CLINIC ==============================

L('health', 0, 0, 'Wash your hands', 'Wash hands with soap and water before eating and after the toilet.', ['@soap', '@drop', '@hand'], `
What do we use to wash our hands? | @soap | @cake; @pencil; @crayon
When do we wash our hands? | before eating | never; only on birthdays; after sleeping all day
What do we dry our hands with? | a towel | a cake; a sock; a book
Germs are tiny. Can we see them? | no | yes; only at night | @hand
How long should we wash? | while singing a short song | one second; all day; never
After the toilet we... | wash our hands | eat a cake; go to sleep; run outside
When you sneeze, cover your mouth with your... | elbow | hands on food; hat; foot | @sneeze
What makes bubbles when we wash? | @soap | @rock; @key; @spoon
Which one is dirty? | muddy hands | clean hands; a new towel; fresh soap
Clean hands keep us... | healthy | hungry; sleepy; sad`);

L('health', 0, 1, 'Brush, brush, brush', 'Brush your teeth in the morning and before bed, for two minutes.', ['@toothbrush', '@tooth'], `
What do we clean our teeth with? | @toothbrush | @broom; @sponge; @spoon | @tooth
How many times a day should we brush? | 2 | 0; 10; 1 every week
When should we brush? | morning and bedtime | only on Sunday; never; at lunch only
Which food is kind to our teeth? | @apple | @candy; @lollipop; @chocolate
Too many sweets can give us... | a toothache | wings; a rainbow; stronger teeth
Who checks our teeth? | the dentist | the baker; the farmer; the pilot
How long should we brush? | 2 minutes | 2 seconds; 2 hours; 2 days
Which drink is best for teeth? | water | fizzy juice; milkshake; syrup | @drop
After brushing we... | spit out the toothpaste | swallow lots; eat sweets; go outside
Baby teeth fall out and new ones... | grow | fly away; turn blue; sing`);

L('health', 1, 1, 'A rainbow plate', 'Eat many colours of fruit and vegetables every day.', ['@carrot', '@broccoli', '@tomato', '@banana'], `
Which one is a vegetable? | @broccoli | @cake; @candy; @cookie
Which one is a fruit? | @pear | @fries; @pizza; @lollipop
Which colour is a carrot? | #orange | #blue; #purple; #black | @carrot
Which colour is broccoli? | #green | #red; #pink; #white | @broccoli
Which colour is a banana? | #yellow | #green; #black; #blue | @banana
Which one is a "sometimes" food? | @doughnut | @apple; @carrot; @cucumber
What is the best drink when we are thirsty? | water | fizzy drink; syrup; ketchup | @drop
Which one helps our bones grow strong? | @milk | @candy; @fries; @lollipop
How many apples? | 3 | 2; 4; 1 | @apple @apple @apple
Breakfast is the meal we eat in the... | morning | night; afternoon; middle of the night`);

L('health', 2, 1, 'Crossing the road', 'Stop, look and listen before you cross. Always hold a grown-up\'s hand.', ['@trafficlight', '@stopsign', '@car'], `
Before crossing, we... | stop, look and listen | run fast; close our eyes; jump
Whose hand do we hold? | a grown-up's | nobody's; a dog's; a doll's
The light is red. We... | wait | go; run; dance | @trafficlight
The little green person shows. We... | cross carefully | wait forever; sit down; sing loudly
What does this sign say? | stop | go; jump; play | @stopsign
Where do we play ball? | in the park | on the road; in the car park; at the crossing
What do we wear on a bike? | @helmet | @crown; @tophat; @glasses
Where do we sit in the car? | in a car seat | on the roof; in the boot; on the driver
Which one makes a loud warning sound? | @ambulance | @bicycle; @canoe; @kite
We should not talk to strangers. A stranger is... | someone we don't know | Grandma; our teacher; our mum`);

L('health', 3, 0, 'How do I feel?', 'All feelings are okay. Saying how we feel helps others help us.', ['@happy', '@sad', '@angry', '@scared'], `
Your friend shares a toy. You feel... | happy | angry; scared; sick | @teddy
Your ice cream fell down. You might feel... | sad | proud; silly; sleepy | @icecream
You finished a big puzzle. You feel... | proud | sad; scared; angry | @puzzle
There is thunder outside. You might feel... | scared | proud; silly; hungry | @thunder
Someone took your crayon. You might feel... | angry | sleepy; proud; happy | @crayon
It is late and you yawn. You feel... | sleepy | angry; proud; surprised | @night
A surprise party! You feel... | surprised | bored; sick; angry | @partyhat
Your friend is crying. What can you do? | give a hug | laugh; walk away; shout
When you feel angry you can... | take deep breaths | throw toys; hit; shout at people
Who can you tell when you feel sad? | a grown-up you trust | nobody; a stranger; the TV`);

L('health', 4, 1, 'Sleep tight', 'Children need lots of sleep to grow and play.', ['@bed', '@moon', '@teddy'], `
When do we go to bed? | at night | at lunch; at breakfast; in the bath | @moon
Before bed we... | brush our teeth | eat sweets; watch TV all night; run races
What helps us fall asleep? | a bedtime story | loud music; a big cake; jumping
Who do we cuddle in bed? | @teddy | @cactus; @fire; @hammer
Sleeping helps our body... | grow and rest | get hungry; get dirty; shrink
Which one is a sleepy face? | @sleepy | @angry; @laugh; @surprised
What do we wear to bed? | pyjamas | a coat; wellies; a helmet
What sound do we make when sleeping? | @zzz | @drum; @trumpet; @bell
If we don't sleep, we feel... | tired | taller; faster; stronger
What lights the room softly at night? | a night light | the sun; fireworks; a rocket`);

L('health', 4, 2, 'Visit to the doctor', 'Doctors and nurses help us when we are poorly. They are kind.', ['@stethoscope', '@thermometer', '@bandage'], `
What listens to your heartbeat? | @stethoscope | @thermometer; @spoon; @scissors
What checks if you are too hot? | @thermometer | @bandage; @toothbrush; @key
What covers a small cut? | @bandage | @soap; @crown; @ticket
Where do very poorly people go? | @hospital | @school; @castle; @tent
Which vehicle rushes people to hospital? | @ambulance | @tractor; @scooter; @canoe
Medicine is only given by... | a grown-up | yourself; a friend; a pet | @pill
When you have a cold you need... | rest | to run a race; sweets; to swim in snow | @sick
A sick face looks... | poorly | happy; proud; silly | @sick
What do we say to the nurse? | thank you | go away; nothing; boo
Exercise makes our heart... | strong | sad; blue; sleepy | @heart`);

L('health', 3, 2, 'Being a good friend', 'Good friends share, take turns, say kind words and help each other.', ['@hug', '@happy', '@thumbsup'], `
Your friend has no crayon. You can... | share yours | hide yours; laugh; walk away | @crayon
Two children want the slide. They should... | take turns | push; shout; cry forever
Someone falls over. You can... | help them up | laugh; run away; take their toy
A new child is alone. You can... | ask them to play | ignore them; point; whisper
What do we say when we bump someone? | sorry | yay; boo; nothing
What do we say when we get a present? | thank you | go away; more; no | @gift
Which one is kind? | sharing toys | snatching; pushing; shouting
How do we show we're happy for a friend? | clap | frown; stamp; turn away | @clap
If a friend is sad, we can... | give a hug | tease them; take their snack; laugh
Being kind makes everyone feel... | happy | angry; scared; sick`);

// ============================== TIME MUSEUM ==============================

L('history', 0, 0, 'Grandma\'s toy box', 'Long ago children played with wooden toys, kites, spinning tops and yo-yos.', ['@kite', '@yoyo', '@teddy', '@drum'], `
Which toy flies on a string in the wind? | @kite | @yoyo; @teddy; @ball
Which toy goes up and down on a string? | @yoyo | @kite; @ball; @puzzle
Which one is a soft cuddly toy? | @teddy | @drum; @dice; @kite
Grandma's toys were often made of... | wood | screens; plastic batteries; glass
Which toy is newest? | @joystick | @yoyo; @kite; @drum
Which toy did children play long, long ago? | @dice | @joystick; @computer; @phone
Old photos are often... | black and white | glowing; noisy; invisible
Who is older? | @oldwoman | @baby; @child; @girl
Who can tell us about the past? | Grandma and Grandpa | a baby; a puppy; a cloud
Long ago, a game of catch used a... | ball | phone; tablet; TV | @ball`);

L('history', 1, 1, 'Castles and kings', 'Long ago kings and queens lived in big stone castles.', ['@castle', '@crown', '@queen'], `
Where did kings and queens live? | @castle | @tent; @house; @school
What does a king wear on his head? | @crown | @cap; @helmet; @tophat
Castles were made of... | stone | paper; ice; cake | @castle
Long ago, people wrote on... | @scroll | @computer; @phone; @tv
How did people travel long ago? | @horse | @plane; @rocket; @car
At night, castles were lit by... | @candle | @bulb; @tv; @phone
Who rules a kingdom? | @queen | @baby; @frog; @dog
A castle has a moat full of... | water | lemonade; sand; snow
Which one is from long ago? | @castle | @rocket; @computer; @taxi
Which one is from today? | @computer | @scroll; @castle; @candle`);

L('history', 2, 1, 'The first flight', 'Long ago there were no planes. Today we can fly all over the world.', ['@balloonair', '@plane', '@rocket'], `
Which one flies highest, into space? | @rocket | @kite; @balloon; @bird
Which one carries people across the sea in the sky? | @plane | @ship; @bus; @tractor
Before planes, people crossed the sea by... | @ship | @rocket; @helicopter; @plane
Which one can fly and land on a roof? | @helicopter | @ship; @train; @bus
Which one has no engine? | @kite | @plane; @rocket; @helicopter
Which came first, horses or cars? | horses | cars; they came together | @horse @car
Which came first, candles or light bulbs? | candles | light bulbs; they came together | @candle @bulb
Which came first, letters or phones? | letters | phones; they came together | @letter @phone
Who flies the plane? | pilot | baker; dentist; farmer
Which one is the oldest way to travel? | walking | rocket; plane; train`);

L('history', 3, 2, 'Dinosaur dig', 'Dinosaurs lived long, long ago, before any people. We learn about them from fossils.', ['@dinosaur', '@trex', '@bone'], `
Did dinosaurs live long ago or today? | long ago | today; tomorrow | @dinosaur
What do we dig up to learn about dinosaurs? | @bone | @apple; @book; @coin
Which one was a dinosaur? | @trex | @lion; @crocodile; @bear
Did people live at the same time as dinosaurs? | no | yes; only kings
Which animal from today is a little like a dinosaur? | @crocodile | @rabbit; @cat; @sheep
A woolly animal from long ago was the... | @mammoth | @elephant; @sheep; @hippo
A big bird that disappeared long ago was the... | @dodo | @duck; @owl; @parrot
Where do we see dinosaur bones today? | in a museum | at the shop; on the bus; in the sea
Which tool helps scientists dig? | brush | spoon of soup; pillow; balloon
Some dinosaurs laid... | @egg | @cake; @star; @ball`);

L('history', 4, 0, 'My day in order', 'Our day happens in order: wake up, breakfast, play, lunch, bath and bed.', ['@sunrise', '@sun', '@night'], `
What do we do first in the morning? | wake up | go to bed; have a bath; eat dinner | @sunrise
After waking up we eat... | breakfast | dinner; supper; midnight snack
What comes last in the day? | go to bed | wake up; eat breakfast; go to school | @bed
We have lunch in the... | middle of the day | middle of the night; morning before waking; bath
When is the sky dark? | night | lunchtime; morning; afternoon
Which comes first? | put socks on | put shoes on; tie shoes; walk outside
Which comes first? | wash hands | eat dinner; clean plate; go to bed
Yesterday was before... | today | tomorrow; next week; later
Tomorrow comes after... | today | yesterday; last week; long ago
What do we do after a bath? | dry off | get in the bath; get dirty; dig mud`);

// ============================== ART STUDIO ==============================

L('colours', 0, 0, 'Colours at the market', 'Fruit and vegetables come in every colour of the rainbow.', ['@apple', '@banana', '@grapes', '@kiwi'], `
What colour is this apple? | #red | #blue; #purple; #black | @apple
What colour is this banana? | #yellow | #red; #blue; #pink | @banana
What colour are these grapes? | #purple | #yellow; #orange; #white | @grapes
What colour is the inside of a kiwi? | #green | #blue; #black; #pink | @kiwi
What colour is an orange? | #orange | #blue; #black; #grey | @orange
Which fruit is red? | @strawberry | @banana; @pear; @lemon
Which fruit is yellow? | @lemon | @cherries; @grapes; @blueberries
Which one is green? | @cucumber | @carrot; @tomato; @banana
Which one is blue? | @blueberries | @tomato; @carrot; @lemon
Which one is white? | @milk | @carrot; @cherries; @broccoli`);

L('colours', 3, 1, 'Paint a rainbow', 'A rainbow has red, orange, yellow, green, blue and purple.', ['@rainbow', '#red', '#yellow', '#blue'], `
Which colour is at the top of a rainbow? | #red | #green; #blue; #black | @rainbow
Which colour comes after red in the rainbow? | #orange | #blue; #green; #grey
Which colour is in the rainbow? | #green | #brown; #black; #grey
Which colour is NOT in the rainbow? | #brown | #red; #yellow; #blue
Red and yellow make... | #orange | #green; #purple; #pink | #red #yellow
Blue and yellow make... | #green | #orange; #purple; #pink | #blue #yellow
Red and blue make... | #purple | #green; #orange; #yellow | #red #blue
What tool do we paint with? | @paintbrush | @spoon; @fork; @key
Where do we mix our paints? | @palette | @bed; @shoe; @bus
When do we see a rainbow? | after rain when the sun shines | at midnight; in a cave; under the sea`);

L('colours', 5, 2, 'Colours in nature', 'Nature is full of colours: green grass, blue sky, white snow.', ['@leaf', '@wave', '@snowflake'], `
What colour is the sky on a sunny day? | #blue | #green; #red; #brown
What colour is grass? | #green | #purple; #orange; #pink
What colour is snow? | #white | #black; #green; #red | @snowflake
What colour is a flamingo? | #pink | #green; #blue; #black | @flamingo
What colour is a crow? | #black | #yellow; #pink; #green
What colour is mud? | #brown | #blue; #yellow; #pink
What colour is the sea? | #blue | #orange; #pink; #brown | @wave
What colour is a sunflower? | #yellow | #blue; #black; #purple | @sunflower
What colour is fire? | #orange | #blue; #green; #purple | @fire
What colour is an elephant? | #grey | #pink; #yellow; #green | @elephant`);

L('music-art', 0, 0, 'The marching band', 'A band plays many instruments: drums, trumpets, and more.', ['@drum', '@trumpet', '@guitar', '@piano'], `
Which one do we bang? | @drum | @trumpet; @violin; @piano
Which one do we blow? | @trumpet | @drum; @guitar; @piano
Which one has strings to strum? | @guitar | @drum; @trumpet; @bell
Which one has black and white keys? | @piano | @violin; @drum; @guitar
Which one goes ding-ding? | @bell | @drum; @guitar; @piano
Which one is played with a bow? | @violin | @drum; @trumpet; @piano
Which one is LOUD? | @drum | @feather; @leaf; @bubble
What do we sing into? | @microphone | @shoe; @cup; @bowl
Clapping is music with our... | hands | feet; eyes; nose | @clap
What do music notes look like? | @notes | @star; @heart; @cloud`);

L('music-art', 1, 1, 'My art box', 'Artists use crayons, paint, scissors and glue to make pictures.', ['@crayon', '@paintbrush', '@scissors', '@palette'], `
What do we draw with? | @crayon | @spoon; @fork; @sock
What do we cut paper with? | @scissors | @paintbrush; @crayon; @book
What do we paint with? | @paintbrush | @scissors; @spoon; @key
What holds many paint colours? | @palette | @bucket; @cup; @tophat
We hold scissors carefully and... | walk, never run | run fast; throw them; point at faces
What do we draw on? | paper | the wall; the table; the dog
After painting we... | wash our brushes | eat the paint; hide them; leave a mess
Which one makes a thin line? | @pencil | @sponge; @bucket; @broom
A picture of a face is a... | portrait | sandwich; tree; puzzle
When we finish our art we feel... | proud | angry; sick; scared | @proud`);

// ============================== STORY LIBRARY ==============================

L('reading', 1, 0, 'The three little words', 'Short words have pictures. Read the word and find the picture.', ['@cat', '@dog', '@sun'], `
Find "cat". | @cat | @dog; @pig; @cow
Find "dog". | @dog | @cat; @frog; @fox
Find "sun". | @sun | @moon; @star; @cloud
Find "bus". | @bus | @car; @train; @ship
Find "cup". | @cup | @bowl; @spoon; @fork
Which word is "cat"? | cat | cot; cut; cap | @cat
Which word is "pig"? | pig | big; peg; pin | @pig
Which word is "hat"? | hat | hot; hit; ham | @tophat
Which word is "bed"? | bed | bad; bud; red | @bed
Which word is "fox"? | fox | box; fix; fog | @fox`);

L('reading', 3, 1, 'Story: the lost ball', 'Listen to the story. Sam has a red ball. The ball rolls into the pond. A duck pushes it back. Sam says thank you.', ['@ball', '@duck', '@boy'], `
What did Sam have? | @ball | @kite; @book; @cake
What colour was the ball? | #red | #blue; #green; #yellow
Where did the ball roll? | into the pond | up a tree; into a shop; onto the moon
Who helped? | @duck | @cat; @lion; @whale
What did the duck do? | pushed it back | ate it; popped it; took it home
What did Sam say? | thank you | go away; nothing; boo
How did Sam feel at the end? | happy | angry; scared; sick
Where do ducks swim? | pond | desert; sky; oven
Who is the story about? | @boy | @girl; @oldman; @baby
What happened first? | the ball rolled away | Sam said thank you; the duck helped; Sam went home`);

L('reading', 5, 2, 'Story: the brave little seed', 'Listen. A tiny seed was scared of the dark soil. Rain gave it a drink. The sun kept it warm. It grew into a tall sunflower and was not scared any more.', ['@seedling', '@raincloud', '@sun', '@sunflower'], `
Who is the story about? | a seed | a dog; a king; a car
Why was the seed scared? | the soil was dark | it was cold; a cat came; it was lost
What gave the seed a drink? | @raincloud | @sun; @moon; @star
What kept it warm? | @sun | @snowflake; @moon; @wind
What did the seed grow into? | @sunflower | @tree; @cactus; @mushroom
How did the seed feel at the end? | brave | scared; angry; sleepy
What came first? | a seed | a flower; a tree; a fruit
Which word means "not scared"? | brave | sad; tiny; dark
What colour is a sunflower? | #yellow | #blue; #black; #grey
What do plants need? | water and sun | sweets and toys; TV; shoes`);

L('rhymes', 1, 0, 'Rhyme in the park', 'Rhyming words sound the same at the end: cat, hat, bat.', ['@cat', '@tophat', '@bat'], `
What rhymes with cat? | @tophat | @dog; @sun; @cup | @cat
What rhymes with frog? | @dog | @cat; @bee; @fish | @frog
What rhymes with bee? | @tree | @cat; @ball; @duck | @bee
What rhymes with goat? | boat | cake; shoe; ship | @goat
What rhymes with sun? | bun | sock; hat; cup | @sun
What rhymes with star? | car | moon; sky; tree | @star
What rhymes with mouse? | house | cat; cheese; bed | @mouse
What rhymes with snake? | cake | snail; bed; sock | @snake
What rhymes with fish? | dish | bird; frog; sea | @fish
What rhymes with clock? | sock | bell; hand; time | @alarmclock`);

L('opposites', 1, 0, 'Opposite day', 'Opposites are as different as can be: big and small, hot and cold.', ['@elephant', '@mouse'], `
The opposite of big is... | small | huge; tall; long | @elephant
The opposite of hot is... | cold | warm; sunny; red | @fire
The opposite of up is... | down | over; top; high
The opposite of day is... | night | sun; morning; light | @sun
The opposite of happy is... | sad | glad; funny; silly | @happy
The opposite of fast is... | slow | quick; running; zoom | @rocket
The opposite of wet is... | dry | rainy; water; soggy | @drop
The opposite of open is... | closed | wide; door; out
The opposite of full is... | empty | lots; heavy; big
The opposite of loud is... | quiet | noisy; drum; shout | @drum`);

L('word-play', 1, 1, 'Sort the shopping', 'Things that go together make a group: fruits, animals, clothes.', ['@apple', '@dog', '@sock'], `
Which one is a fruit? | @pear | @sock; @dog; @bus
Which one is an animal? | @horse | @apple; @tophat; @car
Which one is clothing? | @sock | @apple; @frog; @cup
Which one does NOT belong: apple, pear, banana, car? | @car | @apple; @pear; @banana
Which one does NOT belong: dog, cat, cow, spoon? | @spoon | @dog; @cat; @cow
Which one does NOT belong: hat, sock, coat, carrot? | @carrot | @tophat; @sock; @coat
Which one goes with a cup? | @teapot | @shoe; @tree; @ball
Which one goes with a sock? | @shoe | @cup; @pear; @ship
Which one goes with a toothbrush? | toothpaste | jam; mud; paint | @toothbrush
Which one goes with a pencil? | paper | soup; grass; water | @pencil`);

L('letters', 2, 0, 'Letters in my name', 'Every name starts with a capital letter.', ['A', 'B', 'C'], `
Which is a capital A? | A | a; B; d
Which is a small b? | b | B; d; p
Which letter comes first in the alphabet? | A | B; Z; M
Which letter comes after A? | B | C; Z; A
Which letter comes after B? | C | A; D; Z
Names start with a... | capital letter | small letter; number; dot
"Sam" starts with... | S | M; A; T
"Ada" starts with... | A | D; S; B
Which one is a letter? | K | 7; +; 3
Which one is a number? | 5 | K; M; B`);

L('sounds', 2, 1, 'I spy with my little eye', 'Listen to the first sound. "Ball" starts with "b".', ['@ball', '@sun', '@moon'], `
Which one starts with "b"? | @ball | @sun; @cat; @fish
Which one starts with "s"? | @sun | @ball; @moon; @dog
Which one starts with "m"? | @moon | @sun; @cake; @bus
Which one starts with "c"? | @cat | @dog; @pig; @sun
Which one starts with "d"? | @dog | @cat; @bee; @fish
Which one starts with "f"? | @fish | @ball; @cup; @moon
Which one starts with "a"? | @apple | @egg; @bus; @sun
Which one starts with "t"? | @tree | @ball; @cat; @moon
Which one starts with "p"? | @pig | @dog; @cow; @tophat
Which one starts with "r"? | @rabbit | @lion; @bear; @fox`);

// ============================== NUMBER BANK ==============================

L('count-things', 1, 0, 'Picnic counting', 'We count by touching each thing once and saying the numbers in order.', ['@sandwich', '@apple', '@juice'], `
How many sandwiches? | 2 | 1; 3; 4 | @sandwich @sandwich
How many apples? | 3 | 2; 4; 5 | @apple @apple @apple
How many cupcakes? | 1 | 2; 3; 0 | @cupcake
How many ants came to the picnic? | 4 | 3; 5; 2 | @ant @ant @ant @ant
How many cookies? | 5 | 4; 6; 3 | @cookie @cookie @cookie @cookie @cookie
Two friends each get one juice. How many juices? | 2 | 1; 3; 4 | @juice @juice
There are 3 children and 3 cakes. Does everyone get one? | yes | no; only two
One bee buzzes by. How many bees? | 1 | 0; 2; 3 | @bee
How many bananas? | 3 | 2; 4; 6 | @banana @banana @banana
Count the strawberries. | 4 | 3; 5; 2 | @strawberry @strawberry @strawberry @strawberry`);

L('count-things', 4, 1, 'Pond counting', 'Count the animals at the pond. Touch each one and say a number.', ['@duck', '@frog', '@fish'], `
How many ducks? | 5 | 4; 6; 3 | @duck @duck @duck @duck @duck
How many frogs? | 3 | 2; 4; 5 | @frog @frog @frog
How many fish? | 6 | 5; 7; 4 | @fish @fish @fish @fish @fish @fish
One frog jumps in. Now how many? | 4 | 3; 5; 2 | @frog @frog @frog @frog
How many snails? | 2 | 1; 3; 4 | @snail @snail
How many dragonflies? None! The number for none is... | 0 | 1; 2; 10
How many lotus flowers? | 7 | 6; 8; 5 | @lotus @lotus @lotus @lotus @lotus @lotus @lotus
How many turtles? | 1 | 2; 0; 3 | @turtle
How many ducks and frogs together? | 4 | 3; 5; 2 | @duck @duck @frog @frog
Count the bees. | 8 | 7; 9; 6 | @bee @bee @bee @bee @bee @bee @bee @bee`);

L('adding', 1, 1, 'Birthday party adding', 'Adding means putting groups together to make more.', ['@balloon', '@gift', '@cake'], `
2 balloons and 1 more balloon. How many? | 3 | 2; 4; 5 | @balloon @balloon t:+ @balloon
1 gift and 1 more gift. How many? | 2 | 1; 3; 4 | @gift t:+ @gift
3 candles and 2 more. How many? | 5 | 4; 6; 3 | @candle @candle @candle t:+ @candle @candle
4 friends and 1 more friend comes. How many? | 5 | 4; 6; 3
2 cupcakes and 2 cupcakes. How many? | 4 | 3; 5; 2 | @cupcake @cupcake t:+ @cupcake @cupcake
1 + 2 = ? | 3 | 2; 4; 1
3 + 3 = ? | 6 | 5; 7; 4
5 + 1 = ? | 6 | 5; 7; 4
0 + 4 = ? | 4 | 0; 5; 3
2 hats and 3 hats. How many? | 5 | 4; 6; 3 | @partyhat @partyhat t:+ @partyhat @partyhat @partyhat`);

L('taking-away', 1, 1, 'Five little ducks', 'Taking away means some go away, so there are fewer.', ['@duck', '@duck', '@duck'], `
5 ducks. 1 swims away. How many are left? | 4 | 5; 3; 6 | @duck @duck @duck @duck @duck
4 ducks. 1 swims away. How many are left? | 3 | 4; 2; 5 | @duck @duck @duck @duck
3 apples. You eat 1. How many left? | 2 | 3; 1; 4 | @apple @apple @apple
5 balloons. 2 pop! How many left? | 3 | 2; 4; 5 | @balloon @balloon @balloon @balloon @balloon
6 cookies. Dad eats 1. How many left? | 5 | 6; 4; 7 | @cookie @cookie @cookie @cookie @cookie @cookie
2 birds. 2 fly away. How many left? | 0 | 1; 2; 4 | @bird @bird
5 - 1 = ? | 4 | 5; 3; 6
4 - 2 = ? | 2 | 3; 1; 6
6 - 3 = ? | 3 | 2; 4; 9
3 - 0 = ? | 3 | 0; 2; 4`);

L('comparing', 0, 0, 'Who has more?', 'More means a bigger number. Fewer means a smaller number.', ['@apple', '@apple', '@pear'], `
Which is more: 3 or 1? | 3 | 1; they are the same
Which is fewer: 2 or 5? | 2 | 5; they are the same
Mia has 4 sweets. Leo has 2. Who has more? | Mia | Leo; same
Are there more cats or dogs? | cats | dogs; same | @cat @cat @cat @dog
Are there more fish or crabs? | crabs | fish; same | @fish @crab @crab @crab
Which is the biggest number? | 9 | 2; 5; 7
Which is the smallest number? | 1 | 4; 6; 8
3 cups and 3 spoons. More cups, more spoons or the same? | same | cups; spoons
Which group has more? | 5 stars | 2 stars; 3 stars; 1 star
Which group has fewer? | 1 moon | 3 moons; 4 moons; 5 moons`);

L('numerals', 2, 1, 'Number line hop', 'Numbers come in order: 1, 2, 3, 4, 5. Each one is one more.', ['1', '2', '3'], `
What comes after 3? | 4 | 2; 5; 3
What comes before 5? | 4 | 6; 3; 5
What comes after 7? | 8 | 6; 9; 7
What number is between 1 and 3? | 2 | 4; 0; 5
What number is between 5 and 7? | 6 | 8; 4; 3
Which number is one more than 9? | 10 | 8; 11; 9
Frog is on 2 and hops 1. Where is he now? | 3 | 1; 4; 2 | @frog
Bunny is on 4 and hops 2. Where is she now? | 6 | 5; 7; 4 | @rabbit
Count back: 5, 4, 3, ... | 2 | 1; 6; 4
Count on: 6, 7, 8, ... | 9 | 10; 7; 5`);

L('skip-counting', 1, 2, 'Pairs of socks', 'Socks come in twos. Counting in twos: 2, 4, 6, 8, 10.', ['@sock', '@sock'], `
How many socks in 1 pair? | 2 | 1; 3; 4 | @sock @sock
How many socks in 2 pairs? | 4 | 3; 5; 2
How many socks in 3 pairs? | 6 | 5; 4; 8
Count in twos: 2, 4, 6, ... | 8 | 7; 9; 10
How many eyes on 2 cats? | 4 | 2; 3; 6 | @cat @cat
How many fingers on 2 hands? | 10 | 5; 8; 12 | @hand @hand
Count in fives: 5, 10, ... | 15 | 11; 12; 20
Count in tens: 10, 20, ... | 30 | 21; 40; 25
How many wheels on 2 bikes? | 4 | 2; 3; 6 | @bicycle @bicycle
How many shoes for 3 children? | 6 | 3; 5; 9`);

// ============================== SHAPE WORKSHOP ==============================

L('shapes', 1, 0, 'Shapes around the house', 'Shapes are all around us: a round clock, a square window, a triangle roof.', ['s:circle', 's:square', 's:triangle'], `
A clock is shaped like a... | circle | square; triangle; star | @alarmclock
A roof is shaped like a... | triangle | circle; heart; oval | @house
Which one is a circle? | s:circle | s:square; s:triangle; s:star
Which one is a square? | s:square | s:circle; s:triangle; s:heart
Which one is a triangle? | s:triangle | s:square; s:circle; s:star
A pizza slice looks like a... | triangle | square; circle; heart | @pizza
A dice is shaped like a... | cube | ball; cone; heart | @dice
A ball is shaped like a... | sphere | cube; cone; triangle | @ball
How many sides does a triangle have? | 3 | 4; 2; 5 | s:triangle
How many sides does a square have? | 4 | 3; 5; 6 | s:square`);

L('patterns', 1, 0, 'Bead necklace', 'A pattern repeats. Red, blue, red, blue — what comes next?', ['#red', '#blue', '#red', '#blue'], `
Red, blue, red, blue, ... | #red | #blue; #green; #yellow | #red #blue #red #blue
Yellow, green, yellow, green, ... | #yellow | #green; #red; #blue | #yellow #green #yellow #green
Sun, moon, sun, moon, ... | @sun | @moon; @star; @cloud | @sun @moon @sun @moon
Cat, dog, cat, dog, ... | @cat | @dog; @fish; @bird | @cat @dog @cat @dog
Apple, apple, pear, apple, apple, ... | @pear | @apple; @banana; @cherries | @apple @apple @pear @apple @apple
Big, small, big, small, ... | big | small; tiny; medium
Clap, stamp, clap, stamp, ... | clap | stamp; jump; nod
1, 2, 1, 2, ... | 1 | 2; 3; 0
Star, heart, star, heart, ... | @star | @heart; @moon; @sun | @star @heart @star @heart
Red, red, blue, red, red, ... | #blue | #red; #green; #yellow | #red #red #blue #red #red`);

L('measuring', 1, 0, 'Big, bigger, biggest', 'We can compare things: which is big, which is small, which is long.', ['@elephant', '@dog', '@mouse'], `
Which one is the biggest? | @elephant | @mouse; @cat; @rabbit
Which one is the smallest? | @ant | @dog; @horse; @cow
Which one is the tallest? | @giraffe | @pig; @duck; @frog
Which one is the heaviest? | @whale | @fish; @bird; @feather
Which one is the lightest? | @feather | @rock; @anchor; @elephant
Which one is the fastest? | @rocket | @snail; @turtle; @sloth
Which one is the slowest? | @snail | @horse; @rocket; @plane
Which one is longest? | @snake | @ant; @mouse; @ladybird
Which one holds the most water? | @bath | @cup; @spoon; @bowl
A ruler helps us measure how... | long something is | loud it is; tasty it is; happy it is`);

L('time', 1, 1, 'A week of fun', 'There are 7 days in a week. Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday.', ['@alarmclock', '@sun', '@moon'], `
How many days are in a week? | 7 | 5; 10; 12
Which day comes after Monday? | Tuesday | Sunday; Friday; Wednesday
Which day comes after Friday? | Saturday | Thursday; Monday; Sunday
Which day comes before Sunday? | Saturday | Monday; Friday; Tuesday
Which day is the first school day? | Monday | Saturday; Sunday; Friday
What do we use to tell the time? | @alarmclock | @spoon; @tophat; @shoe
Which takes longer: a sneeze or a night's sleep? | a night's sleep | a sneeze; the same
Which takes a short time? | a clap | a holiday; a week; a year
Your birthday comes once a... | year | day; minute; hour | @cake
How many months in a year? | 12 | 7; 10; 4`);
