// Hand-written lessons, part 2 (same one-line format as handmade.mjs).
export function more(L) {

// ---- thinking and problem solving ----
L('comparing', 1, 1, 'Fair shares', 'Fair means everyone gets the same amount.', ['@cookie', '@cookie'], `
2 children, 2 cookies. Is it fair if each gets 1? | yes | no; only on Fridays | @cookie @cookie
Tom has 3 grapes, Ana has 1. Is that fair? | no | yes; maybe | @grapes
Tom has 3 grapes, Ana has 1. How many should Tom give Ana to be fair? | 1 | 2; 3; 0
4 apples for 2 friends. How many each? | 2 | 1; 3; 4 | @apple @apple @apple @apple
6 sweets for 2 friends. How many each? | 3 | 2; 4; 6
Which plate has more? | 4 strawberries | 2 strawberries; 1 strawberry; 3 strawberries
Which jar has fewer? | 1 cookie | 3 cookies; 5 cookies; 4 cookies
5 and 5. Which is more? | they are the same | the first; the second
Which is more, 10 or 7? | 10 | 7; same
We have 3 cups and 4 children. Do we need more cups? | yes, 1 more | no; yes, 4 more | @cup @cup @cup`);

L('adding', 3, 2, 'Shop keeper sums', 'In a shop we add prices together. Each coin is 1.', ['@coin', '@apple', '@cart'], `
An apple costs 2 coins. A pear costs 1. Together? | 3 | 2; 4; 1 | @apple @pear
A cake costs 3 coins. A juice costs 2. Together? | 5 | 4; 6; 3 | @cake @juice
You have 2 coins and find 2 more. How many? | 4 | 3; 5; 2 | @coin @coin
A ball costs 4 coins. You have 4. Can you buy it? | yes | no; only half | @ball
A kite costs 5 coins. You have 3. How many more do you need? | 2 | 1; 3; 5 | @kite
2 + 2 + 1 = ? | 5 | 4; 6; 3
3 + 4 = ? | 7 | 6; 8; 5
6 + 2 = ? | 8 | 7; 9; 6
5 + 5 = ? | 10 | 9; 11; 8
Double 3 is... | 6 | 5; 3; 9`);

L('taking-away', 3, 2, 'The hungry caterpillar', 'When something is eaten, there are fewer left.', ['@caterpillar', '@apple', '@strawberry'], `
The caterpillar had 5 leaves and ate 2. How many left? | 3 | 2; 4; 5 | @caterpillar
There were 4 apples. The caterpillar ate 1. How many left? | 3 | 4; 2; 5 | @apple @apple @apple @apple
6 strawberries, 3 eaten. How many left? | 3 | 2; 4; 6 | @strawberry @strawberry @strawberry @strawberry @strawberry @strawberry
7 cherries, 2 eaten. How many left? | 5 | 4; 6; 3
10 - 1 = ? | 9 | 8; 10; 11
8 - 4 = ? | 4 | 3; 5; 2
7 - 7 = ? | 0 | 1; 7; 14
9 - 3 = ? | 6 | 5; 7; 3
Which is fewer after eating: before or after? | after | before; same
The caterpillar ate so much, it turned into a... | @butterfly | @bee; @frog; @snail`);

L('numerals', 4, 2, 'House numbers', 'Houses on a street have numbers in order, so the postman can find them.', ['@house', '@mailbox', '@letter'], `
House 3 is next to house 2 and house... | 4 | 5; 1; 6 | @house
The postman goes 1, 2, 3. Next house? | 4 | 5; 6; 2 | @mailbox
Which house number is biggest? | 12 | 2; 9; 10
Which number is ten? | 10 | 1; 100; 01
Which number is twelve? | 12 | 21; 2; 102
Which number comes just before 20? | 19 | 21; 18; 10
Which number is between 13 and 15? | 14 | 16; 12; 11
Count back from 10: 10, 9, 8, ... | 7 | 6; 9; 11
Which is more: 15 or 51? | 51 | 15; same
A letter for house 6. Which house? | 6 | 9; 5; 7 | @letter`);

L('patterns', 3, 1, 'Music patterns', 'Patterns can be sounds too: clap, clap, stamp.', ['@clap', '@drum', '@bell'], `
Clap, clap, stamp, clap, clap, ... | stamp | clap; jump; sing
Drum, bell, drum, bell, ... | @drum | @bell; @guitar; @piano | @drum @bell @drum @bell
Ding, dong, ding, dong, ... | ding | dong; boom; tick
Loud, quiet, loud, quiet, ... | loud | quiet; silent; slow
Fast, slow, fast, slow, ... | fast | slow; stop; up
Up, down, up, down, ... | up | down; left; jump
Tick, tock, tick, tock, ... | tick | tock; bang; ring | @alarmclock
High, low, high, low, ... | high | low; middle; soft
1, 2, 3, 1, 2, 3, 1, ... | 2 | 1; 3; 4
A, B, A, B, A, ... | B | A; C; D`);

L('patterns', 5, 2, 'Growing patterns', 'Some patterns grow: 1, 2, 3, 4. Each step adds one more.', ['1', '2', '3'], `
1, 2, 3, 4, ... | 5 | 4; 6; 1
2, 4, 6, ... | 8 | 7; 10; 9
10, 20, 30, ... | 40 | 31; 50; 35
5, 4, 3, 2, ... | 1 | 0; 3; 6
1, 3, 5, 7, ... | 9 | 8; 10; 11
One star, two stars, three stars. Next? | four stars | three stars; two stars; one star
A, B, C, D, ... | E | F; A; G
Monday, Tuesday, Wednesday, ... | Thursday | Friday; Monday; Sunday
Baby, child, grown-up, ... | old person | baby; child; puppy
Seed, sprout, flower, ... | fruit | seed; rock; snow`);

L('shapes', 3, 1, 'Shape monsters', 'Shapes are named by their sides and corners.', ['s:circle', 's:rectangle', 's:star'], `
Which shape has no corners? | s:circle | s:square; s:triangle; s:rectangle
Which shape has 5 points? | s:star | s:circle; s:square; s:heart
Which shape is long with 4 sides? | s:rectangle | s:circle; s:triangle; s:star
Which shape means love? | s:heart | s:square; s:triangle; s:circle
A door is shaped like a... | rectangle | circle; triangle; star | @door
A coin is shaped like a... | circle | square; triangle; rectangle | @coin
How many corners does a square have? | 4 | 3; 2; 5
How many corners does a circle have? | 0 | 1; 4; 3
An ice cream cone looks like a... | cone | cube; sphere; square | @icecream
A tent looks like a... | triangle | circle; heart; oval | @tent`);

L('measuring', 3, 2, 'Fill it up', 'Full means no more fits. Empty means nothing inside. Half full is in the middle.', ['@cup', '@bucket', '@bath'], `
Which holds more water: a cup or a bath? | bath | cup; same | @cup @bath
Which holds less: a spoon or a bucket? | spoon | bucket; same | @spoon @bucket
A glass with nothing in it is... | empty | full; heavy; hot
A glass with water to the top is... | full | empty; half; light
Which is heavier: a cat or an elephant? | elephant | cat; same
Which is longer: a pencil or a bus? | bus | pencil; same
Which is shorter: a giraffe or a duck? | duck | giraffe; same
Which takes longer: walking to the moon or walking to the door? | to the moon | to the door; same
Which is lighter: a balloon or a rock? | balloon | rock; same
To measure how heavy something is, we use... | scales | a spoon; a clock; a hat`);

L('solids', 0.5, 2, '3D shape hunt', 'Solid shapes are not flat. A ball is a sphere, a dice is a cube, a can is a cylinder.', ['s:sphere', 's:cube', 's:cone'], `
A football is a... | sphere | cube; cone; cylinder | @football
A dice is a... | cube | sphere; cone; cylinder | @dice
A party hat is a... | cone | cube; sphere; cylinder | @partyhat
A drum is a... | cylinder | cube; sphere; cone | @drum
Which one can roll? | sphere | cube; flat square; triangle
Which one can stack well? | cube | sphere; ball; bubble
Which one is flat? | circle | sphere; cube; cone
Which one is solid? | sphere | circle; square; triangle
A globe is shaped like a... | sphere | cube; cone; triangle | @globe
A box is shaped like a... | cube | sphere; cone; circle | @gift`);

L('time', 3, 2, 'Seasons song', 'There are four seasons: spring, summer, autumn and winter.', ['@cherryblossom', '@sun', '@mapleleaf', '@snowman'], `
In which season do flowers bloom? | spring | winter; autumn; never | @cherryblossom
In which season is it hottest? | summer | winter; spring; autumn | @sun
In which season do leaves fall? | autumn | spring; summer; never | @mapleleaf
In which season might it snow? | winter | summer; spring; autumn | @snowman
How many seasons are there? | 4 | 2; 7; 12
What comes after winter? | spring | autumn; summer; winter
What comes after summer? | autumn | spring; winter; summer
When do we go to the beach? | summer | winter; night; never | @wave
When do we wear our warmest coat? | winter | summer; spring; never | @coat
Which month has a new year? | January | July; May; October`);

L('time', 5, 2, 'Clock o\'clock', 'When the long hand points to 12, it is o\'clock. The short hand shows the hour.', ['k:3:0', 'k:6:0'], `
What time is it? | 3 o'clock | 6 o'clock; 12 o'clock; 9 o'clock | k:3:0
What time is it? | 6 o'clock | 3 o'clock; 9 o'clock; 12 o'clock | k:6:0
What time is it? | 9 o'clock | 3 o'clock; 6 o'clock; 12 o'clock | k:9:0
What time is it? | 12 o'clock | 6 o'clock; 3 o'clock; 1 o'clock | k:12:0
The short hand shows the... | hour | minute; day; year
The long hand points to 12 at... | o'clock | half past; bedtime only; lunch only
School starts in the... | morning | night; midnight; never
We eat lunch at about... | 12 o'clock | 3 in the night; 6 in the morning; 9 at night
One hour is longer than one... | minute | day; week; year
Which has hands but no fingers? | @alarmclock | @gloves; @hand; @foot`);

// ---- reading and language ----
L('reading', 6, 2, 'Story: Penny saves up', 'Listen. Penny wanted a kite. It cost 5 coins. She saved 1 coin every day. After 5 days she bought the kite and flew it in the park.', ['@coin', '@kite'], `
What did Penny want? | @kite | @ball; @teddy; @cake
How much did the kite cost? | 5 coins | 1 coin; 10 coins; 2 coins
How many coins did she save each day? | 1 | 2; 5; 0
How many days did she save? | 5 | 1; 2; 10
Where did she fly the kite? | in the park | in the bath; at school; in bed
Saving means... | keeping money for later | spending it all; losing it; eating it
How did Penny feel at the end? | happy | angry; scared; sad
What does a kite need to fly? | wind | rain; snow; mud | @wind
What came first? | Penny saved coins | Penny flew the kite; Penny bought the kite
Penny waited and saved. She was... | patient | greedy; grumpy; lazy`);

L('reading', 7, 2, 'Story: the cat who could not sleep', 'Listen. Milo the cat could not sleep. The dog was snoring. The owl was hooting. So Milo moved to a quiet basket in the kitchen and fell fast asleep.', ['@cat', '@dog', '@owl', '@basket'], `
What is the cat's name? | Milo | Max; Sam; Penny
Why could Milo not sleep? | it was noisy | he was hungry; he was wet; he was cold
Who was snoring? | @dog | @owl; @cat; @fish
Who was hooting? | @owl | @dog; @duck; @cow
Where did Milo go? | to a quiet basket | up a tree; to the pond; outside
Which room was the basket in? | the kitchen | the bathroom; the garden; the car
What did Milo do at the end? | fell asleep | ran away; ate dinner; sang
Snoring is a sound made while... | sleeping | eating; swimming; reading
Which word means "not noisy"? | quiet | loud; fast; tall
What time of day is the story? | night | lunchtime; morning; afternoon`);

L('word-play', 2, 2, 'One or many?', 'One cat, two cats. One mouse, two mice. Some words change when there are many.', ['@mouse', '@mouse'], `
One cat, two... | cats | cat; catties; mices
One mouse, two... | mice | mouses; mouse; meese | @mouse @mouse
One foot, two... | feet | foots; feets; foot | @foot
One child, many... | children | childs; childrens; child
One sheep, two... | sheep | sheeps; shoop; sheepies | @sheep
One box, two... | boxes | boxs; boxen; box
One baby, two... | babies | babys; babyes; baby | @baby
One tooth, many... | teeth | tooths; teeths; tooth | @tooth
One fish, three... | fish | fishs; fishy; fishies
One leaf, many... | leaves | leafs; leafes; leaf | @leaf`);

L('word-play', 0.5, 1, 'Action words', 'Action words tell us what someone is doing: run, jump, swim, eat.', ['@fish', '@bird', '@rabbit'], `
What does a fish do? | swim | fly; read; climb | @fish
What does a bird do? | fly | swim; dig; bark | @bird
What does a rabbit do? | hop | fly; swim; moo | @rabbit
What do we do with a book? | read | eat; wear; drink | @book
What do we do with a cake? | eat | read; wear; throw | @cake
What do we do with a ball? | kick | eat; read; wear | @football
What do we do in bed? | sleep | swim; cook; drive | @bed
What does a dog do? | bark | moo; quack; hoot | @dog
What do we do with a crayon? | draw | eat; drink; wear | @crayon
What do we do at the piano? | play music | sleep; eat; swim | @piano`);

L('opposites', 2, 1, 'Opposites at the playground', 'At the playground we go up and down, in and out, fast and slow.', ['@child', '@ball'], `
The swing goes forward and... | backward | up; fast; round
We climb up the slide ladder and slide... | down | up; sideways; over
The opposite of in is... | out | inside; under; on
The opposite of push is... | pull | shove; kick; throw
The opposite of start is... | finish | begin; go; run
The opposite of high is... | low | tall; up; top
The opposite of hard is... | soft | rock; heavy; strong | @rock
The opposite of noisy is... | quiet | loud; shout; drum
The opposite of first is... | last | one; start; early
The opposite of awake is... | asleep | up; happy; awake | @sleepy`);

L('rhymes', 3, 1, 'Silly rhyming zoo', 'Rhyming words end with the same sound. A goat in a coat! A bear on a chair!', ['@goat', '@coat', '@bear', '@chair'], `
A goat in a... | @coat | @tophat; @shoe; @sock | @goat
A bear on a... | @chair | @bed; @bus; @rock | @bear
A cat on a... | mat | rug; bed; sofa | @cat
A fox in a... | box | bag; car; cup | @fox
A snake eating... | cake | bread; soup; pie | @snake
A mouse in a... | house | tent; car; boat | @mouse
A whale with a... | tail | fin; nose; hat | @whale
A frog on a... | log | rock; leaf; chair | @frog
A pig in a... | wig | hat; cap; crown | @pig
A bee in a... | tree | hive; cup; boat | @bee`);

L('letters', 4, 1, 'Big and small letters', 'Every letter has a big (capital) and a small shape: A and a, B and b.', ['A', 'a', 'B', 'b'], `
Which is small a? | a | A; o; e
Which is capital D? | D | d; b; P
Which small letter matches G? | g | q; j; y
Which small letter matches M? | m | n; w; u
Which capital matches e? | E | F; B; e
Which capital matches r? | R | P; B; K
Which letter is round like a ball? | O | L; T; I
Which letter looks like a snake? | S | L; T; H
How many letters in "cat"? | 3 | 2; 4; 5
Which letter is at the end of the alphabet? | Z | A; M; Y`);

L('sounds', 4, 2, 'Last sounds', 'Listen to the END of the word. Cat ends with "t".', ['@cat', '@dog', '@bus'], `
Which one ends with "t"? | @cat | @dog; @bus; @pig
Which one ends with "g"? | @dog | @cat; @sun; @bus
Which one ends with "s"? | @bus | @cat; @dog; @pig
Which one ends with "n"? | @sun | @cat; @cup; @bed
Which one ends with "p"? | @cup | @sun; @dog; @bed
Which one ends with "d"? | @bed | @cup; @sun; @cat
Which one ends with "x"? | @fox | @dog; @cat; @pig
Which one ends with "k"? | @book | @cat; @sun; @bus
Which one ends with "m"? | drum | cup; sun; dog | @drum
Which one ends with "l"? | ball | cat; cup; sun | @ball`);

// ---- science extras ----
L('animals', 6, 2, 'Animal homes', 'Animals live in different homes: a bird in a nest, a bee in a hive, a fish in water.', ['@bird', '@bee', '@fish'], `
Where does a bird live? | nest | hive; pond; burrow | @bird
Where does a bee live? | hive | nest; kennel; stable | @bee
Where does a fish live? | water | nest; tree; hive | @fish
Where does a rabbit live? | burrow | nest; pond; hive | @rabbit
Where does a horse sleep? | stable | hive; nest; pond | @horse
Where does a pet dog sleep? | kennel | hive; web; shell | @dog
Where does a spider live? | web | hive; burrow; pond
Who lives in an igloo-cold place? | @penguin | @camel; @lion; @parrot
Who lives in the hot desert? | @camel | @penguin; @seal; @whale
Who lives in the rainforest? | @parrot | @penguin; @seal; @sheep`);

L('animals', 7, 2, 'What do animals eat?', 'Some animals eat plants, some eat meat, and some eat both.', ['@rabbit', '@lion', '@bear'], `
What does a rabbit love to eat? | @carrot | @fish; @cake; @pizza
What does a monkey love to eat? | @banana | @fish; @bread; @cheese
What does a cat love to eat? | @fish | @carrot; @banana; @corn
What does a bee drink? | nectar | milk; juice; tea | @bee
What does a mouse like? | @cheese | @fish; @burger; @rock
What does a cow eat? | grass | fish; cake; sweets | @cow
What does a panda eat? | bamboo | fish; pizza; cheese | @panda
What does a bird eat? | seeds and worms | pizza; cake; chips | @bird
What does a squirrel collect? | nuts | rocks; shoes; coins | @squirrel
Should we feed bread to ducks? | only a little, peas are better | yes, lots; never anything | @duck`);

L('weather', 2, 2, 'The water cycle', 'The sun warms water. It rises to make clouds. Clouds get heavy and it rains. The rain runs back to the sea.', ['@sun', '@cloud', '@raincloud', '@wave'], `
What warms the sea water? | @sun | @moon; @snowflake; @star
Warm water rises to make... | @cloud | @rock; @tree; @rainbow
Heavy clouds give us... | rain | sand; leaves; sweets | @raincloud
Rain runs into rivers and back to the... | sea | moon; sky; desert | @wave
When it is very cold, rain turns into... | @snowflake | @fire; @sun; @leaf
A big storm has... | thunder and lightning | rainbows only; ice cream; stars
Where can we see water? | everywhere: seas, rivers, clouds | only in the bath; nowhere; only in cups
Puddles disappear on a sunny day because the sun... | dries them | drinks them; hides them; freezes them
A spinning windstorm is a... | @tornado | @rainbow; @cloud; @sunrise
Which weather is safest to play outside? | sunny | stormy; tornado; thunder`);

L('materials', 3, 2, 'Magnets and pushes', 'Magnets pull metal. We push and pull things to make them move.', ['@magnet', '@key', '@cart'], `
A magnet pulls a... | key | sock; leaf; book | @magnet
A magnet will NOT pick up a... | feather | key; coin; nail
To move a shopping cart we... | push | sing; blow; sleep | @cart
To open a drawer we... | pull | push; kick; jump
A swing moves when we... | push | shout; read; eat
To make a ball roll we... | push it | blow on a cloud; whistle; sleep
Which one is a pull? | opening a door toward you | kicking a ball; pushing a cart; throwing a ball
A ball rolls faster down a... | steep hill | flat floor; muddy field; sandy beach | @ball
What stops a rolling ball? | a wall | the wind behind it; a slope; nothing
A kite is pushed by the... | wind | sun; moon; ground | @kite`);

L('living-world', 3, 2, 'Looking after the Earth', 'The Earth is our home. We keep it clean and look after plants and animals.', ['@earth', '@seedling', '@drop'], `
Our planet is called... | Earth | Moon; Sun; Mars | @earth
Which helps the Earth? | planting a tree | dropping litter; wasting water; leaving lights on
Which hurts animals in the sea? | plastic | fish; shells; seaweed | @wave
What should we do with a bottle? | recycle it | throw it in a river; bury it; break it | @bottle
Which saves water? | short showers | leaving taps on; big baths every hour; spraying the street
Which one is clean energy? | the sun | smoke; litter; plastic | @sun
Bees help flowers grow. We should... | protect bees | chase bees; squash bees; scare bees | @bee
Where should we walk in a forest? | on the path | on baby plants; over birds' nests; in the river
Which one is litter? | an empty wrapper | a leaf; a flower; a stone
Who can help the Earth? | everyone, even children | only grown-ups; only kings; nobody`);

L('body-senses', 3, 1, 'Moving my body', 'Our body can move in many ways: walk, run, jump, hop, stretch and dance.', ['@muscle', '@foot', '@leg'], `
Which one moves on one foot? | hop | run; sit; sleep
Which one needs both feet off the ground? | jump | walk; sit; lie down
What do we bend to sit down? | knees | ears; nose; hair | @leg
What helps us balance? | arms out | eyes closed; hands in pockets; holding breath
After running our heart beats... | faster | slower; stops; backwards | @heart
After running we feel... | warm | frozen; sleepy at once; tiny
What do we drink after exercise? | water | fizzy pop; syrup; ketchup | @drop
Which one is good exercise? | dancing | sitting all day; watching TV; sleeping all day
Which body part do we wave? | hand | foot; nose; ear | @wave2
Stretching helps our... | muscles | teeth; hair; nails | @muscle`);

L('colours', 6, 1, 'Light and dark', 'Adding white makes a colour lighter. Adding black makes it darker.', ['#red', '#pink', '#blue'], `
Red and white make... | #pink | #purple; #orange; #brown | #red #white
Black and white make... | #grey | #pink; #brown; #green | #black #white
Which one is lighter? | #pink | #red; #black; #brown
Which one is darker? | #black | #white; #yellow; #pink
Which one is a warm colour, like fire? | #orange | #blue; #green; #grey
Which one is a cool colour, like water? | #blue | #red; #orange; #yellow
What colour is a stop sign? | #red | #green; #blue; #yellow | @stopsign
Green on a traffic light means... | go | stop; wait; dance | @trafficlight
What colour is a fire engine? | #red | #green; #blue; #purple | @firetruck
What colour are most polar bears? | #white | #black; #brown; #orange`);

L('music-art', 2, 2, 'Loud and quiet', 'Sounds can be loud like a drum, or quiet like a whisper.', ['@drum', '@feather', '@trumpet'], `
Which one is louder? | @trumpet | @feather; @leaf; @bubble
Which one is quieter? | a whisper | a shout; a drum; a siren
In a library we talk... | quietly | loudly; by shouting; with drums
At a football match people cheer... | loudly | silently; in whispers; never
A baby is sleeping. We should be... | quiet | loud; noisy; banging
Which sound is high? | a bird singing | a big drum; thunder; a lorry
Which sound is low? | a big drum | a bird; a whistle; a bell | @drum
Music that is fast makes us want to... | dance | sleep; cry; sit still
Which one makes a sound when you shake it? | maracas | pillow; feather; sock
Which one do we pluck? | @guitar | @drum; @trumpet; @piano`);

L('history', 5, 2, 'Then and now: getting around', 'Long ago people walked, rode horses and sailed. Today we drive cars, take trains and fly in planes.', ['@horse', '@car', '@plane'], `
Long ago, people rode... | @horse | @car; @plane; @rocket
Today many people drive a... | @car | @horse; @canoe; @dodo
Old ships used sails and... | wind | petrol; batteries; rockets | @sailboat
Which one is newest? | @rocket | @sailboat; @horse; @bicycle
Which one is oldest? | @canoe | @plane; @helicopter; @rocket
Steam trains puffed... | smoke | bubbles; rainbows; glitter | @train
Before phones, people sent... | letters | emails; videos; texts | @letter
Before electric light, people used... | candles | torches with batteries; TVs; phones | @candle
Long ago, clothes were washed... | by hand | in a washing machine; by robots; never
In the future, which might we use? | flying cars | more horses only; scrolls; candles`);

L('health', 5, 2, 'Kitchen helper', 'In the kitchen we wash our hands, ask a grown-up for help, and keep away from hot things.', ['@spoon', '@bowl', '@fork'], `
Before cooking we... | wash our hands | play with mud; pat the dog; go outside
Who uses the sharp knife? | a grown-up | a child alone; the cat; nobody ever | @knife
The oven is... | hot | cold; safe to touch; a toy
What do we stir soup with? | @spoon | @fork; @scissors; @pencil
What do we eat soup from? | @bowl | @fork; @tophat; @shoe
What do we eat spaghetti with? | @fork | @scissors; @scissors; @pencil
After eating we... | clear our plate | throw food; hide it; leave it
Fruit should be washed before we... | eat it | throw it; plant it; draw it
Which one needs a fridge? | @milk | @bread; @rice; @peanuts
Which one is a healthy snack? | @apple | @lollipop; @candy; @doughnut`);
}
