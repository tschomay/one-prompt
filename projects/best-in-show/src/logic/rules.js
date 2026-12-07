// Best in Show — pure rules. No DOM, no Three.js. Shared by the game, the hint solver,
// the chapter verifier (scripts/verify-chapters.mjs) and the unit tests.
//
// A chapter is a W x H quilt of plots. Each plot is 'blocked' (a stone, a pond), empty, or holds
// one plant {kind, stage}. Days advance only when the player ends the day. Each day allows
// ACTIONS_PER_DAY plantings. At the end of a day, plants grow by the companion rules, clover
// pays spare packets, and any exhibit whose condition now holds is shown (and stays shown).

export const ACTIONS_PER_DAY = 2;

export const PLANTS = {
  bean: {
    name: 'Runner Bean',
    ripe: 3,
    rule: 'Runner beans climb, and shade every plant beside them. Shaded plants do not grow that day.',
  },
  marigold: {
    name: 'Marigold',
    ripe: 2,
    rule: 'Marigolds are good neighbours. Once a marigold is in bloom, any plant beside it grows twice as fast.',
  },
  marrow: {
    name: 'Marrow',
    ripe: 4,
    rule: 'Marrows take their time: four days of growing, and nothing hurries them.',
  },
  clover: {
    name: 'White Clover',
    ripe: 2,
    rule: 'Once clover is ripe it pays one spare packet every day. A spare packet plants any seed.',
  },
};

export const KINDS = Object.keys(PLANTS);

// Four-way neighbours of plot index i on a W x H grid.
export function neighbours(W, H, i) {
  const x = i % W;
  const y = (i - x) / W;
  const out = [];
  if (x > 0) out.push(i - 1);
  if (x < W - 1) out.push(i + 1);
  if (y > 0) out.push(i - W);
  if (y < H - 1) out.push(i + W);
  return out;
}

// Builds the starting state of a chapter definition (see src/content/chapters.js).
export function startState(chapter) {
  const cells = new Array(chapter.W * chapter.H).fill(null);
  for (const i of chapter.blocked) cells[i] = 'blocked';
  for (const p of chapter.plants || []) cells[p.cell] = { kind: p.kind, stage: p.stage };
  const packets = { bean: 0, marigold: 0, marrow: 0, clover: 0, spare: 0, ...(chapter.packets || {}) };
  return {
    cells,
    packets,
    actions: ACTIONS_PER_DAY,
    day: 1,
    shown: chapter.exhibits.map(() => false),
    lost: false,
  };
}

export function cloneState(s) {
  return {
    cells: s.cells.map((c) => (c && c !== 'blocked' ? { kind: c.kind, stage: c.stage } : c)),
    packets: { ...s.packets },
    actions: s.actions,
    day: s.day,
    shown: s.shown.slice(),
    lost: !!s.lost,
  };
}

// Canonical key for search (day number is excluded: only the board, packets and actions matter).
export function stateKey(s) {
  let k = '';
  for (const c of s.cells) {
    k += c === null ? '.' : c === 'blocked' ? '#' : `${c.kind[0]}${c.stage}`;
  }
  k += `|${s.packets.bean},${s.packets.marigold},${s.packets.marrow},${s.packets.clover},${s.packets.spare}`;
  k += `|${s.actions}|${s.shown.map((b) => (b ? 1 : 0)).join('')}|d${s.day}${s.lost ? 'X' : ''}`;
  return k;
}

export function canPlant(chapter, s, cell, kind) {
  if (s.actions <= 0) return { ok: false, why: 'no-actions' };
  if (s.cells[cell] === 'blocked') return { ok: false, why: 'blocked' };
  if (s.cells[cell] !== null) return { ok: false, why: 'occupied' };
  if (!PLANTS[kind]) return { ok: false, why: 'unknown-kind' };
  if (s.packets[kind] <= 0 && s.packets.spare <= 0) return { ok: false, why: 'no-packets' };
  return { ok: true };
}

// Returns a NEW state after planting. Caller must check canPlant first.
export function plant(chapter, s, cell, kind) {
  const next = cloneState(s);
  next.cells[cell] = { kind, stage: 0 };
  if (next.packets[kind] > 0) next.packets[kind] -= 1;
  else next.packets.spare -= 1;
  next.actions -= 1;
  return next;
}

// Growth for one plant on the current board.
function growthFor(chapter, s, i) {
  const c = s.cells[i];
  const ns = neighbours(chapter.W, chapter.H, i).map((j) => s.cells[j]);
  const shaded = c.kind !== 'bean' && ns.some((n) => n && n !== 'blocked' && n.kind === 'bean');
  if (shaded) return 0;
  // A marigold only helps once it is in bloom (ripe). Growth reads the board before the day's update.
  const companion = c.kind !== 'marigold' && ns.some((n) => n && n !== 'blocked' && n.kind === 'marigold' && n.stage >= PLANTS.marigold.ripe);
  return companion ? 2 : 1;
}

// Returns a NEW state after the player ends the day: grow, pay clover, advance, check the show.
export function endDay(chapter, s) {
  const next = cloneState(s);
  for (let i = 0; i < next.cells.length; i++) {
    const c = s.cells[i];
    if (!c || c === 'blocked') continue;
    const ripe = PLANTS[c.kind].ripe;
    if (c.stage >= ripe) continue;
    const gain = growthFor(chapter, s, i);
    next.cells[i] = { kind: c.kind, stage: Math.min(ripe, c.stage + gain) };
  }
  for (let i = 0; i < next.cells.length; i++) {
    const c = next.cells[i];
    if (c && c !== 'blocked' && c.kind === 'clover' && c.stage >= PLANTS.clover.ripe) next.packets.spare += 1;
  }
  const endingDay = next.day;
  next.day += 1;
  next.actions = ACTIONS_PER_DAY;
  const checked = checkShow(chapter, next);
  // The show happens on the last day of the chapter. Miss it and the chapter is lost (undo or retry).
  if (!isWon(checked) && endingDay >= chapter.deadline) checked.lost = true;
  return checked;
}

function isRipe(c) {
  return !!c && c !== 'blocked' && c.stage >= PLANTS[c.kind].ripe;
}

// Exhibit conditions are evaluated on the board. Shown exhibits stay shown.
export function checkShow(chapter, s) {
  const shown = s.shown.slice();
  chapter.exhibits.forEach((ex, n) => {
    if (shown[n]) return;
    shown[n] = exhibitMet(chapter, s, ex);
  });
  return { ...s, shown };
}

export function exhibitMet(chapter, s, ex) {
  if (ex.need === 'ripe') {
    let count = 0;
    for (const c of s.cells) if (isRipe(c) && c.kind === ex.kind) count++;
    return count >= (ex.count || 1);
  }
  if (ex.need === 'ripeNear') {
    // A ripe `kind` plant with a `near` plant beside it (any stage; ripe too if nearRipe).
    for (let i = 0; i < s.cells.length; i++) {
      const c = s.cells[i];
      if (!isRipe(c) || c.kind !== ex.kind) continue;
      const hit = neighbours(chapter.W, chapter.H, i).some((j) => {
        const n = s.cells[j];
        return n && n !== 'blocked' && n.kind === ex.near && (!ex.nearRipe || isRipe(n));
      });
      if (hit) return true;
    }
    return false;
  }
  throw new Error(`unknown exhibit need: ${ex.need}`);
}

export function isWon(s) {
  return s.shown.every(Boolean);
}

export function isLost(s) {
  return !!s.lost && !isWon(s);
}

// All legal moves: plant (cell, kind) for every legal combination, then endDay.
export function legalMoves(chapter, s) {
  const moves = [];
  if (isWon(s) || s.lost) return moves;
  if (s.actions > 0) {
    for (let i = 0; i < s.cells.length; i++) {
      if (s.cells[i] !== null) continue;
      for (const kind of KINDS) {
        if (canPlant(chapter, s, i, kind).ok) moves.push({ type: 'plant', cell: i, kind });
      }
    }
  }
  moves.push({ type: 'end' });
  return moves;
}

export function applyMove(chapter, s, m) {
  if (m.type === 'end') return endDay(chapter, s);
  return plant(chapter, s, m.cell, m.kind);
}
