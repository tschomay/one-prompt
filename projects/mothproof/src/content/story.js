// The Story Package, baked. (Axiom Weaver discipline: fabula -> syuzhet -> plants/payoffs -> knowledge ledger.)
// Every line is pre-written; nothing is generated at runtime. See docs/story.md for the fabula and ledger.
export const CAST = {
  tuppence: { name: 'Tuppence', color: '#e0573d', blurb: 'Night mender. Over-prepared.' },
  gus: { name: 'Gus', color: '#4d3a6e', blurb: 'Thread dealer. Spider. Three words, tops.' },
  dunstan: { name: 'Dunstan', color: '#a58a6a', blurb: 'A moth. Terribly polite about it.' },
  duchess: { name: 'The Duchess', color: '#9ab88a', blurb: 'Cinereal. Very old. Very cold.' },
  marl: { name: 'Aunt Marl', color: '#b5653a', blurb: 'Left a rulebook. Left a label.' },
  note: { name: '', color: '#6b6355', blurb: '' },
};
const T = (text) => ({ who: 'tuppence', text }), G = (text) => ({ who: 'gus', text }), D = (text) => ({ who: 'dunstan', text }), C = (text) => ({ who: 'duchess', text }), M = (text) => ({ who: 'marl', text }), N = (text) => ({ who: 'note', text });

export const TITLE = { name: 'Mothproof', tagline: 'A night-watch game about a quilt.' };

export const NIGHTS = {
  1: {
    intro: [
      N('Aunt Marl’s Rule One, stitched on the label: “The Good Quilt is not to be sat on, slept under, or sneezed near.”'),
      T('Six winters I have kept it perfect. Tonight, the grubs found it.'),
      T('And the sweaters were moth bait. Out they go. (Nobody will miss a heap of old wool.)'),
      G('Thread’s in. Don’t waste it.'),
      T('Grubs take the shortest road to the Quilt. I tap a patch, tap a Pincushion, then press Night Falls.'),
    ],
    waves: [D('Is that wool I smell? Only a nibble!'), D('Oh. They’ve got pins. Marvellous.'), D('We are being very reasonable about this.')],
    clear: [T('First night: not one moth in the good folds. Slightly smug.'), G('Adequate.')],
    fail: [T('That was a rehearsal. Honest. Let me re-plan.')],
    hints: ['Build Pincushions beside the road, close to where grubs start walking.', 'Two pins that touch are sewn by a seam: they hit harder together.'],
  },
  2: {
    intro: [
      T('Buttons. A button does nothing. Wonderfully, perfectly nothing.'),
      T('But grubs can’t walk through it, so they go around. Build walls and the road gets longer.'),
      G('No refunds. Not on the Quilt.'),
    ],
    waves: [D('Why is the road so long? Who did this?'), D('It is a very winding road. I admire it.'), D('Mind the buttons! We’re hungry, not acrobats.')],
    clear: [T('The longer road did all the work.'), G('Selling back isn’t a refund. It’s tidying.')],
    fail: [T('I should have made them walk further.')],
    hints: ['Put Buttons where they force a zigzag, then line your Pincushions along the zigzag.', 'You can’t fully wall the road shut. They must always have some way in.'],
  },
  3: {
    intro: [
      T('Spools! Gus sells thread, and the thread buys more thread.'),
      G('Spool pays after dawn.'),
      T('Spend early, earn every night. Mostly I’m trying not to look at how much thread that is.'),
    ],
    waves: [D('Ah, the long game. We’re larvae. We have all winter.'), D('You’ve got spools. You’ve become a business.'), D('Bring more grubs. Bring *all* the grubs.'), D('Last one in is a naughty pupa!')],
    clear: [T('Four waves, one budget, and not a single moth in the folds.'), G('Compound interest.')],
    fail: [T('Spools first, guns second. Mostly.')],
    hints: ['A Spool gives back more thread than it costs after two nights. Build one early.', 'Keep Spools out of the road’s reach. Enemies walk past them but can’t hurt them.'],
  },
  4: {
    intro: [
      T('The Wool Cellar. Whatever is flapping in here is not a grub.'),
      G('Moths. Fly straight.'),
      T('They ignore the road. Lavender! Moths hate lavender, and it pulses on everything nearby.'),
    ],
    waves: [D('Wings! Wings! I can see the quilt from here!'), D('Is it a good plan? Doesn’t matter, we’re flying.'), D('Straight line, my dears. Eyes on the prize.')],
    clear: [T('Lavender. It smells like someone’s idea of a hug.'), G('Smells expensive.')],
    fail: [T('Moths don’t care about my walls. Lavender, then.')],
    hints: ['Moths fly straight from their door to the Quilt. Put Lavender along that straight line.', 'Lavender pulses twice as hard on flyers. Pins help against what is left.'],
  },
  5: {
    intro: [
      T('Two doors, two roads, one Quilt.'),
      G('Split your thread.'),
      D('Hello! Dunstan, here. Which door is nicer? Both? Marvellous.'),
    ],
    waves: [D('We’ve split up. For efficiency. And snacks.'), D('Left door! No, right! No: *both*!'), D('Sorry, did I say nibble? I meant "entire sleeve".'), D('Quick: ask the spider for a discount!')],
    clear: [T('Both doors held. I should lie down. I won’t, but I should.')],
    fail: [T('One door is always the weaker one. Find which.')],
    hints: ['Both roads meet near the Quilt. A strong spot near the end defends both doors.', 'Lavender hits flyers twice as hard, and Pincushions are plenty for the grubs.'],
  },
  6: {
    intro: [
      T('Cold air from the east door. The moths are coming in on the draught.'),
      G('Windy night.'),
      T('Think of the cellar as a funnel. The right shape, a few Lavenders, and we hold.'),
    ],
    waves: [D('The draught is *lovely*. Thank you for the draught.'), D('We have a plan! The plan is "go in".'), D('Marvellous cardigan weather!'), D('Don’t look down. It’s a long way up.')],
    clear: [T('Chapter one of the cellar: closed.'), G('Next: attic.')],
    fail: [T('A strong funnel beats a wide field.')],
    hints: ['Combine two Lavenders with a Pincushion between them for a three-seam block.', 'Seams count each touching neighbour, up to three, and Buttons count too.'],
  },
  7: {
    intro: [
      T('The Attic. Dust, beams, and a very strange smell.'),
      G('Beetles. Armoured.'),
      T('Carpet beetles (any minute now) will shrug off pin pricks. Shears! Long reach, slow snip, ignores the armour.'),
    ],
    waves: [D('Oh, the beetles are here. Bring them *nothing*.'), D('We hired them. Very reliable. Very slow.'), D('Armour! It’s the done thing.')],
    clear: [T('One snip per beetle. Satisfying.'), G('Nice shears.')],
    fail: [T('Pins can’t crack that shell. Shears can.')],
    hints: ['Armoured grubs shrug off tiny hits: build one or two Shears near the middle of the road.', 'Shears out-reach everything: put them where the road bends back on itself.'],
  },
  8: {
    intro: [
      T('Two doors, beams, beetles. The attic is trying its best.'),
      G('Budget carefully.'),
      D('Nice boxes. Do any of them have sleeves in?'),
    ],
    waves: [D('We’re a *delegation*.'), D('Slow and steady. Mostly slow.'), D('Anyone up for a nibble? Hello?'), D('We’re eating the beams out of sympathy.')],
    clear: [T('The beams held. I owe them a dusting.'), G('Good tin.')],
    fail: [T('Beetles in the east, flyers in the west. Mix it up.')],
    hints: ['One door sends beetles, the other flyers. Shears for the one, Lavender for the other.', 'Upgrade a defender you trust. A level 3 hits twice as hard as a level 1.'],
  },
  9: {
    intro: [
      T('The Cedar Chest. It is very quiet in here.'),
      G('Cocoons. Split on death.'),
      T('A cocoon cracks into grubs when it dies. Slow them, so they split before they reach the Quilt.'),
    ],
    waves: [D('Back in the cedar! It smells like Aunt Marl’s hands.'), D('We were never here.'), D('I miss the sweaters. Just saying.')],
    clear: [T('Cedar and thread. A little too quiet.'), G('Odd.')],
    fail: [T('Kill cocoons early; the grubs inside walk fast.')],
    hints: ['Break cocoons far from the Quilt. Put your strongest defenders near the start of the road.', 'A Thimble near the road’s start gives everything else more time.'],
  },
  10: {
    intro: [
      T('Dusty moths. Kill one and it puffs a cloud that switches off nearby defenders for four seconds.'),
      G('Space out.'),
      T('So: Shears and Pins from a distance, and don’t stack too close to where they pop.'),
    ],
    waves: [D('The dust is, I think, a *performance* piece.'), D('Everyone stand back. Someone’s about to be fabulous.'), D('Dusty? I’m *dusty*. How rude.'), D('It’s only a puff!')],
    clear: [T('Four seconds of quiet. I’ll take it.'), G('Spread out.')],
    fail: [T('Shears can reach them before the dust reaches us.')],
    hints: ['Long-range Shears pop the dusty ones before the puff reaches your block.', 'A cluster with a gap in it survives better than one fat block.'],
  },
  11: {
    intro: [
      T('Everything at once, tonight. Grubs, flyers, beetles, dust, cocoons.'),
      G('Your move.'),
      N('A stitch has come loose on the back of the Quilt’s label. The thread is worn thin; one pull and it’ll open.'),
    ],
    waves: [D('We’ve brought the whole family!'), D('The whole *extended* family!'), D('We’ll go easy on you. It won’t be easy.'), D('The Duchess has heard about you.')],
    clear: [T('Not a single moth in the good folds. Slightly, quietly, so tired.'), G('She’ll come.')],
    fail: [T('All of them, once. That’s the whole job. Again.')],
    hints: ['Use everything you’ve learned: Thimbles first, Shears for armour, Lavender for wings.', 'Upgrade the defenders at the Quilt end last, if thread allows.'],
  },
  12: {
    intro: [
      T('The Good Quilt, and all the way up, the Duchess Cinereal. The moth who has been here since before Marl.'),
      C('Tuppence. You keep very good stitches. I keep very cold wings.'),
      T('I can’t let you eat the quilt. It’s perfect.'),
      C('Nothing perfect was ever once used.'),
    ],
    waves: [D('She isn’t here yet. She is arriving. She’s very slow. It’s dignity.'), D('She’s coming down the hall. Do not stare.'), D('It’s the *Duchess*. Curtsey, someone.'), C('I am tired, child. I am so very tired.')],
    clear: [T('She’s... down. Not hurt. Just *landing*.')],
    fail: [T('Take it slowly. Slow is the Duchess’s whole thing.')],
    hints: ['The last wave is the long one: save thread for upgrades.', 'Shears and Thimbles wear the Duchess down; Lavender handles the moths she calls.'],
  },
};

export const LABEL_BACK = M('Rule One, continued: “…unless somebody is cold. The old sweaters are for the lodgers. Leave the window open. —M.”');

export const ENDING = {
  land: [
    C('There. The mending-girl wins. I am so very sorry about the dust.'),
    T('(Her wings are in tatters. The label’s back stitch has finally come loose. I should read it.)'),
    LABEL_BACK,
    T('...The sweaters. The sweaters I threw out in the first week.'),
    C('Marl left them every winter. For the lodgers. We never ate the Quilt while there were sweaters.'),
    T('Oh. *Oh*. They’re right there on the floor. Hold on.'),
  ],
  offer: 'Bring back the sweaters',
  after: [
    T('Here. Sit. Please. Everyone. Take the wool.'),
    D('May I? Just a little nibble? ...Oh. Oh, this is the good one.'),
    C('It is warm. It is warm. How terribly rude of it.'),
    G('Refund.'),
    T('...That’s the first time you’ve ever offered me one.'),
    G('Don’t tell anyone.'),
    T('Rule One, rewritten: the Good Quilt is for sitting on. I’m going to sit on it right now.'),
  ],
  last: 'Mothproof.',
};

export const CREDITS = [
  ['Mothproof', ''],
  ['Design, art, code, music, jokes', 'Written in one sitting, in code'],
  ['Engine', 'Three.js'],
  ['Sound', 'Everything you heard is synthesised live in your phone'],
  ['The Quilt', 'Entirely imaginary. Please sit on a real one'],
  ['With thanks to', 'Aunt Marl, and the lodgers'],
];

// Plants and payoffs for the linter: { plant: {at, match}, payoff: {at, match} } — `at` is a night id or 'ending'.
export const PLANTS = [
  { id: 'sit', plant: { at: 1, match: 'sat on' }, payoff: { at: 'ending', match: 'sitting on' } },
  { id: 'sweaters', plant: { at: 1, match: 'sweaters' }, payoff: { at: 'ending', match: 'sweaters' } },
  { id: 'no-refund', plant: { at: 2, match: 'No refunds' }, payoff: { at: 'ending', match: 'Refund.' } },
  { id: 'nibble', plant: { at: 1, match: 'nibble' }, payoff: { at: 'ending', match: 'nibble' } },
  { id: 'loose-stitch', plant: { at: 11, match: 'stitch has come loose' }, payoff: { at: 'ending', match: 'stitch has finally come loose' } },
  { id: 'cold-duchess', plant: { at: 12, match: 'cold wings' }, payoff: { at: 'ending', match: 'It is warm' } },
];
// Facts the player must not learn early: pattern must not appear in any night before `until`.
export const HIDDEN = [
  { id: 'the-rest-of-rule-one', until: 'ending', leak: /unless somebody is cold/i },
  { id: 'marl-left-sweaters', until: 'ending', leak: /for the lodgers/i },
];
// Player-knowledge ledger: what the player is told, night by night (documented in docs/story.md).
