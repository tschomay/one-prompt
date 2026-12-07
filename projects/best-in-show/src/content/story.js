// Best in Show — the Story Package (baked: every line is pre-written, no runtime AI).
// Shape: fabula (what happened) → syuzhet (the order the player meets it) → beats bound to game
// triggers → lines. Plants and payoffs are declared here and checked by scripts/lint-story.mjs.
//
// Speakers: Tansy (vole, the newcomer), Agathe (hen, Show Secretary, forty-one years running),
// Cuthbert (badger, seed merchant), Wendle (hedgehog, retired judge, keeps the shed),
// the Committee (bees, a hum; captioned as "(the Committee hums)").
//
// Triggers: 'enter' (chapter starts), 'shown:<exhibitId>' (an exhibit ticks), 'won' (chapter won),
// 'lost' (show closed). Lines may list `names` the screen shows; the linter checks them.

export const SPEAKERS = {
  tansy: { name: 'Tansy', tint: '#e8a0b4', voice: 'high' },
  agathe: { name: 'Agathe', tint: '#c2543b', voice: 'brisk' },
  cuthbert: { name: 'Cuthbert', tint: '#8c7b5a', voice: 'low' },
  wendle: { name: 'Wendle', tint: '#6f8f6a', voice: 'soft' },
  committee: { name: 'The Committee', tint: '#d9b04c', voice: 'hum' },
};

// Plants: story facts the player is given early. Payoffs: the same facts paid off later.
export const PLANTS = [
  { id: 'marigoldsBesideMarrows', chapter: 0, who: 'wendle', fact: 'Marigolds go beside the marrows.' },
  { id: 'beansForArch', chapter: 0, who: 'agathe', fact: 'Beans are for the arch, never beside a marrow.' },
  { id: 'cloverPays', chapter: 1, who: 'cuthbert', fact: 'Clover is the only honest weed; plant it early.' },
  { id: 'agathesNoSharing', chapter: 1, who: 'agathe', fact: "I won't have that vole's marigold touch my marrow." },
  { id: 'oldSeed', chapter: 2, who: 'tansy', fact: 'The marigold seed came from a shed nobody has been into for years.' },
];

export const PAYOFFS = [
  { id: 'shadeTrap', chapter: 1, plant: 'beansForArch', fact: 'The beans shade the marigold, and the marigold stays shut.' },
  { id: 'incomePaysOff', chapter: 2, plant: 'cloverPays', fact: 'The clover pays the packets for the third marrow.' },
  { id: 'agatheShares', chapter: 3, plant: 'agathesNoSharing', fact: 'Agathe lets the marigold beside her marrow.' },
  { id: 'wendleReveal', chapter: 3, plant: 'oldSeed', fact: 'The shed was Wendle’s, and the corner was Agathe’s first plot.' },
  { id: 'marigoldReturns', chapter: 3, plant: 'marigoldsBesideMarrows', fact: 'The marigold goes beside the marrow, as Wendle said it would.' },
];

// Per-chapter beats. Index matches CHAPTERS.
export const BEATS = [
  // 0. Sowing (Spring)
  [
    {
      trigger: 'enter',
      lines: [
        { who: 'committee', text: 'Hmmmm. Entries for the Show close at the end of the season. Hmmmm.' },
        { who: 'agathe', text: 'Tansy, dear. You have been assigned the corner. It is stony. The Committee feels it will build your character.', names: ['Tansy'] },
        { who: 'tansy', text: 'It’s three plots, Agathe. It has a stone in the middle and a view of the bins.' },
        { who: 'wendle', text: 'Marigolds go beside the marrows, dear. Nobody grows anything alone.', names: ['Marigold'] },
        { who: 'agathe', text: 'Beans are for the arch, Tansy. Never beside a marrow. Never.', names: ['Runner Bean'] },
        { who: 'tansy', text: 'Right. Seed in the tray, plot on the green. Then “End day”, and wait like a vole.' },
      ],
    },
    {
      trigger: 'shown:bean',
      lines: [{ who: 'agathe', text: 'A ripe Runner Bean. Adequate. Do not be pleased yet.', names: ['A ripe Runner Bean'] }],
    },
    {
      trigger: 'shown:bloom',
      lines: [{ who: 'wendle', text: 'A marigold in full bloom. Look at that. Nobody told it to.', names: ['A marigold in full bloom'] }],
    },
    {
      trigger: 'lost',
      lines: [{ who: 'wendle', text: 'The judges have gone home, dear. Undo, or try the corner again.' }],
    },
    {
      trigger: 'won',
      lines: [
        { who: 'committee', text: 'Entry accepted. Hmmmm.' },
        { who: 'tansy', text: 'I have a ribbon. It’s a bit of string.' },
        { who: 'wendle', text: 'Ribbons are string in the first week, dear. It gets better.' },
      ],
    },
  ],
  // 1. Shade Week (Summer)
  [
    {
      trigger: 'enter',
      lines: [
        { who: 'agathe', text: 'Heat. The beans have climbed the arch, and the shade is all over the green. Which is the point of beans.', names: ['Runner Bean'] },
        { who: 'tansy', text: 'They’re shading my marigolds!' },
        { who: 'agathe', text: 'Then move your marigolds, dear. Beans are for the arch.' },
        { who: 'cuthbert', text: 'Seeds! Honest seeds, no credit. Clover’s the only honest weed. Plant it early and it pays for later.', names: ['White Clover'] },
        { who: 'agathe', text: 'I won’t have that vole’s marigold touch my marrow, Cuthbert. Put it on the account.' },
      ],
    },
    {
      trigger: 'shown:marrowNear',
      lines: [
        { who: 'tansy', text: 'The marrow and the marigold. They’re… getting on.', names: ['A ripe Marrow beside a Marigold in bloom'] },
        { who: 'agathe', text: 'Hmph.' },
      ],
    },
    {
      trigger: 'shown:twoBeans',
      lines: [{ who: 'agathe', text: 'Two beans. Well. That is a fair amount of climbing.', names: ['Two ripe Runner Beans'] }],
    },
    {
      trigger: 'lost',
      lines: [{ who: 'agathe', text: 'The heat has won this round, Tansy. Undo, and try the shade again.' }],
    },
    {
      trigger: 'won',
      lines: [{ who: 'agathe', text: 'The arch is ready. You may stand under it. Briefly.' }],
    },
  ],
  // 2. Seed Money (Autumn)
  [
    {
      trigger: 'enter',
      lines: [
        { who: 'cuthbert', text: 'Seed’s dear in autumn. I take clover against credit. No, I do not do credit. I do honesty.', names: ['White Clover'] },
        { who: 'tansy', text: 'I have one clover packet, two marrow packets and one marigold. And a packet of marigold seed from a shed nobody’s been into for years.' },
        { who: 'wendle', text: 'Then plant the clover first. It pays for the marrows. You can’t buy marrows with hope, dear.', names: ['Marrow'] },
        { who: 'agathe', text: 'Three marrows on a vole’s corner. I shall be furious. Splendid.', names: ['Three ripe Marrows'] },
      ],
    },
    {
      trigger: 'shown:clover',
      lines: [{ who: 'cuthbert', text: 'There it is. Honest weed. One spare packet a day, and no questions.', names: ['A ripe White Clover'] }],
    },
    {
      trigger: 'shown:threeMarrows',
      lines: [{ who: 'agathe', text: 'Three ripe marrows. On the corner. Hmph. Three.', names: ['Three ripe Marrows'] }],
    },
    {
      trigger: 'won',
      lines: [
        { who: 'cuthbert', text: 'You may have credit now. I’ll note it in my book, in pencil.' },
        { who: 'wendle', text: 'Keep the old seed, dear. The old seed is always the good seed.' },
      ],
    },
    {
      trigger: 'lost',
      lines: [
        { who: 'committee', text: 'The judges have gone home. Hmmmm.' },
        { who: 'wendle', text: 'Marrows are patient, dear. Your patience is shorter. Undo, or start the season again.' },
      ],
    },
  ],
  // 3. Best in Show (Show Day)
  [
    {
      trigger: 'enter',
      lines: [
        { who: 'committee', text: 'Judging begins at dusk. Entries, please. Hmmmm.' },
        { who: 'agathe', text: 'My marrow is one stage short of gold. On its own, as always. Leave it alone, Tansy. It has never needed anybody.', names: ["Agathe's Marrow, ripe"] },
        { who: 'tansy', text: 'It has been on its own for years, Agathe. That looks very lonely from the corner.' },
        { who: 'wendle', text: 'She has to let someone in, that’s all. Plant the marigold. And tell nobody I said so.', names: ['Marigold'] },
      ],
    },
    {
      trigger: 'shown:agathe',
      lines: [{ who: 'agathe', text: 'Hm. Ripe.', names: ["Agathe's Marrow, ripe"] }],
    },
    {
      trigger: 'shown:twoClover',
      lines: [{ who: 'cuthbert', text: 'Two clovers! I’ll credit you that. Honest.', names: ['Two ripe White Clovers'] }],
    },
    {
      trigger: 'shown:shared',
      lines: [
        { who: 'agathe', text: 'That’s my marrow. With that vole’s marigold beside it.', names: ['Agathe’s Marrow beside a Marigold in bloom'] },
        { who: 'wendle', text: 'Wasn’t the shed you were so proud of, dear. It was the corner. It was mine, and then it was yours.' },
        { who: 'agathe', text: 'Forty-one years, Wendle. Forty-one years I have had the only ribbon on this green.' },
        { who: 'agathe', text: 'Well. Nobody ever grew a marrow on their own. I suppose I was never going to be the exception.' },
      ],
    },
    {
      trigger: 'lost',
      lines: [{ who: 'agathe', text: 'Dusk has come, and the judges with it. Undo, Tansy. Even I would undo this.' }],
    },
    {
      trigger: 'won',
      lines: [
        { who: 'committee', text: 'Best in Show. Shared. Hmmmm, hmmmm.' },
        { who: 'agathe', text: 'I’ll see you at the arch, Tansy. Briefly. Then properly.' },
        { who: 'tansy', text: 'I don’t have a garden. I have a corner, a shed’s worth of seed, and a neighbour.' },
      ],
    },
  ],
];

// Three-tier hints per chapter. Tier 1 names the unshown exhibit; tier 2 states the rule that
// blocks it; tier 3 is computed live from the board (the solver's next move), not written here.
export const HINTS = [
  {
    tier1: 'The show wants a marigold in full bloom. Which packet should you plant first, and how long does it take to bloom?',
    tier2: 'Runner beans shade the plots beside them. A shaded plant does not grow that day.',
  },
  {
    tier1: 'The Shade Week exhibit wants a marrow beside a marigold in bloom. Plant the marigold first, and let it bloom before you plant beside it.',
    tier2: 'A marigold doubles its neighbours’ growth once it is in bloom. A Runner Bean shades the plots beside it, so keep the marrow out of its shade.',
  },
  {
    tier1: 'You cannot buy a third marrow with the packets you have. What pays out a spare packet?',
    tier2: 'Once a White Clover is ripe it pays one spare packet every day. Plant it early, not last.',
  },
  {
    tier1: 'Four things are on the show list. Two of them can be met by the same marigold, if it is placed well.',
    tier2: 'Agathe’s marrow is already growing, and it is on its own. A marigold beside it speeds it up, and the clover beside a marigold grows faster too.',
  },
];

// Ending and credits.
export const ENDING = [
  { who: 'committee', text: 'Best in Show, shared. Hmmmm.' },
  { who: 'tansy', text: 'Thank you for growing with me. Every good thing on this green was planted next to something.' },
];

export const CREDITS = [
  'Best in Show',
  'A one-prompt game',
  'Design, writing, art, music and code: generated for this build',
  'Thanks to everyone who ever left seed in a shed',
];
