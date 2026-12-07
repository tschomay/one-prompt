// Best in Show — chapter layouts (data only). Rules live in src/logic/rules.js.
// Plot index = y * W + x. `blocked` plots are stones or a pond. `plants` are pre-planted.
// `exhibits` are the show's categories; each ticks when the board meets it at the end of a day.

export const CHAPTERS = [
  {
    id: 'sowing',
    season: 'Spring',
    title: 'Sowing',
    deadline: 6,
    W: 3,
    H: 3,
    blocked: [],
    plants: [],
    packets: { bean: 1, marigold: 1 },
    exhibits: [
      { id: 'bean', need: 'ripe', kind: 'bean', count: 1, title: 'A ripe Runner Bean' },
      { id: 'bloom', need: 'ripe', kind: 'marigold', count: 1, title: 'A marigold in full bloom' },
    ],
    // Reference solution, found by scripts/find-solutions.mjs and replayed by scripts/verify-chapters.mjs.
    // b=Runner Bean g=Marigold r=Marrow c=White Clover; rN = plant at plot N; E = end the day.
    reference: 'b0 g2 E E E',
  },
  {
    id: 'shade',
    season: 'Summer',
    title: 'Shade Week',
    deadline: 8,
    W: 4,
    H: 3,
    blocked: [5],
    plants: [],
    packets: { bean: 2, marigold: 1, marrow: 1 },
    exhibits: [
      { id: 'marrowNear', need: 'ripeNear', kind: 'marrow', near: 'marigold', nearRipe: true, title: 'A ripe Marrow beside a Marigold in bloom' },
      { id: 'twoBeans', need: 'ripe', kind: 'bean', count: 2, title: 'Two ripe Runner Beans' },
    ],
    // Reference solution, found by scripts/find-solutions.mjs and replayed by scripts/verify-chapters.mjs.
    // b=Runner Bean g=Marigold r=Marrow c=White Clover; rN = plant at plot N; E = end the day.
    reference: 'b0 b1 E g3 r7 E E E',
  },
  {
    id: 'income',
    season: 'Autumn',
    title: 'Seed Money',
    deadline: 9,
    W: 4,
    H: 4,
    blocked: [5, 10],
    plants: [],
    packets: { marrow: 2, marigold: 1, clover: 1, bean: 1 },
    exhibits: [
      { id: 'threeMarrows', need: 'ripe', kind: 'marrow', count: 3, title: 'Three ripe Marrows' },
      { id: 'clover', need: 'ripe', kind: 'clover', count: 1, title: 'A ripe White Clover' },
    ],
    // Reference solution, found by scripts/find-solutions.mjs and replayed by scripts/verify-chapters.mjs.
    // b=Runner Bean g=Marigold r=Marrow c=White Clover; rN = plant at plot N; E = end the day.
    reference: 'r0 r1 E c2 g3 E b4 E r6 E r7 E r8 E r9 E',
  },
  {
    id: 'show',
    season: 'Show Day',
    title: 'Best in Show',
    deadline: 9,
    W: 4,
    H: 4,
    blocked: [3, 12],
    plants: [{ cell: 9, kind: 'marrow', stage: 2 }],
    packets: { marigold: 1, clover: 1, bean: 1 },
    exhibits: [
      { id: 'agathe', need: 'ripe', kind: 'marrow', count: 1, title: "Agathe's Marrow, ripe" },
      { id: 'twoClover', need: 'ripe', kind: 'clover', count: 2, title: 'Two ripe White Clovers' },
      { id: 'shared', need: 'ripeNear', kind: 'marrow', near: 'marigold', nearRipe: true, title: 'Agathe’s Marrow beside a Marigold in bloom' },
    ],
    // Reference solution, found by scripts/find-solutions.mjs and replayed by scripts/verify-chapters.mjs.
    // b=Runner Bean g=Marigold r=Marrow c=White Clover; rN = plant at plot N; E = end the day.
    reference: 'c0 g5 E E c1 E',
  },
];
