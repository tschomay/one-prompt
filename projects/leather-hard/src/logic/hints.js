// Hints (docs/design.md § Hints): three tiers, computed live from the state. A hint reads the room and never
// changes it. Tier 1 names the threat in plain words. Tier 2 draws the route and the throw line. Tier 3 names
// the next move the good bot would make. No hint is needed to win: Restart room is always there.

import { snapshot } from './sim.js';
import { goodPolicy } from './bots.js';
import { findPath } from './grid.js';

export const HINT_TIERS = 3;

const NAME = Object.freeze({
  slump: 'slump', bisque: 'bisque', rib: 'rib', dish: 'Dame Dish', vase: 'Vera Vase', ash: 'Inspector Ash', warden: 'Kiln Warden',
});

// The telegraphs, by kind and state: the words for what a player sees before the move lands.
const THREAT = Object.freeze({
  slump: {
    windup: 'The slump squats before it lunges. Step out of its line.',
    lunge: 'The slump is lunging. Sidestep it, or roll out of the way.',
  },
  bisque: {
    windup: 'The bisque rattles before it charges. Keep off its line.',
    charge: 'The bisque is charging. Roll out of its path.',
  },
  rib: {
    windup: 'The rib bends back before it sweeps. Stand outside its arc.',
    sweep: 'The rib is sweeping. Stay clear of the bar.',
  },
  dish: {
    windup: 'Dame Dish is aiming. Get off the line she points at.',
    charge: 'Dame Dish is charging. Get out of her way.',
  },
  vase: {
    lean: 'Vera Vase leans before she volleys. The shards fly in a fan.',
  },
  ash: {
    windup: 'Ash winds up a glaze line. It sweeps one whole row or column.',
    inspect: 'Ash stops to inspect. She can be squished while she looks.',
  },
});

// Kinds that are squishable only while wet.
const DRY = new Set(['bisque', 'dish', 'vase', 'ash']);

// The view the good bot reads: the same snapshot runRoom builds in bots.js.
function viewOf(state) {
  const snap = snapshot(state);
  snap.cfg = state.C;
  snap.grid = state.grid;
  snap.def = state.def;
  snap.buckets = state.grid.buckets.map((b) => ({ x: b.x + 0.5, z: b.z + 0.5 }));
  return snap;
}

// Tier 1: the first telegraph on the floor, else the hazard in the room, else a plain nudge.
export function threatText(state) {
  for (const e of state.enemies) {
    if (!e.alive) continue;
    const line = THREAT[e.kind]?.[e.state];
    if (line) return line;
  }
  if (state.marks.some((m) => m.kind === 'lash' && m.warn)) return 'A glaze line is coming. Get off its row or column before it sweeps.';
  if (state.marks.some((m) => m.kind === 'jet' && m.warn)) return 'A kiln tile is glowing red. Step off the marked tiles before the jet fires.';
  if (state.projectiles.some((pr) => pr.kind === 'shard')) return 'Shards are in the air. Keep moving, and do not stand in the fan.';
  if (state.player.onWheel) return 'The wheel is turning you. Walk against it, or let it carry you to the next tile.';
  if (state.player.onGlaze) return 'Glaze is slippery. Start your stops early.';
  if (state.enemies.some((e) => e.alive && DRY.has(e.kind) && !(e.wetT > 0))) {
    return 'Bisque and the bosses are dry. Sling slip at them to wet them, then squish.';
  }
  if (state.exitOpen) return 'Nothing is winding up. The exit is open: walk to it.';
  return 'Nothing is winding up. Squish the soft things while they are soft.';
}

// Screen words for a swipe: a world direction (+x is right, +z is down the screen, see room-view.js).
function swipeWord(dx, dz) {
  const h = dx > 0.38 ? 'right' : dx < -0.38 ? 'left' : '';
  const v = dz > 0.38 ? 'down' : dz < -0.38 ? 'up' : '';
  return [v, h].filter(Boolean).join('-') || 'any way';
}

// The dry target a sling command points at: the one closest in angle to its direction.
function aimTarget(state, cmd) {
  const p = state.player;
  const cl = Math.hypot(cmd.dx, cmd.dz) || 1;
  let best = null;
  let bestDot = 0.8;
  for (const e of state.enemies) {
    if (!e.alive || !DRY.has(e.kind) || e.wetT > 0) continue;
    const vx = e.x - p.x;
    const vz = e.z - p.z;
    const L = Math.hypot(vx, vz) || 1;
    const dot = (vx * cmd.dx + vz * cmd.dz) / (L * cl);
    if (dot > bestDot) {
      best = e;
      bestDot = dot;
    }
  }
  return best;
}

function walkWord(state, memo) {
  const goal = memo.goal;
  if (state.def.clear === 'kiln') return 'Next: walk to the kiln mouth.';
  if (memo.spot) return 'Next: walk to the marked spot, and throw from there.';
  if (!goal) return 'Next: walk along the route.';
  const gx = Math.floor(goal.x);
  const gz = Math.floor(goal.z);
  if (state.grid.exit && state.exitOpen && gx === state.grid.exit.x && gz === state.grid.exit.z) {
    return 'Next: walk to the open exit.';
  }
  if (state.grid.buckets.some((b) => b.x === gx && b.z === gz)) return 'Next: walk to the slip bucket to refill.';
  return 'Next: walk to the highlighted target.';
}

// Tier 3's line: the next move, in the words a player would use.
function moveText(state, cmd, memo) {
  if (!cmd) return 'Next: hold still and watch the telegraphs. Nothing needs you this step.';
  if (cmd.type === 'dodge') return `Next: swipe ${swipeWord(cmd.dx, cmd.dz)} to dodge.`;
  if (cmd.type === 'attack') {
    const e = state.enemies.find((en) => en.id === cmd.id);
    return `Next: tap the ${NAME[e?.kind] ?? 'enemy'} to squish it.`;
  }
  if (cmd.type === 'sling') {
    const t = aimTarget(state, cmd);
    return t ? `Next: pull back and let go to sling slip at the ${NAME[t.kind]}.` : 'Next: pull back and let go to sling slip.';
  }
  if (cmd.type === 'walk') return walkWord(state, memo);
  return 'Next: move on.';
}

function routeFor(state, memo) {
  if (!memo.goal) return null;
  const p = state.player;
  const path = findPath(state.grid, Math.floor(p.x), Math.floor(p.z), Math.floor(memo.goal.x), Math.floor(memo.goal.z));
  return path && path.length > 1 ? path.map((c) => ({ x: c.x + 0.5, z: c.z + 0.5 })) : null;
}

// Where a slip would land: from the throwing spot to its target, or from the player to a sling's target.
function throwLineFor(state, memo, cmd) {
  if (memo.spot) return [{ x: memo.spot.x, z: memo.spot.z }, { x: memo.spot.tx, z: memo.spot.tz }];
  if (cmd && cmd.type === 'sling') {
    const t = aimTarget(state, cmd);
    if (t) return [{ x: state.player.x, z: state.player.z }, { x: t.x, z: t.z }];
  }
  return null;
}

// The hint for a tier (1 to 3) in this state. Tiers 2 and 3 run the good bot's policy once, on a fresh memo,
// so the route and the next move are the ones the reference solutions make.
export function hintFor(state, tier = 1) {
  const t = Math.min(HINT_TIERS, Math.max(1, Math.round(tier)));
  if (t === 1) return { tier: 1, text: threatText(state), route: null, throwLine: null, move: null };
  const memo = {};
  const cmds = goodPolicy(state, viewOf(state), memo);
  const move = cmds[0] ?? null;
  const route = routeFor(state, memo);
  const throwLine = throwLineFor(state, memo, move);
  if (t === 2) {
    const text = route
      ? 'Follow the drawn route. The line shows where a slip lands from a spot.'
      : 'Nothing to route to yet. Watch the telegraphs.';
    return { tier: 2, text, route, throwLine, move: null };
  }
  return { tier: 3, text: moveText(state, move, memo), route, throwLine, move };
}
