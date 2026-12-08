// Tile grid: parsing ASCII rooms, walkability, and 8-way A* with no corner cutting.
// Cell (x, z) covers the world square [x, x+1) x [z, z+1). Its centre is (x + 0.5, z + 0.5).

export const T = Object.freeze({
  FLOOR: 0, SOLID: 1, HOT: 2, GLAZE: 3, WHEEL: 4, BUCKET: 5, CHECK: 6, EXIT: 7, KILN: 8,
});

const LETTER = {
  '.': T.FLOOR, S: T.FLOOR, '#': T.SOLID, h: T.HOT, g: T.GLAZE, w: T.WHEEL,
  b: T.BUCKET, c: T.CHECK, X: T.EXIT, K: T.KILN,
  // spawn letters are floor tiles with an enemy on them
  o: T.FLOOR, d: T.FLOOR, r: T.FLOOR, D: T.FLOOR, V: T.FLOOR, A: T.FLOOR, W: T.FLOOR,
};

export const SPAWN_LETTERS = new Set(['o', 'd', 'r', 'D', 'V', 'A', 'W']);

export function parseMap(rows) {
  const h = rows.length;
  const w = rows[0].length;
  rows.forEach((row, i) => {
    if (row.length !== w) throw new Error(`map row ${i} is ${row.length} wide, expected ${w}`);
  });
  const cells = new Uint8Array(w * h);
  const grid = {
    w, h, cells, spawns: [], start: null, exit: null, kiln: null,
    checkpoints: [], buckets: [], hot: [], glaze: [], wheels: [], floors: [],
  };
  for (let z = 0; z < h; z++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[z][x];
      if (!(ch in LETTER)) throw new Error(`unknown map glyph "${ch}" at ${x},${z}`);
      const code = LETTER[ch];
      cells[z * w + x] = code;
      if (code !== T.SOLID) grid.floors.push({ x, z });
      if (ch === 'S') grid.start = { x, z };
      if (ch === 'X') grid.exit = { x, z };
      if (ch === 'K') grid.kiln = { x, z };
      if (ch === 'c') grid.checkpoints.push({ x, z });
      if (ch === 'b') grid.buckets.push({ x, z });
      if (ch === 'h') grid.hot.push({ x, z });
      if (ch === 'g') grid.glaze.push({ x, z });
      if (ch === 'w') grid.wheels.push({ x, z });
      if (SPAWN_LETTERS.has(ch)) grid.spawns.push({ letter: ch, x, z });
    }
  }
  return grid;
}

export function cellCode(grid, x, z) {
  if (x < 0 || z < 0 || x >= grid.w || z >= grid.h) return T.SOLID;
  return grid.cells[z * grid.w + x];
}

export function isWalkableCell(grid, x, z) {
  return cellCode(grid, x, z) !== T.SOLID;
}

const DIRS8 = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
];

// Returns the cells from the start (exclusive) to the target (inclusive), or null.
// extraCost(x, z) adds a penalty for entering a cell; it never makes a cell walkable.
export function findPath(grid, sx, sz, tx, tz, extraCost = null, maxNodes = 4000) {
  if (sx === tx && sz === tz) return [];
  if (!isWalkableCell(grid, tx, tz)) return null;
  const W = grid.w;
  const key = (x, z) => z * W + x;
  const startKey = key(sx, sz);
  const goalKey = key(tx, tz);
  const best = new Map([[startKey, 0]]);
  const came = new Map();
  const closed = new Set();
  const open = [{ x: sx, z: sz, f: Math.hypot(tx - sx, tz - sz) }];
  let expanded = 0;
  while (open.length && expanded++ < maxNodes) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const cur = open[bi];
    open[bi] = open[open.length - 1];
    open.pop();
    const ck = key(cur.x, cur.z);
    if (closed.has(ck)) continue;
    if (ck === goalKey) {
      const path = [];
      let k = ck;
      while (k !== startKey) {
        path.push({ x: k % W, z: Math.floor(k / W) });
        k = came.get(k);
      }
      return path.reverse();
    }
    closed.add(ck);
    const g0 = best.get(ck);
    for (const [dx, dz, base] of DIRS8) {
      const nx = cur.x + dx;
      const nz = cur.z + dz;
      if (!isWalkableCell(grid, nx, nz)) continue;
      if (dx !== 0 && dz !== 0 && (!isWalkableCell(grid, cur.x + dx, cur.z) || !isWalkableCell(grid, cur.x, cur.z + dz))) continue;
      const nk = key(nx, nz);
      if (closed.has(nk)) continue;
      const ng = g0 + base + (extraCost ? extraCost(nx, nz) : 0);
      if (ng < (best.has(nk) ? best.get(nk) : Infinity)) {
        best.set(nk, ng);
        came.set(nk, ck);
        open.push({ x: nx, z: nz, f: ng + Math.hypot(tx - nx, tz - nz) });
      }
    }
  }
  return null;
}

// The nearest walkable cell to a world point, if its square is within maxDist of the point.
export function nearestWalkable(grid, px, pz, maxDist) {
  let best = null;
  let bestD = maxDist + 1e-9;
  const r = Math.ceil(maxDist) + 1;
  const cx = Math.floor(px);
  const cz = Math.floor(pz);
  for (let z = cz - r; z <= cz + r; z++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (!isWalkableCell(grid, x, z)) continue;
      const qx = Math.min(Math.max(px, x), x + 1);
      const qz = Math.min(Math.max(pz, z), z + 1);
      const d = Math.hypot(px - qx, pz - qz);
      if (d < bestD) {
        bestD = d;
        best = { x, z };
      }
    }
  }
  return best;
}
