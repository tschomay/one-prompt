// Every word in the game. Short captions, one at a time, ≤ 90 characters. Baked in; no runtime generation.
// Each line names only things that are on screen when it shows (checked by scripts/lint-story.mjs).

export const TITLE = 'A Hundred Skies';
export const SUBTITLE = 'a cut kite sees a hundred skies before it lands';

// The opening, over sky 1 (Tatter tumbling free above the rooftops).
export const PROLOGUE = [
  { who: 'note', text: 'The Festival of a Hundred Skies. Pim\'s blue kite, Tatter, lost the final fight.' },
  { who: 'note', text: 'Its string was cut. By festival rule, a cut kite belongs to whoever catches it.' },
  { who: 'note', text: 'Everything in the sky would like to catch Tatter. Tatter has other ideas.' },
  { who: 'tip', text: 'Drag anywhere. Tatter copies your thumb. Fly a loop to tie off what\'s inside.' },
];

// Pim's notes: tied to balloons, sent up at the start of every act. The balloon carrying the note drifts
// past at the start of each act's first sky (see the act card), and the note is what it says.
export const NOTES = {
  1: 'If you find a blue kite with a patched corner: that\'s Tatter. Tell it the hill is still here. — Pim',
  2: 'Grandma says cut kites go round the whole sky before they land. I said Tatter is not a "they". — Pim',
  3: 'It rained on the hill today. I waited anyway. I brought string. Just in case. — Pim',
  4: 'There\'s hail in the forecast. Tatter, hail is just rain with opinions. Fly around it. — Pim',
  5: 'Thunder is only the sky moving furniture. Don\'t be scared. I am a bit scared. — Pim',
  6: 'The festival lights are up again. I saved you a spot. It is the spot with me in it. — Pim',
  7: 'Razorline is back over the river. Razorline is the kite that cut you. It is not sorry. — Pim',
  8: 'Up high the wind goes sideways. I tied a spare ribbon to this balloon. Wear it. — Pim',
  9: 'Last sky but one. The aurora is very pretty and very rude. I have a new string. A long one. — Pim',
  10: 'The monsoon is the last thing. After it, the hill. I\'m not holding you here. I\'m just here. — Pim',
};

// Sky names (stage cards). Bosses use their own titles.
export const SKY_NAMES = {
  1: 'First Light', 2: 'Chimney Smoke', 3: 'Pinwheel Lane', 4: 'Over the Bakery', 6: 'Paper Planes', 7: 'Pegs and Sheets', 8: 'The Long Roofs', 9: 'Wind off the Tiles',
  11: 'Striped Shade', 12: 'Ninety-Nine Balloons', 13: 'Fruit Stalls', 14: 'The Spice Rows', 16: 'Bargain Hour', 17: 'Umbrella Weather', 18: 'Closing Time', 19: 'The Last Stall',
  21: 'White Floor', 22: 'Leaf Fall', 23: 'Sun Shower', 24: 'The Soft Country', 26: 'Rain Hollow', 27: 'Grey Edges', 28: 'Cloud Canyon', 29: 'The Wet Ceiling',
  31: 'Cold Front', 32: 'Icicle Row', 33: 'Clatter', 34: 'Sleet Garden', 36: 'Rattle and Bounce', 37: 'The Glazed Mile', 38: 'Rime', 39: 'White Out',
  41: 'Rumble', 42: 'The Watching Eye', 43: 'Copper Rods', 44: 'Static', 46: 'Flash, Count, Boom', 47: 'The Anvil', 48: 'Forked', 49: 'Eye of the Storm',
  51: 'Lantern Rise', 52: 'First Rockets', 53: 'Sparkler Street', 54: 'Bandstand', 56: 'Midnight Fair', 57: 'Smoke and Gold', 58: 'Encore', 59: 'Last Orders',
  61: 'The River', 62: 'Box Kites', 63: 'Glass Strings', 64: 'Sharp Afternoon', 66: 'Crossed Lines', 67: 'Tug of War', 68: 'Cut and Run', 69: 'The Champions\' Air',
  71: 'Cirrus', 72: 'Contrails', 73: 'Sideways', 74: 'The High Lane', 76: 'Headwind', 77: 'Tailwind', 78: 'Shear', 79: 'Edge of the Stream',
  81: 'Night Ice', 82: 'Wisps', 83: 'Curtains', 84: 'Green Hour', 86: 'Star Fall', 87: 'The Quiet Lights', 88: 'Silk Weather', 89: 'Before Dawn',
  91: 'First Drops', 92: 'Grey Kites', 93: 'The Downpour', 94: 'Flood Sky', 96: 'All Weathers', 97: 'Breaking', 98: 'The Last Cloud', 99: 'The Hill in Sight',
};

// Boss lines: intro when it arrives, a line per phase change, and one when it is tied off.
export const BOSS_LINES = {
  weathervane: { intro: 'Old Weathervane: "North, south, east, west. All of them are mine. You\'re next."', phase: ['"Spinning faster is a kind of thinking."'], down: '"...Which way did it go? All of them?"' },
  laundry: { intro: 'The Washing Line: "Lovely kite. Wants a peg. Hold still, dear."', phase: ['"The sheets are getting involved now."', '"Everybody SWING."'], down: '"Fine. Go on. Drip dry somewhere else."' },
  hotair: { intro: 'The Hot-Air Balloon: "Room in the basket! Room for a kite! Mostly room for a kite!"', phase: ['"Dropping ballast! Sorry! It\'s you!"'], down: '"Going down. Going down gracefully."' },
  ferris: { intro: 'The Ferris Wheel: "Round and round. Everyone rides eventually."', phase: ['"Reverse! Nobody ever expects reverse."', '"The cars have opinions about you."'], down: '"Ride\'s over. Mind the gap."' },
  wballoon: { intro: 'The Weather Balloon: "Recording: one (1) kite. Small. Rude. Wet soon."', phase: ['"Forecast revised: seeds."'], down: '"Data lost. Balloon also lost."' },
  cumulo: { intro: 'Cumulo: "A kite! For me? I\'ll keep you in my fluffiest part!"', phase: ['"Why won\'t you stay? I\'m SOFT."', '"Fine. Here comes the drizzle."'], down: '"...Will you at least write?"' },
  snowflake: { intro: 'The Six-Sided Snowflake: "I am one of a kind. So are my six arms. They\'re all for you."', phase: ['"Bounce. Bounce. Bounce. It\'s a lifestyle."'], down: '"Melting. Unique to the end."' },
  hailwife: { intro: 'The Hailwife: "Every cut kite comes to the hail eventually. Sit down. Get dented."', phase: ['"Icicles! I keep them for visitors."', '"Now it\'s just weather, love."'], down: '"Hmph. Thaw, then."' },
  balllightning: { intro: 'Ball Lightning: "BZZT. hello. BZZT. hold still. BZZT."', phase: ['"BZZT BZZT. that was rude."'], down: '"bzz...t."' },
  twins: { intro: 'The Thunderhead Twins: "Left one catches." "Right one keeps." "We share."', phase: ['"Stop looping our left one!" "I\'m the left one!"', '"Together, then!" "Together!"'], down: '"...You go first." "No, you."' },
  catherine: { intro: 'The Catherine Wheel: "Watch me spin! Watch me! Are you watching?"', phase: ['"Other way! Other way! Rockets!"'], down: '"Fizzle. That\'s the word. Fizzle."' },
  grandfinale: { intro: 'The Grand Finale: "Ladies, gentlemen, small blue kite: the big ones."', phase: ['"Second act! Louder!"', '"Everything! All of it! Now!"'], down: '"...Thank you, you\'ve been a wonderful audience."' },
  centipede: { intro: 'The Hundred-Leg Kite: "I counted my legs. One hundred. I\'d like a hundred and one."', phase: ['"My back half is catching up. It\'s cross."'], down: '"Ninety-nine... ninety-eight... oh dear."' },
  razorline: { intro: 'Razorline: "I cut you once over this river. Let\'s see if it takes twice."', phase: ['"You looped me? Nobody loops me."', '"Fine. Line to line, then."'], down: '"Cut... by a kite with no string at all."', cut: '"My LINE! You cut my line!"' },
  glider: { intro: 'The Glider: "No engine. No string. Just lift. Want to see how it\'s done?"', phase: ['"Catching a thermal. Catching you next."'], down: '"Landing. Landing. Landed."' },
  longwind: { intro: 'The Long Wind: "Everything up here ends up going my way."', phase: ['"I can go faster. I just don\'t, usually."', '"Feel that? That\'s all of me."'], down: '"...Go on, then. Your way."' },
  meteor: { intro: 'The Falling Star: "Make a wish. Mine is: blue kite, in my tail, forever."', phase: ['"Sparks! Wishes! Mostly sparks!"'], down: '"Wish granted. Not mine."' },
  aurora: { intro: 'The Aurora: "You\'re so small. You\'d look lovely hanging in my curtains."', phase: ['"Draw closer. The curtains don\'t bite."', '"They do bite. I lied. Everyone lies to kites."'], down: '"...Go home, little light. Go home."' },
  greykites: { intro: 'The Grey Kites: "We were cut too. We stayed cut. Stay with us."', phase: ['"Nobody\'s waiting for you. Nobody waited for us."'], down: '"...Somebody\'s waiting for you. Go."' },
  monsoon: { intro: 'The Monsoon: "Little kite. I am every sky at once. Be caught, and rest."', phase: ['"Hail, then. And the wind. All of it."', '"I have fireworks too. I have everything."', '"Why won\'t you stay?" "Because someone is holding the other end."'], down: '"...Then land well, little kite. Land well."' },
};

// After sky 100: the hill. Pim's new string rises; loop its end to tie on.
export const ENDING = [
  { who: 'note', text: 'Below: the festival hill. Every kite in the village is up.' },
  { who: 'note', text: 'One string rises from the grass with nothing on the end. It\'s long. It\'s new.' },
  { who: 'tip', text: 'Loop the end of Pim\'s string to tie on. Or keep flying. Nobody is pulling.' },
];
export const ENDING_TIED = [
  { who: 'pim', text: 'Pim: "Hello, Tatter. I\'m not reeling you in. Fly where you like."' },
  { who: 'pim', text: 'Pim: "I\'ll just hold the other end. That\'s all a string is, really."' },
  { who: 'note', text: 'A cut kite sees a hundred skies before it lands. Tatter saw them. Then it chose.' },
];

export const CREDITS = [
  'A Hundred Skies',
  'Design, code, art, music and words: Claude, from one prompt',
  'Every kite, cloud, note and drum made in code — no assets downloaded',
  'Built with Three.js and the Web Audio API',
  'For everyone holding the other end of a string',
];

// Tips shown after a lost sky, chosen by what hurt the kite most.
export const TIPS = {
  bullet: 'Bullets only hurt the gold knot at Tatter\'s centre. Wings and tail can brush right past.',
  body: 'Bumping into a catcher costs a ribbon. Circle it from a little further out.',
  beam: 'Beams flicker a dashed warning first. When you see the dashes, slide off the line.',
  string: 'Only the first stretch of a kite string is sharp. Loop the plain part lower down to cut it.',
  graze: 'Brushing past bullets makes your tail longer, and a longer tail ties bigger loops.',
  boss: 'Phases change at a third and two thirds. Each change clears the sky for a breath.',
  general: 'Small loops are fine. Tie one, slip away, tie another.',
  encore: 'The sky won\'t let go until you\'ve caught enough. Loop a few bullets.',
};

// Plants and payoffs (Story Package): each is set up in one place and paid in a later one. The lint checks
// that the word appears at both ends, and that the plant comes first in play order.
// Places: note:N (act N's balloon note), boss:KIND:intro|down|cut, ending:I, tied:I, prologue:I.
export const PLANTS = [
  { id: 'hill', word: 'hill', plant: 'note:1', pay: 'ending:0' },
  { id: 'string', word: 'string', plant: 'note:3', pay: 'ending:1' },
  { id: 'razorline', word: 'Razorline', plant: 'note:7', pay: 'boss:razorline:intro' },
  { id: 'cut', word: 'cut', plant: 'prologue:1', pay: 'boss:razorline:down' },
  { id: 'spare-ribbon', word: 'ribbon', plant: 'note:8', pay: 'hud:extraHearts' },
  { id: 'monsoon', word: 'monsoon', plant: 'note:10', pay: 'boss:monsoon:intro' },
  { id: 'not-reeling', word: 'not', plant: 'note:10', pay: 'tied:0' },
  { id: 'hundred-skies', word: 'hundred skies', plant: 'prologue:0', pay: 'tied:2' },
];

