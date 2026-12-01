// Every puzzle: the solver-found board (designs.json, from the design search — see docs/puzzles.md)
// plus the hand-authored layer: title, the goal object's story name and look, the HUD goal line,
// and the two authored hint tiers (tier 3 is computed live by the solver, ADR 0003).
import designs from './designs.js';

// goalProp: the generator's id → the story's id/kind/name for the goal object
const META = {
  '1-1': { why: "Gran's first chore: the ledger in the Weighhouse loft holds every weighing Poise ever did — and the clue Whit doesn't understand yet.", chapter: 1, title: 'The Ledger', goal: { id: 'ledger', kind: 'ledger', name: 'ledger' }, what: 'Whit', tagName: 'the ledger',
    hints: ['Whit weighs one. She only goes up if the other pan comes down — gently, heavier by exactly one.', "Step Whit into the pan that's down, beside the parcel. Then let Tare step into the pan that's up."] },
  '1-2': { why: 'The post must go down to the harbour, and the post chute is the way it goes.', chapter: 1, title: 'Second Post', goal: { id: 'chute', kind: 'chute', name: 'post chute' }, what: 'the post sack', tagName: 'the post chute',
    hints: ["Cargo needs company: the sack (2) only moves when the creatures beside it weigh at least two. Whit and Tare together can lift anything here.", 'Ride the sack down in one pan with Whit while Tare balances in the other — then bring Tare down too, to lift the sack into the chute.'] },
  '1-3': { why: "Whit can't leave for the harbour without Gran's gate key; the yard gate is at the bottom of the yard.", chapter: 1, title: 'The Gate Key', goal: { id: 'gate', kind: 'gate', name: 'yard gate', label: 'YARD' }, what: 'the gate key', tagName: 'the yard gate',
    hints: ["The key weighs one: anyone can carry it — but only where they're standing. It can't go anywhere on its own.", 'Use the box as ballast in the right-hand lift, and let Tare walk the key down one level at a time while Whit works the pans.'] },
  '1-4': { why: 'Whit sets off to fetch Bartolo, carrying the second post sack down to the Harbour Stairs.', chapter: 1, title: 'The Weighhouse Steps', goal: { id: 'stairs', kind: 'stairs', name: 'Harbour Stairs', label: 'HARBOUR' }, what: 'Whit and the post sack', tagName: 'the Harbour Stairs',
    hints: ["Both Whit and the sack must finish at the Harbour Stairs, and the sack only moves when Tare (or Whit and Tare) stands beside it.", 'Shuttle the jar and the box as ballast to bring empty pans back up; the last trip down carries Whit and Tare together.'] },
  '2-1': { why: 'The gulls know where Bartolo is — and they only talk on their gossip bench, on the middle terrace.', chapter: 2, title: 'Gossip Bench', goal: { id: 'bench', kind: 'bench', name: 'gossip bench' }, what: 'Whit', tagName: 'the gossip bench',
    hints: ['The bench is on the middle terrace. Pans only stop at the middle when both weigh exactly the same.', 'Make the two pans equal with Whit in one of them.'] },
  '2-2': { why: "The gulls' price for directions: their lobster pot, delivered to the fishing boat.", chapter: 2, title: 'Lobster Pot', goal: { id: 'fishing_boat', kind: 'fishing_boat', name: 'fishing boat' }, what: 'the lobster pot', tagName: 'the fishing boat',
    hints: ['A level scale is a bridge: at the middle, you can step from one side to the other.', 'Keep a gull riding with the pot — cargo only moves with somebody beside it.'] },
  '2-3': { why: "Bartolo won't come ashore, so Whit goes out to his boat, the Even Keel.", chapter: 2, title: 'The Even Keel', goal: { id: 'keel', kind: 'keel', name: 'Even Keel' }, what: 'Whit', tagName: 'the Even Keel',
    hints: ["Whit can always ride down alone against an empty pan. Getting back up is the hard part — so don't go down too early.", 'The gulls are a matched pair: two and two. Use them to bring a scale level at the right moment.'] },
  '2-4': { why: "Seven doesn't ride up on nothing: Bartolo needs his old anchor at the Cistern Stairs gate as counterweight.", chapter: 2, title: 'The Old Anchor', goal: { id: 'gate', kind: 'gate', name: 'Cistern Stairs gate', label: 'CISTERNS' }, what: 'the anchor', tagName: 'the Cistern Stairs gate',
    hints: ['The anchor weighs five: it needs at least five weight of helpers standing beside it to be moved.', 'Let the anchor ride down on its own as counterweight — cargo can swing as hard as it likes — and have the helpers meet it at the bottom.'] },
  '3-1': { why: 'Climbing the Cistern Stairs: water is the counterweight now, and the pump landing is the first stop.', chapter: 3, title: 'Water Goes Down', goal: { id: 'pump', kind: 'pump', name: 'pump landing' }, what: 'Bartolo', tagName: 'the pump landing',
    hints: ['A jug under a spout fills up to four. Pour it out at a drain and it weighs one again.', 'Bartolo weighs seven: he rides only when the other side is six, seven or eight.'] },
  '3-2': { why: 'The next stretch of stairs crosses the laundry terrace.', chapter: 3, title: 'Laundry Day', goal: { id: 'washing', kind: 'washing', name: 'laundry terrace' }, what: 'Bartolo', tagName: 'the laundry terrace',
    hints: ['Water only goes down. Fill the jugs high, and empty them low.', 'Bartolo needs a matched counterweight at every step — count the pans before he steps in.'] },
  '3-3': { why: 'The key to the top gate is kept in the cistern office.', chapter: 3, title: 'The Cistern Office', goal: { id: 'office', kind: 'office', name: 'cistern office' }, what: 'Whit', tagName: 'the cistern office',
    hints: ['Bartolo is the heaviest counterweight here — sometimes the way up for Whit is the way down for him.', "Ladders are for small folk: Whit and Tare can climb back up, Bartolo can't."] },
  '3-4': { why: 'Bartolo has to come through the Upper Gate into Upper Poise.', chapter: 3, title: 'The Upper Gate', goal: { id: 'gate', kind: 'gate', name: 'Upper Gate', label: 'UPPER POISE' }, what: 'Bartolo', tagName: 'the Upper Gate',
    hints: ['Two full jugs weigh eight: one more than Bartolo.', 'Fill the jugs before you need them — and leave someone small up top to work the pans.'] },
  '4-1': { why: 'Brioche will point the way to Nanette once her bread basket reaches the bakery hatch.', chapter: 4, title: 'The Bakery Hatch', goal: { id: 'hatch', kind: 'hatch', name: 'bakery hatch' }, what: 'the bread basket', tagName: 'the bakery hatch',
    hints: ['Brioche is an Upper and Bartolo is a Lower: they will never share a pan. Opposite pans are fine.', 'Put the two of them in opposite pans of the same scale — then let Whit tip it.'] },
  '4-2': { why: "Nanette lives past the lemon terrace — and Uppers and Lowers won't share a pan.", chapter: 4, title: 'The Lemon Terrace', goal: { id: 'terrace', kind: 'terrace', name: 'lemon terrace' }, what: 'Bartolo', tagName: 'the lemon terrace',
    hints: ['Five and three is eight: Brioche and Tare together outweigh Bartolo by one.', "Brioche won't ride with Bartolo — but she'll happily ride against him."] },
  '4-3': { why: "Whit knocks at Nanette's door.", chapter: 4, title: "Nanette's Door", goal: { id: 'door', kind: 'door', name: "Nanette's door" }, what: 'Whit', tagName: "Nanette's door",
    hints: ['Somebody heavy has to come down so Whit can go up — and they must not share a pan on the way.', 'The jug is the only weight you can change. Decide where it should be full.'] },
  '4-4': { why: 'Nanette agrees to come down to the Great Scale, by the Middle Stairs.', chapter: 4, title: 'The Middle Stairs', goal: { id: 'stairs', kind: 'stairs', name: 'Middle Stairs', label: 'MIDDLE' }, what: 'Nanette', tagName: 'the Middle Stairs',
    hints: ['Nanette weighs eight: she only rides when the other pan holds seven, eight or nine.', 'Bartolo is seven… but they will not share a pan. Opposite pans, though — that works.'] },
  '5-1': { why: 'Bartolo goes first: down to the Middle Square, where the Great Scale stands.', chapter: 5, title: 'Lower Keeper', goal: { id: 'square', kind: 'square', name: 'Middle Square' }, what: 'Bartolo', tagName: 'the Middle Square',
    hints: ['Everything you know at once: team lifts, water, level, and who will not share a pan.', 'Plan the jug first: where must it be full, and where must it be empty?'] },
  '5-2': { why: 'Then Nanette — with Bartolo there too, and nobody sharing a pan.', chapter: 5, title: 'Upper Keeper', goal: { id: 'square', kind: 'square', name: 'Middle Square' }, what: 'Nanette and Bartolo', tagName: 'the Middle Square',
    hints: ['Both Keepers must reach the Middle Square. Each one is the other\'s best counterweight — in opposite pans.', 'Eight against seven is a gentle ride. Use it twice.'] },
  '5-3': { why: "Eight sinks against seven. One small bird is the difference: into Bartolo's pan.", chapter: 5, title: 'And a Pinch', goal: { id: 'great', kind: 'great', label: 'GREAT SCALE' }, what: 'Whit', tagName: "Bartolo's pan",
    hints: ['Eight. Seven. And…', "Whit goes in Bartolo's pan."] },
};

// The finale board is hand-built: the Great Scale, Nanette sunk in her pan, Bartolo up in his, and a
// ladder for small folk. One move — the lightest piece into the lighter pan.
const FINALE = {
  id: '5-3',
  gentle: 1,
  handler: 'team',
  feud: true,
  map: [
    '.|..==|.',
    '=|==H=|=',
    '=|....|=',
  ],
  scales: [{ id: 'great', l: 1, r: 6, y: 1, name: 'great' }],
  props: [{ id: 'square', x: 3, y: 1, place: false, kind: 'square', name: 'Middle Square' }],
  entities: [
    { id: 'nanette', w: 8, size: 2, side: 'upper', at: 'pan:great:L' },
    { id: 'bartolo', w: 7, size: 2, side: 'lower', at: 'pan:great:R' },
    { id: 'whit', w: 1, at: [2, 1] },
    { id: 'tare', w: 3, at: [3, 1] },
  ],
  goal: { at: [{ e: 'whit', in: ['pan:great:R'] }], pos: [{ s: 'great', pos: 0 }] },
};

const ENTITY_SIDES = { bartolo: 'lower', hearsay: 'lower', rumour: 'lower', brioche: 'upper', nanette: 'upper' };
const SIZES = { bartolo: 2, brioche: 2, nanette: 2 };

function build(id) {
  const meta = META[id];
  let def = id === '5-3' ? JSON.parse(JSON.stringify(FINALE)) : JSON.parse(JSON.stringify(designs[id]));
  if (id !== '5-3') {
    // rename the generator's goal prop to the story's object
    const gp = def.props[0];
    const oldId = gp.id;
    Object.assign(gp, { id: meta.goal.id, kind: meta.goal.kind, name: meta.goal.name, label: meta.goal.label, place: true });
    def.goal.at.forEach((g) => { g.in = g.in.map((w) => (w === oldId ? meta.goal.id : w)); });
    def.entities.forEach((e) => {
      if (SIZES[e.id]) e.size = SIZES[e.id];
      if (def.feud && ENTITY_SIDES[e.id]) e.side = ENTITY_SIDES[e.id];
      for (const k of Object.keys(e)) if (e[k] === undefined || e[k] === null) delete e[k];
    });
  }
  def.id = id;
  const goalHtml = `${meta.what} <span class="arrow">➜</span> ${meta.tagName}`;
  const propNames = Object.fromEntries((def.props || []).map((p) => [p.id, p.name ? `the ${p.name}` : p.id]));
  return { id, def, meta: { ...meta, id, goalHtml, goalName: meta.tagName, propNames } };
}

export const ORDER = ['1-1', '1-2', '1-3', '1-4', '2-1', '2-2', '2-3', '2-4', '3-1', '3-2', '3-3', '3-4', '4-1', '4-2', '4-3', '4-4', '5-1', '5-2', '5-3'].filter((id) => id === '5-3' || designs[id]);
export const LEVEL_LIST = ORDER.map(build);
export const LEVEL_BY_ID = Object.fromEntries(LEVEL_LIST.map((L) => [L.id, L]));
// plain level defs (for the linter and tools)
export const LEVELS = LEVEL_LIST.map((L) => L.def);
