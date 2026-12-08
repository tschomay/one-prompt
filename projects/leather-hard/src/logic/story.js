// The story package for Leather Hard (docs/story.md). Lines are pre-written and baked here: there are
// no runtime AI calls. scripts/lint-story.mjs enforces the rules in docs/story.md § Lint.
//
// A beat is bound to a room and a trigger. `plants` are setups, `payoffs` pay off a setup or a hidden
// fact, and `reveals` tell the player a hidden fact. An empty speaker is narration.

export const TRIGGERS = Object.freeze(['room-enter', 'room-clear', 'boss-defeated', 'sculpt-start', 'door-close']);

// Plants: setups, planted by the beat that lists them in `plants`.
export const PLANTS = Object.freeze({
  P1: { name: 'the door shuts at the bend' },
  P2: { name: 'wet can change, dry can\'t' },
  P3: { name: 'the Standard\'s rule' },
});

// Hidden facts: true in the world, told by the beat that lists them in `reveals`. No earlier line may carry `text`.
export const HIDDEN = Object.freeze({
  H1: { text: 'Leave Wedge soft. It should decide.' },
  H2: { text: 'I\'m not ready to be set.' },
});

// Props that are tiles on the map (the room's glyph must be present). Every other prop is decor and must
// be in the room's props list.
export const TILE_PROPS = Object.freeze({
  'slip-bucket': 'b',
  'hot-shelf': 'h',
  'glaze-pool': 'g',
  wheel: 'w',
  'rib-tool': 'r',
});

// Rooms with no beat of their own, and why.
export const SILENT_ROOMS = Object.freeze({
  '2-3': 'a run through the ribs; it leads straight into the Vera Vase room, where her line plays',
});

export const BEATS = Object.freeze([
  {
    id: 'b01', room: '1-1', trigger: 'room-enter', speaker: 'Cone Six', props: ['wedging-table'],
    lines: [
      'Morning, greenware. I\'m Cone Six. I tell the kiln when it\'s done.',
      'I bend when the kiln is hot enough. Then the door shuts, and then it\'s too late to change anything.',
      'Wet clay can change. Dry clay can\'t. Keep your slip on you.',
    ],
    plants: ['P1', 'P2'], payoffs: [], reveals: [],
  },
  {
    id: 'b02', room: '1-2', trigger: 'room-enter', speaker: 'Dame Dish', props: ['rib-tool'],
    lines: ['The ribs hang on the rack for a reason. Proper pieces are round.'],
    plants: ['P3'], payoffs: [], reveals: [],
  },
  {
    id: 'b03', room: '1-3', trigger: 'room-enter', speaker: 'Cone Six', props: ['slip-bucket'],
    lines: ['A charger. Pull back and let go, and the slip goes where you aim it.'],
    plants: [], payoffs: [], reveals: [],
  },
  {
    id: 'b04', room: '1-B', trigger: 'room-enter', speaker: 'Dame Dish', props: [],
    lines: ['Round is a virtue, dear. So is being glazed.'],
    plants: [], payoffs: [], reveals: [],
  },
  {
    id: 'b05', room: '2-1', trigger: 'room-enter', speaker: 'Vera Vase', props: ['drying-rack'],
    lines: ['You are not in the Standard.'],
    plants: [], payoffs: ['P3'], reveals: [],
  },
  {
    id: 'b06', room: '2-2', trigger: 'room-enter', speaker: 'Cone Six', props: ['slip-bucket'],
    lines: ['I didn\'t tell you I bend when I\'m warm. I\'m warm now.'],
    plants: [], payoffs: [], reveals: [],
  },
  {
    id: 'b07', room: '2-B', trigger: 'room-enter', speaker: 'Vera Vase', props: ['drying-rack'],
    lines: ['Proper pieces are finished.'],
    plants: [], payoffs: [], reveals: [],
  },
  {
    id: 'b08', room: '3-1', trigger: 'room-enter', speaker: 'Inspector Ash', props: ['glaze-pool', 'reclaim-bin'],
    lines: [
      'Unfinished. Reclaim.',
      'Dry things can\'t change, so they go in the reclaim bin.',
    ],
    plants: [], payoffs: ['P2'], reveals: [],
  },
  {
    id: 'b09', room: '3-2', trigger: 'room-enter', speaker: 'Cone Six', props: ['hot-shelf'],
    lines: ['I\'m not ready to be set. I\'ve been pretending I am.'],
    plants: [], payoffs: [], reveals: ['H2'],
  },
  {
    id: 'b10', room: '3-3', trigger: 'room-enter', speaker: 'Inspector Ash', props: ['glaze-pool', 'hot-shelf'],
    lines: ['Hold still. I\'m inspecting.'],
    plants: [], payoffs: [], reveals: [],
  },
  {
    id: 'b11', room: '3-B', trigger: 'room-enter', speaker: 'Inspector Ash', props: ['reclaim-bin'],
    lines: ['Hold still in your glaze. I can only grade what stays still.'],
    plants: [], payoffs: [], reveals: [],
  },
  {
    id: 'b12', room: '4-1', trigger: 'room-enter', speaker: '', props: ['wheel'],
    lines: ['The floor turns under you. The wheel doesn\'t care where you were going.'],
    plants: [], payoffs: [], reveals: [],
  },
  {
    id: 'b13', room: '4-2', trigger: 'room-enter', speaker: 'Cone Six', props: ['hot-shelf'],
    lines: ['Hot shelves warm on the way to the kiln. That\'s the one I warned you about.'],
    plants: [], payoffs: ['P1'], reveals: [],
  },
  {
    id: 'b14', room: '4-3', trigger: 'room-enter', speaker: '', props: ['rib-tool'],
    lines: [
      'Pinned to the kiln log, in Hettie\'s hand: "Leave Wedge soft. It should decide."',
      'The Standard only decides what it\'s given.',
    ],
    plants: [], payoffs: ['P2', 'P3'], reveals: ['H1'],
  },
  {
    id: 'b15', room: '4-K', trigger: 'sculpt-start', speaker: 'Cone Six', props: ['kiln-door'],
    lines: ['It\'s all right. I bend now, and it\'s all right.'],
    plants: [], payoffs: ['H2'], reveals: [],
  },
  {
    id: 'b16', room: '4-K', trigger: 'door-close', speaker: '', props: ['kiln-door'],
    lines: ['The door shuts exactly when Cone Six bends, the way it said it would.'],
    plants: [], payoffs: ['P1'], reveals: [],
  },
  {
    id: 'b17', room: '4-K', trigger: 'door-close', speaker: '', props: [],
    lines: ['Some things are only finished when you say so.'],
    plants: [], payoffs: [], reveals: [],
  },
]);

export function beatsFor(roomId, trigger = 'room-enter') {
  return BEATS.filter((b) => b.room === roomId && b.trigger === trigger);
}
