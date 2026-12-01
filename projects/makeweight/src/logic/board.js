// Board geometry for Makeweight: a side-on cliff section.
//
// A level is authored as an ASCII elevation (top row = highest level) plus a list of scales,
// entities, spots and props. This module turns it into the logical graph the rules run on:
//
//   segment  – a maximal horizontal run of walkable cells on one level (creatures walk freely along it)
//   spot     – a named special cell inside a segment (spout, drain, or a story prop like "boat");
//              it is its own node, joined to its segment, so "on the boat" ≠ "on the quay"
//   pan      – each scale has a left and a right pan; a pan docks with the walkable cells beside its
//              shaft at whatever height the scale currently holds it
//
// Map characters:
//   .  air (also the shafts the pans hang in)        =  terrace (walkable)
//   H  terrace with a ladder up to the cell above      #  rock (solid, not walkable)
//   ~  sea (decor, not walkable)
//
// Pure: no DOM, no three.js. Shared by the game, the solver, the tests and the bot.

export const WALK = new Set(['=', 'H']);

export function parseBoard(def) {
  const rows = def.map;
  const H = rows.length;
  const W = Math.max(...rows.map((r) => r.length));
  const cell = (x, y) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return '.';
    const r = rows[H - 1 - y];
    return r[x] ?? '.';
  };
  const walkable = (x, y) => WALK.has(cell(x, y));

  // Pan shafts: columns a pan occupies at levels y-1..y+1 must be air.
  const shafts = new Set();
  for (const s of def.scales || []) {
    if (s.r - s.l < 2) throw new Error(`scale ${s.id}: pans must be at least two columns apart`);
    for (const x of [s.l, s.r]) for (let dy = -1; dy <= 1; dy++) {
      const k = `${x},${s.y + dy}`;
      if (shafts.has(k)) throw new Error(`scale ${s.id}: shaft at ${k} overlaps another scale`);
      if (WALK.has(cell(x, s.y + dy)) || cell(x, s.y + dy) === '#') throw new Error(`scale ${s.id}: shaft at ${k} is not air`);
      shafts.add(k);
    }
  }

  // Segments
  const nodes = []; // {id, kind:'seg'|'spot'|'pan', ...}
  const segAt = new Map(); // "x,y" -> node index
  for (let y = 0; y < H; y++) {
    let x = 0;
    while (x < W) {
      if (walkable(x, y) && !shafts.has(`${x},${y}`)) {
        const x0 = x;
        while (x < W && walkable(x, y) && !shafts.has(`${x},${y}`)) x++;
        const idx = nodes.length;
        nodes.push({ id: `seg:${x0},${y}`, kind: 'seg', y, x0, x1: x - 1 });
        for (let k = x0; k < x; k++) segAt.set(`${k},${y}`, idx);
      } else x++;
    }
  }

  const staticEdges = [];
  const ladderEdges = [];
  // Ladders: H at (x,y) joins the segment there with the segment at (x,y+1).
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (cell(x, y) === 'H') {
      const a = segAt.get(`${x},${y}`);
      const b = segAt.get(`${x},${y + 1}`);
      if (a === undefined || b === undefined) throw new Error(`ladder at ${x},${y} has no terrace above`);
      ladderEdges.push([a, b]);
    }
  }

  // Spots: spouts, drains and named props that are places (goal targets, story places).
  const spotIndex = new Map(); // spot id -> node index
  const addSpot = (id, x, y, kind, extra = {}) => {
    const seg = segAt.get(`${x},${y}`);
    if (seg === undefined) throw new Error(`spot ${id} at ${x},${y} is not on a terrace`);
    const idx = nodes.length;
    nodes.push({ id: `spot:${id}`, kind: 'spot', spot: id, role: kind, x, y, seg, ...extra });
    spotIndex.set(id, idx);
    staticEdges.push([idx, seg]);
    return idx;
  };
  for (const sp of def.spouts || []) addSpot(sp.id || `spout${sp.x}_${sp.y}`, sp.x, sp.y, 'spout');
  for (const dr of def.drains || []) addSpot(dr.id || `drain${dr.x}_${dr.y}`, dr.x, dr.y, 'drain');
  for (const p of def.props || []) if (p.place) addSpot(p.id, p.x, p.y, 'place', { name: p.name });

  // Pans
  const scales = (def.scales || []).map((s, i) => {
    const L = nodes.length;
    nodes.push({ id: `pan:${s.id}:L`, kind: 'pan', scale: i, side: -1, x: s.l });
    const R = nodes.length;
    nodes.push({ id: `pan:${s.id}:R`, kind: 'pan', scale: i, side: 1, x: s.r });
    // dock[pos+1] = { L: [node...], R: [node...] }
    const dock = [-1, 0, 1].map((pos) => {
      const ly = s.y + (pos === -1 ? -1 : pos === 1 ? 1 : 0);
      const ry = s.y + (pos === -1 ? 1 : pos === 1 ? -1 : 0);
      const near = (x, y) => [segAt.get(`${x - 1},${y}`), segAt.get(`${x + 1},${y}`)].filter((v) => v !== undefined);
      return { L: near(s.l, ly), R: near(s.r, ry), ly, ry };
    });
    return { id: s.id, i, l: s.l, r: s.r, y: s.y, L, R, dock, cap: s.cap ?? 4, gentle: s.gentle ?? def.gentle ?? 1, name: s.name || null };
  });

  // Static groups — pans join them dynamically. Two versions: with ladders (small creatures)
  // and without (big creatures and cargo: seals, goats and pigs don't do ladders).
  const makeGroups = (withLadders) => {
    const parent = nodes.map((_, i) => i);
    const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    for (const [a, b] of staticEdges) parent[find(a)] = find(b);
    if (withLadders) for (const [a, b] of ladderEdges) parent[find(a)] = find(b);
    const group = nodes.map((_, i) => (nodes[i].kind === 'pan' ? -1 : find(i)));
    const ids = [...new Set(group.filter((g) => g >= 0))];
    return { groupOf: group.map((g) => (g < 0 ? -1 : ids.indexOf(g))), nGroups: ids.length };
  };
  const big = makeGroups(false);
  const small = makeGroups(true);
  const groupOf = small.groupOf;

  const nodeIndex = new Map(nodes.map((n, i) => [n.id, i]));

  // Resolve a cell (x,y) or a node id to a node index.
  const resolve = (where) => {
    if (typeof where === 'string') {
      if (nodeIndex.has(where)) return nodeIndex.get(where);
      if (spotIndex.has(where)) return spotIndex.get(where);
      throw new Error(`unknown place ${where}`);
    }
    const [x, y] = where;
    const k = segAt.get(`${x},${y}`);
    if (k === undefined) throw new Error(`no terrace at ${x},${y}`);
    return k;
  };

  return { W, H, cell, walkable, nodes, segAt, spotIndex, scales, groupOf, nGroups: small.nGroups, big, small, ladderEdges, nodeIndex, resolve };
}
