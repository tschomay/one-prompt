// The rooms of Leather Hard: four shelves of three rooms and a boss each, then the kiln mouth.
//
// Legend (see docs/design.md): . floor · # shelf (solid) · S start · X exit · c checkpoint ·
// b slip bucket · h hot shelf · g glaze pool · w wheel · K kiln mouth ·
// o slump · d bisque · r rib (facing: 'x' sweeps toward +x, 'z' toward +z) · D Dame Dish ·
// V Vera Vase · A Inspector Ash · W Kiln Warden (its jets are the threat; the glyph places it).
//
// Every room is 11 wide and 9 tall. `clear`: 'clear' (all `must` enemies down), 'boss' (the boss down),
// 'run' (the exit is open from the start; the route snakes, and the hazards sit in its corridors),
// 'kiln' (reach a K tile through the Warden's jets; the sculpt follows).

const ROOM_W = 11;

export const ROOMS = [
  // ---- Shelf 1: The Wedging Table (tutorial) ----
  {
    id: '1-1', shelf: 1, title: 'Wake on the wedging table', clear: 'clear',
    props: ['wedging-table', 'slip-bucket'],
    map: [
      '###########',
      '#.........#',
      '#.S.....c.#',
      '#.........#',
      '#...o.....#',
      '#.........#',
      '#.o....o..#',
      '#.........#',
      '#####X#####',
    ],
    ribs: [],
  },
  {
    id: '1-2', shelf: 1, title: 'The ribs on the rack', clear: 'clear',
    props: ['wedging-table', 'rib-tool'],
    map: [
      '###########',
      '#.........#',
      '#.S.......#',
      '#.........#',
      '#..r......#',
      '#.........#',
      '#......o..#',
      '#.........#',
      '#####X#####',
    ],
    ribs: [{ x: 3, z: 4, facing: 'x' }],
  },
  {
    id: '1-3', shelf: 1, title: 'Slip, and the bisque charger', clear: 'clear',
    props: ['slip-bucket', 'drying-rack'],
    map: [
      '###########',
      '#.........#',
      '#.S.....b.#',
      '#.........#',
      '#.....d...#',
      '#.........#',
      '#.........#',
      '#.........#',
      '#####X#####',
    ],
    ribs: [],
  },
  {
    id: '1-B', shelf: 1, title: 'Dame Dish', clear: 'boss', boss: 'dish',
    props: ['slip-bucket', 'wedging-table'],
    map: [
      '###########',
      '#.........#',
      '#.S.......#',
      '#.........#',
      '#....D....#',
      '#.........#',
      '#.......b.#',
      '#.........#',
      '#####X#####',
    ],
    ribs: [],
  },

  // ---- Shelf 2: The Drying Rack ----
  {
    id: '2-1', shelf: 2, title: 'Among the drying ware', clear: 'clear',
    props: ['drying-rack', 'rib-tool', 'slip-bucket'],
    map: [
      '###########',
      '#.........#',
      '#.S.r.....#',
      '#.........#',
      '#..d....o.#',
      '#.........#',
      '#...o.....#',
      '#.r....d..#',
      '#####X#####',
    ],
    ribs: [{ x: 4, z: 2, facing: 'z' }, { x: 2, z: 7, facing: 'x' }],
  },
  {
    id: '2-2', shelf: 2, title: 'The bucket line', clear: 'clear',
    props: ['drying-rack', 'slip-bucket'],
    map: [
      '###########',
      '#.........#',
      '#.S...b...#',
      '#...#.....#',
      '#..d..#.d.#',
      '#.....#...#',
      '#...o..o..#',
      '#.b.......#',
      '#####X#####',
    ],
    ribs: [],
  },
  {
    id: '2-3', shelf: 2, title: 'Run the rack', clear: 'run',
    props: ['drying-rack', 'rib-tool'],
    map: [
      '###########',
      '#.........#',
      '#.S.r.r.r.#',
      '#########.#',
      '#....r....#',
      '#.#########',
      '#.....r...#',
      '#.........#',
      '#####X#####',
    ],
    ribs: [
      { x: 4, z: 2, facing: 'z' }, { x: 6, z: 2, facing: 'z' }, { x: 8, z: 2, facing: 'z' },
      { x: 5, z: 4, facing: 'x' }, { x: 6, z: 6, facing: 'x' },
    ],
  },
  {
    id: '2-B', shelf: 2, title: 'Vera Vase', clear: 'boss', boss: 'vase',
    props: ['drying-rack', 'slip-bucket'],
    map: [
      '###########',
      '#.........#',
      '#.S.......#',
      '#...###...#',
      '#.....V...#',
      '#...###...#',
      '#.b.......#',
      '#.........#',
      '#####X#####',
    ],
    ribs: [],
  },

  // ---- Shelf 3: The Glaze Room ----
  {
    id: '3-1', shelf: 3, title: 'Glaze on the floor', clear: 'clear',
    props: ['glaze-pool', 'slip-bucket', 'reclaim-bin'],
    map: [
      '###########',
      '#.........#',
      '#.S.ggg...#',
      '#...ggg...#',
      '#.o.....d.#',
      '#.........#',
      '#...d.gg..#',
      '#.b....gg.#',
      '#####X#####',
    ],
    ribs: [],
  },
  {
    id: '3-2', shelf: 3, title: 'Hot shelves', clear: 'clear',
    props: ['hot-shelf', 'slip-bucket'],
    map: [
      '###########',
      '#.........#',
      '#.S.h.h.h.#',
      '#.........#',
      '#.h.h.d.h.#',
      '#.........#',
      '#.h.h.h.o.#',
      '#.b.......#',
      '#####X#####',
    ],
    ribs: [],
  },
  {
    id: '3-3', shelf: 3, title: 'The inspection run', clear: 'run',
    props: ['glaze-pool', 'hot-shelf', 'rib-tool'],
    map: [
      '###########',
      '#.........#',
      '#.S.r.g...#',
      '#########.#',
      '#.h...h...#',
      '#.#########',
      '#.....r...#',
      '#..g....h.#',
      '#####X#####',
    ],
    ribs: [{ x: 4, z: 2, facing: 'z' }, { x: 6, z: 6, facing: 'z' }],
  },
  {
    id: '3-B', shelf: 3, title: 'Inspector Ash', clear: 'boss', boss: 'ash',
    props: ['glaze-pool', 'reclaim-bin', 'slip-bucket'],
    map: [
      '###########',
      '#.........#',
      '#.S.......#',
      '#.........#',
      '#....A....#',
      '#.........#',
      '#.......b.#',
      '#.........#',
      '#####X#####',
    ],
    ribs: [],
  },

  // ---- Shelf 4: The Kiln Mouth ----
  {
    id: '4-1', shelf: 4, title: 'Turning', clear: 'clear',
    props: ['wheel', 'slip-bucket'],
    map: [
      '###########',
      '#.........#',
      '#.S.......#',
      '#..www....#',
      '#..www.o..#',
      '#..www....#',
      '#.d.......#',
      '#.b.......#',
      '#####X#####',
    ],
    ribs: [],
  },
  {
    id: '4-2', shelf: 4, title: 'Warming up', clear: 'clear',
    props: ['hot-shelf', 'rib-tool', 'slip-bucket'],
    map: [
      '###########',
      '#.........#',
      '#.S.h.h...#',
      '#.r.......#',
      '#.h.h.d.h.#',
      '#.........#',
      '#.h.h.o..d#',
      '#.....b...#',
      '#####X#####',
    ],
    ribs: [{ x: 2, z: 3, facing: 'x' }],
  },
  {
    id: '4-3', shelf: 4, title: 'The long shelf', clear: 'run',
    props: ['wheel', 'hot-shelf', 'rib-tool', 'kiln-door'],
    map: [
      '###########',
      '#.........#',
      '#.S..w.h..#',
      '#########.#',
      '#..r.w....#',
      '#.#########',
      '#.h.....w.#',
      '#.....r...#',
      '#####X#####',
    ],
    ribs: [{ x: 3, z: 4, facing: 'x' }, { x: 6, z: 7, facing: 'z' }],
  },
  {
    id: '4-K', shelf: 4, title: 'The kiln mouth', clear: 'kiln', boss: 'warden',
    props: ['kiln-door', 'hot-shelf'],
    map: [
      '###########',
      '#...W.....#',
      '#.S.......#',
      '#########.#',
      '#......h..#',
      '#.#########',
      '#.........#',
      '#.........#',
      '####K#K####',
    ],
    ribs: [],
  },
];

export const ROOM_COUNT = ROOMS.length;

export function roomIndex(id) {
  return ROOMS.findIndex((r) => r.id === id);
}

export function roomById(id) {
  return ROOMS.find((r) => r.id === id) ?? null;
}

export { ROOM_W };
