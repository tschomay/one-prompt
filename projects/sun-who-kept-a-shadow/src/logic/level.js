// Level parsing: ASCII map → tiles, static casters, and the dynamic objects whose state the
// puzzle tracks (seeds, ice, Ambrose, Gloria's lean). Every caster shape here is also the exact
// shape the renderer uses for its invisible shadow proxy (ADR 0002).

export const TILE = {
  GROUND: 'ground',
  WALL: 'wall',
  WATER: 'water',
  SEED: 'seed',
  ICE: 'ice',
};

const box = (x, z, h, inset = 0.03, y0 = 0) => ({ type: 'box', x0: x + inset, x1: x + 1 - inset, y0, y1: h, z0: z + inset, z1: z + 1 - inset });

// Shape factories, keyed by map character. Each returns the caster shapes for a tile at (x, z).
export const SHAPES = {
  hedge: (x, z, h = 1) => [box(x, z, h)],
  block: (x, z, h) => [box(x, z, h)],
  tree: (x, z) => [
    { type: 'cyl', cx: x + 0.5, cz: z + 0.5, r: 0.14, y0: 0, y1: 1.0 },
    { type: 'ell', cx: x + 0.5, cy: 1.35, cz: z + 0.5, rx: 0.62, ry: 0.42, rz: 0.62 },
  ],
  pergola: (x, z) => [{ type: 'box', x0: x + 0.02, x1: x + 0.98, y0: 1.2, y1: 1.32, z0: z + 0.02, z1: z + 0.98 }],
  parasol: (x, z) => [{ type: 'ell', cx: x + 0.5, cy: 1.0, cz: z + 0.5, rx: 0.6, ry: 0.13, rz: 0.6 }],
  bench: (x, z) => [{ type: 'box', x0: x + 0.06, x1: x + 0.94, y0: 0.3, y1: 0.4, z0: z + 0.12, z1: z + 0.88 }],
  sundial: (x, z) => [
    { type: 'cyl', cx: x + 0.5, cz: z + 0.5, r: 0.28, y0: 0, y1: 0.95 },
    { type: 'cyl', cx: x + 0.5, cz: z + 0.5, r: 0.42, y0: 0.95, y1: 1.05 },
  ],
  boulder: (x, z) => [{ type: 'ell', cx: x + 0.5, cy: 0.3, cz: z + 0.5, rx: 0.42, ry: 0.38, rz: 0.42 }],
  pot: (x, z) => [{ type: 'cyl', cx: x + 0.5, cz: z + 0.5, r: 0.3, y0: 0, y1: 0.5 }],
  hive: (x, z) => [box(x, z, 0.7, 0.12)],
  sunflower: (x, z) => [
    { type: 'cyl', cx: x + 0.5, cz: z + 0.5, r: 0.1, y0: 0, y1: 0.95 },
    { type: 'ell', cx: x + 0.5, cy: 1.15, cz: z + 0.5, rx: 0.55, ry: 0.55, rz: 0.55 },
  ],
  ice: (x, z) => [box(x, z, 1.0, 0.05)],
  drift: (x, z) => [box(x, z, 0.4, 0.05)],
  ambrose: (x, z) => [{ type: 'ell', cx: x + 0.5, cy: 0.45, cz: z + 0.5, rx: 0.47, ry: 0.55, rz: 0.47 }],
  gloria: (x, z, lean) => lean
    ? [
        { type: 'cyl', cx: x + 0.5, cz: z + 0.5, r: 0.12, y0: 0, y1: 0.9 },
        { type: 'ell', cx: x + 0.5 + lean.dx * 0.95, cy: 1.15, cz: z + 0.5 + lean.dz * 0.95, rx: 0.58, ry: 0.58, rz: 0.58 },
      ]
    : [
        { type: 'cyl', cx: x + 0.5, cz: z + 0.5, r: 0.12, y0: 0, y1: 1.6 },
        { type: 'ell', cx: x + 0.5, cy: 1.85, cz: z + 0.5, rx: 0.58, ry: 0.58, rz: 0.58 },
      ],
};

// Map legend. kind: what the tile is for walking; shape: static caster factory; dyn: dynamic object.
export const LEGEND = {
  '.': { kind: TILE.GROUND, deco: 'grass' },
  ',': { kind: TILE.GROUND, deco: 'path' },
  'f': { kind: TILE.GROUND, deco: 'flowers' },
  'D': { kind: TILE.GROUND, deco: 'grass', dot: true },
  'G': { kind: TILE.GROUND, deco: 'goal', goal: true },
  'P': { kind: TILE.GROUND, deco: 'pergola', shape: 'pergola' },
  'B': { kind: TILE.GROUND, deco: 'bench', shape: 'bench' },
  'U': { kind: TILE.GROUND, deco: 'parasol', shape: 'parasol' },
  '=': { kind: TILE.GROUND, deco: 'bridge' },
  '#': { kind: TILE.WALL, deco: 'hedge', shape: 'hedge', h: 1 },
  'T': { kind: TILE.WALL, deco: 'tree', shape: 'tree' },
  'S': { kind: TILE.WALL, deco: 'sundial', shape: 'sundial' },
  'o': { kind: TILE.WALL, deco: 'boulder', shape: 'boulder' },
  'p': { kind: TILE.WALL, deco: 'pot', shape: 'pot' },
  'h': { kind: TILE.WALL, deco: 'hive', shape: 'hive' },
  '~': { kind: TILE.WATER, deco: 'water' },
  's': { kind: TILE.SEED, deco: 'seed', dyn: 'seed' },
  'I': { kind: TILE.ICE, deco: 'ice', dyn: 'ice' },
  'i': { kind: TILE.ICE, deco: 'drift', dyn: 'drift' },
  'A': { kind: TILE.GROUND, deco: 'grass', dyn: 'ambrose' },
  'g': { kind: TILE.WALL, deco: 'gloria', dyn: 'gloria' },
};
for (let n = 1; n <= 6; n++) LEGEND[String(n)] = { kind: TILE.WALL, deco: 'stone', shape: 'block', h: n * 0.5 };

export function parseLevel(def) {
  const rows = def.map;
  const H = rows.length;
  const W = rows[0].length;
  for (const r of rows) if (r.length !== W) throw new Error(`${def.id}: ragged map row "${r}"`);
  const tiles = [];
  const staticShapes = [];
  const seeds = [];
  const ice = [];
  let dot = -1;
  let goal = -1;
  let amb = -1;
  let gloria = -1;
  for (let z = 0; z < H; z++) {
    for (let x = 0; x < W; x++) {
      const ch = rows[z][x];
      const L = LEGEND[ch];
      if (!L) throw new Error(`${def.id}: unknown map char "${ch}" at ${x},${z}`);
      const i = z * W + x;
      tiles.push({ x, z, ch, kind: L.kind, deco: L.deco, h: L.h });
      if (L.shape) staticShapes.push(...SHAPES[L.shape](x, z, L.h));
      if (L.dot) dot = i;
      if (L.goal) goal = i;
      if (L.dyn === 'seed') seeds.push(i);
      if (L.dyn === 'ice' || L.dyn === 'drift') ice.push({ i, h: L.dyn === 'ice' ? 1.0 : 0.4, drift: L.dyn === 'drift' });
      if (L.dyn === 'ambrose') amb = i;
      if (L.dyn === 'gloria') gloria = i;
    }
  }
  if (dot < 0) throw new Error(`${def.id}: no Dot (D)`);
  if (goal < 0) throw new Error(`${def.id}: no goal (G)`);
  if (seeds.length > 30 || ice.length > 30) throw new Error(`${def.id}: too many dynamic objects`);
  return {
    ...def,
    W,
    H,
    tiles,
    staticShapes,
    seeds,
    ice,
    gloria,
    lean: def.lean || null,
    eclipseStop: def.eclipseStop ?? -1,
    goal,
    start: {
      sun: def.start?.sun ?? 0,
      dot,
      amb,
      grown: 0,
      melted: 0,
      lean: 0,
      done: false,
    },
  };
}

export const idx = (L, x, z) => z * L.W + x;
export const xz = (L, i) => [i % L.W, Math.floor(i / L.W)];
