// Every word in the game. Short captions, one at a time, ≤ 90 characters. Baked in; no runtime generation.
// Each line names only things that are on screen when it shows (checked by scripts/lint-story.mjs).

export const TITLE = 'A Hundred Skies';
export const SUBTITLE = 'one small airship, a hundred skies, the long way home';

// The opening, over sky 1 (the Kettle, far from home, above strange rooftops).
export const PROLOGUE = [
  { who: 'note', text: 'Wren built the Kettle from a boiler, two screws and a lot of canvas.' },
  { who: 'note', text: 'Its first flight met the Monsoon Engine\'s storm, and the storm won. Wren is far from home.' },
  { who: 'note', text: 'Home is a hundred skies away, and the Engine\'s clockwork fleet is in every one.' },
  { who: 'tip', text: 'Drag anywhere: the Kettle follows your thumb. Its gun aims and fires by itself.' },
];

// Pim's notes: carried by pigeon at the start of every act, from the mooring mast on the festival hill.
export const NOTES = {
  1: 'Wren! The pigeon found you, so you\'re alive. The mast on the hill is still here. Come home. — Pim',
  2: 'Hold still and the boiler builds steam. When it whistles, bullets near you blow away. — Pim',
  3: 'Spare parts come with every pigeon. Bolt on what you like. The pigeon is not a spare part. — Pim',
  4: 'Frost on the boiler is fine. Frost in the boiler is not. Keep the fire hot. — Pim',
  5: 'Thunder is only the sky moving furniture. Lightning likes copper. The Kettle is copper. Hm. — Pim',
  6: 'They\'re rehearsing the festival. I saved you the mooring mast. It\'s the one with me under it. — Pim',
  7: 'Corsairs over the river. Their captain, Razorline, sank three ships this week. Don\'t be four. — Pim',
  8: 'Up high the wind runs sideways and fast. Trim your screws. Mind the gusts. I mean it. — Pim',
  9: 'The lights up there sing. The Engine built them to. Don\'t listen too closely. — Pim',
  10: 'The Monsoon Engine is the last of it. Then the hill. I\'ll be here at the mast. Not leaving. — Pim',
};

// Sky names (stage cards). Bosses use their own titles.
export const SKY_NAMES = {
  1: 'First Light', 2: 'Chimney Smoke', 3: 'Cog Lane', 4: 'Over the Bakery', 6: 'Clockwork Darts', 7: 'Pegs and Sheets', 8: 'The Long Roofs', 9: 'Wind off the Tiles',
  11: 'Striped Shade', 12: 'Ninety-Nine Blimps', 13: 'Fruit Stalls', 14: 'The Spice Rows', 16: 'Bargain Hour', 17: 'Rotor Weather', 18: 'Closing Time', 19: 'The Last Stall',
  21: 'White Floor', 22: 'Moth Season', 23: 'Sun Shower', 24: 'The Soft Country', 26: 'Rain Hollow', 27: 'Grey Edges', 28: 'Cloud Canyon', 29: 'The Wet Ceiling',
  31: 'Cold Front', 32: 'Icicle Row', 33: 'Clatter', 34: 'Sleet Garden', 36: 'Rattle and Bounce', 37: 'The Glazed Mile', 38: 'Rime', 39: 'White Out',
  41: 'Rumble', 42: 'The Watching Lens', 43: 'Copper Coils', 44: 'Static', 46: 'Flash, Count, Boom', 47: 'The Anvil', 48: 'Forked', 49: 'Eye of the Storm',
  51: 'Lantern Rise', 52: 'First Rockets', 53: 'Sparkler Street', 54: 'Bandstand', 56: 'Midnight Fair', 57: 'Smoke and Gold', 58: 'Encore', 59: 'Last Orders',
  61: 'Black Sails', 62: 'Crate Lifters', 63: 'Grappling Lines', 64: 'Sharp Afternoon', 66: 'Crossed Lines', 67: 'Tug of War', 68: 'Cut and Run', 69: 'The Corsairs\' Air',
  71: 'Cirrus', 72: 'Contrails', 73: 'Sideways', 74: 'The High Lane', 76: 'Headwind', 77: 'Tailwind', 78: 'Shear', 79: 'Edge of the Stream',
  81: 'Night Ice', 82: 'Lanterns', 83: 'Organ Pipes', 84: 'Green Hour', 86: 'Star Fall', 87: 'The Quiet Lights', 88: 'Silk Weather', 89: 'Before Dawn',
  91: 'First Drops', 92: 'Grey Hulls', 93: 'The Downpour', 94: 'Flood Sky', 96: 'All Weathers', 97: 'Breaking', 98: 'The Last Cloud', 99: 'The Hill in Sight',
};

// On-screen names for the fleet (the sim keeps its own ids).
export const NAMES = {
  pinwheel: 'Spinner', plane: 'Dart', puff: 'Kettle-Imp', umbrella: 'Rotor', balloon: 'Blimplet', cloudlet: 'Smog',
  leaf: 'Moth', hailcloud: 'Frost Boiler', icicle: 'Spike', rod: 'Coil', stormeye: 'Lens', rocket: 'Rocket',
  catwheel: 'Pinwheel Engine', rival: 'Corsair Skiff', boxkite: 'Crate Lifter', contrail: 'Jet Dart', windsock: 'Horn',
  wisp: 'Lantern', curtain: 'Organ', stormcell: 'Storm Boiler', mooring: 'the mooring mast',
};

// Boss lines: intro when it arrives, a line per phase change, and one when it goes down.
export const BOSS_LINES = {
  weathervane: { intro: 'The Brass Cockerel: "North, south, east, west. All of them are mine. You\'re next."', phase: ['"Spinning faster is a kind of thinking."'], down: '"...Which way did it go? All of them?"' },
  laundry: { intro: 'The Signal Line: "Flags up! Signal reads: small brass ship. Signal reads: catch it."', phase: ['"Flags at the double!"', '"Everybody SWING."'], down: '"Signal reads: ...oh dear."' },
  hotair: { intro: 'The Furnace Balloon: "Room in the basket! Room for a ship! Mostly room for a ship!"', phase: ['"Dropping ballast! Sorry! It\'s you!"'], down: '"Going down. Going down gracefully."' },
  ferris: { intro: 'The Great Wheel: "Round and round. Every cog turns for the Engine eventually."', phase: ['"Reverse! Nobody ever expects reverse."', '"The gondolas have opinions about you."'], down: '"Ride\'s over. Mind the gap."' },
  wballoon: { intro: 'The Sounding Balloon: "Recording: one (1) airship. Small. Rude. Wet soon."', phase: ['"Forecast revised: seeds."'], down: '"Data lost. Balloon also lost."' },
  cumulo: { intro: 'The Cloud Foundry: "An airship! I\'ll melt you into something fluffy!"', phase: ['"Why won\'t you hold still? I\'m SOFT."', '"Fine. Stoke the drizzle."'], down: '"...The furnace is out. Will you at least write?"' },
  snowflake: { intro: 'The Frost Governor: "Six arms, six valves, all set to freeze. Hold still."', phase: ['"Bounce. Bounce. Bounce. It\'s regulation."'], down: '"Thawing. Precisely on schedule."' },
  hailwife: { intro: 'The Ice Matron: "Every boiler comes to the hail eventually. Sit down. Get dented."', phase: ['"Icicles! I keep them for visitors."', '"Now it\'s just weather, dear."'], down: '"Hmph. Thaw, then."' },
  balllightning: { intro: 'The Tesla Ball: "BZZT. hello copper. BZZT. hold still. BZZT."', phase: ['"BZZT BZZT. that was rude."'], down: '"bzz...t."' },
  twins: { intro: 'The Thunder Twins: "Left one strikes." "Right one keeps." "We share."', phase: ['"Stop shooting our left one!" "I\'m the left one!"', '"Together, then!" "Together!"'], down: '"...You go first." "No, you."' },
  catherine: { intro: 'The Grand Pinwheel: "Watch me spin! Watch me! Are you watching?"', phase: ['"Other way! Other way! Rockets!"'], down: '"Fizzle. That\'s the word. Fizzle."' },
  grandfinale: { intro: 'The Mortar Barge: "Ladies, gentlemen, small brass airship: the big ones."', phase: ['"Second act! Louder!"', '"Everything! All of it! Now!"'], down: '"...Thank you, you\'ve been a wonderful audience."' },
  centipede: { intro: 'The Sky Train: "All aboard! Next stop, the Engine. You\'re the luggage."', phase: ['"The back carriages are catching up. They\'re cross."'], down: '"End of the line... end of the line..."' },
  razorline: { intro: 'Captain Razorline: "A brass kettle with screws. I\'ll have it for a teapot."', phase: ['"You holed my envelope? Nobody holes my envelope."', '"Fine. Cable to hull, then."'], down: '"Sunk... by a teapot."' },
  glider: { intro: 'The Albatross: "No boiler. No screws. Just lift. Want to see how it\'s done?"', phase: ['"Catching a thermal. Catching you next."'], down: '"Landing. Landing. Landed."' },
  longwind: { intro: 'The Steam Serpent: "Everything up here ends up in my coils."', phase: ['"I can go faster. I just don\'t, usually."', '"Feel that? That\'s all of me."'], down: '"...Go on, then. Your way."' },
  meteor: { intro: 'The Comet Furnace: "Make a wish. Mine is: brass ship, in my firebox, forever."', phase: ['"Sparks! Wishes! Mostly sparks!"'], down: '"Wish granted. Not mine."' },
  aurora: { intro: 'The Aurora Organ: "You\'re so small. You\'d sound lovely in my pipes."', phase: ['"Draw closer. The pipes don\'t bite."', '"They do bite. I lied. Everyone lies to airships."'], down: '"...Go home, little light. Go home."' },
  greykites: { intro: 'The Grey Squadron: "We were blown off course too. We stayed. Stay with us."', phase: ['"Nobody\'s waiting for you. Nobody waited for us."'], down: '"...Somebody\'s waiting for you. Go."' },
  monsoon: { intro: 'The Monsoon Engine: "Little kettle. I am every sky at once. Let the storm keep you."', phase: ['"Hail, then. And the wind. All of it."', '"I have fireworks too. I have everything."', '"Why won\'t you stay?" "Because someone is waiting at the mast."'], down: '"...Then go home, little kettle. Go home."' },
};

// After sky 100: the hill. The mooring mast rises; hold still beside it until the whistle to tie up.
export const ENDING = [
  { who: 'note', text: 'Below: the festival hill, the whole village out, and one mooring mast left empty.' },
  { who: 'note', text: 'Someone at the foot of the mast is waving a spanner.' },
  { who: 'tip', text: 'Hold still beside the mast until the boiler whistles to tie up. Or keep flying.' },
];
export const ENDING_TIED = [
  { who: 'pim', text: 'Pim: "Hello, Wren. You\'re not late. I said I\'d be here, and I\'m here."' },
  { who: 'pim', text: 'Pim: "The Kettle needs a lot of work. Good. We\'ve got time now."' },
  { who: 'note', text: 'One small airship. A hundred skies. The long way home, and then home.' },
];

export const CREDITS = [
  'A Hundred Skies',
  'Design, code, art, music and words: Claude, from one prompt',
  'Every gear, cloud, note and drum made in code — no assets downloaded',
  'Built with Three.js and the Web Audio API',
  'For everyone waiting at the mast',
];

// Tips: after a lost sky (chosen by what hurt the Kettle most), and a few that show once in play.
export const TIPS = {
  bullet: 'Only the glowing core at the Kettle\'s middle can be hit. The envelope can brush right past.',
  body: 'Ramming the fleet costs a plate. Let the gun do the work from a little way off.',
  beam: 'Beams flicker a dashed warning first. When you see the dashes, slide off the line.',
  string: 'Only the first stretch of a grappling cable is sharp, near its owner. Cross it further down.',
  boss: 'Phases change at a third and two thirds. Each change clears the sky for a breath.',
  steam: 'Hold still to build steam; the whistle clears nearby bullets. Then fly a little to stoke it again.',
  cogs: 'Fly through the gold cogs the fleet drops. Enough cogs and Wren bolts on a new fitting.',
  general: 'Stay low and let the gun work. Slide sideways through gaps rather than up into them.',
  parked: 'Parked too long! Your smoke gives you away: the fleet has your range.',
  learnSteam: 'Hold still and watch the ring round the Kettle fill. Full ring: a burst of steam.',
  learnCogs: 'Gold cogs: fly through them. Every few levels the fittings get better.',
  boost: 'Pim\'s spare parts: two more plates and an extra barrel, for this sky.',
  fresh: 'A new act: the Kettle starts fresh, with a spare part from Pim for every act flown.',
  actEnd: 'Pim will want the Kettle\'s fittings back for the next act. Fresh parts come by pigeon.',
};

// Plants and payoffs (Story Package): each is set up in one place and paid in a later one. The lint checks
// that the word appears at both ends, and that the plant comes first in play order.
// Places: note:N (act N's pigeon note), boss:KIND:intro|down, ending:I, tied:I, prologue:I.
export const PLANTS = [
  { id: 'mast', word: 'mast', plant: 'note:1', pay: 'ending:0' },
  { id: 'whistle', word: 'whistle', plant: 'note:2', pay: 'ending:2' },
  { id: 'razorline', word: 'Razorline', plant: 'note:7', pay: 'boss:razorline:intro' },
  { id: 'kettle', word: 'kettle', plant: 'prologue:0', pay: 'boss:razorline:intro' },
  { id: 'monsoon', word: 'Monsoon Engine', plant: 'prologue:1', pay: 'boss:monsoon:intro' },
  { id: 'waiting', word: 'mast', plant: 'note:10', pay: 'boss:monsoon:phase' },
  { id: 'here', word: 'here', plant: 'note:10', pay: 'tied:0' },
  { id: 'hundred-skies', word: 'hundred skies', plant: 'prologue:2', pay: 'tied:2' },
];
