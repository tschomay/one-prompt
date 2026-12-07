// Mothproof rules: one pure, deterministic module (no RNG, no DOM). The game, the hint planner,
// the balance lab and the playthrough bot all drive this same code.
import { COLS, ROWS, DEFENDERS, ENEMIES, UPGRADE_MULT, MAX_LVL, upgradeCost, valueOf } from '../content/units.js';

export const DT = 0.1;
export const key = (c, r) => r * COLS + c;
const DIRS = [[0, 1], [-1, 0], [1, 0], [0, -1]];

export function createState(level, opts = {}) {
  const s = {
    levelId: level.id, wave: 0, phase: 'plan', thread: level.thread, holes: level.lives, maxHoles: level.lives,
    defenders: [], nextId: 1, enemies: [], queue: [], t: 0, nextEid: 1, events: [],
    tuckered: false, bossTimer: 0, lostHolesThisNight: 0, kills: 0, finale: false,
  };
  s.blocked = new Set(level.stones.map(([c, r]) => key(c, r)));
  s.path = null;
  refreshPaths(s, level);
  return s;
}

const inb = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS;
export function defenderAt(s, c, r) { return s.defenders.find((d) => d.c === c && d.r === r) || null; }

// Distance field from the heart over free tiles.
function distField(s, level) {
  const dist = new Array(COLS * ROWS).fill(Infinity);
  const occ = new Set(s.defenders.map((d) => key(d.c, d.r)));
  const h = level.heart;
  dist[key(h.c, h.r)] = 0;
  const q = [[h.c, h.r]];
  for (let i = 0; i < q.length; i++) {
    const [c, r] = q[i];
    for (const [dc, dr] of DIRS) {
      const nc = c + dc, nr = r + dr;
      if (!inb(nc, nr)) continue;
      const k = key(nc, nr);
      if (s.blocked.has(k) || occ.has(k) || dist[k] !== Infinity) continue;
      dist[k] = dist[key(c, r)] + 1;
      q.push([nc, nr]);
    }
  }
  return dist;
}

export function refreshPaths(s, level) {
  const dist = distField(s, level);
  s.dist = dist;
  s.paths = level.spawns.map((sp) => {
    let c = sp.c, r = sp.r;
    if (dist[key(c, r)] === Infinity) return null;
    const pts = [{ c, r }];
    let last = null;
    while (dist[key(c, r)] > 0) {
      let best = null;
      const order = last ? [last, ...DIRS.filter((d) => d !== last)] : DIRS;
      for (const d of order) {
        const nc = c + d[0], nr = r + d[1];
        if (inb(nc, nr) && dist[key(nc, nr)] === dist[key(c, r)] - 1) { best = d; break; }
      }
      last = best; c += best[0]; r += best[1];
      pts.push({ c, r });
    }
    return pts;
  });
  return s.paths.every(Boolean);
}

export function isRoad(s, c, r) { return s.paths.some((p) => p && p.some((q) => q.c === c && q.r === r)); }

export function canPlace(s, level, type, c, r) {
  if (s.phase !== 'plan') return 'night';
  if (!inb(c, r)) return 'bounds';
  const k = key(c, r);
  if (s.blocked.has(k)) return 'stone';
  if (level.spawns.some((p) => p.c === c && p.r === r) || (level.heart.c === c && level.heart.r === r)) return 'special';
  if (defenderAt(s, c, r)) return 'occupied';
  if (!level.tools.includes(type)) return 'locked';
  if (s.thread < DEFENDERS[type].cost) return 'poor';
  s.defenders.push({ c, r, type });
  const ok = level.spawns.every((sp) => {
    const d = distField(s, level); return d[key(sp.c, sp.r)] !== Infinity;
  });
  s.defenders.pop();
  return ok ? null : 'blocks';
}

export function place(s, level, type, c, r) {
  const why = canPlace(s, level, type, c, r);
  if (why) return why;
  s.thread -= DEFENDERS[type].cost;
  s.defenders.push({ id: s.nextId++, type, c, r, lvl: 1, cd: 0, off: 0 });
  refreshPaths(s, level);
  s.events.push({ e: 'build', c, r, type });
  return null;
}
export function sell(s, level, c, r) {
  const d = defenderAt(s, c, r);
  if (!d || s.phase !== 'plan') return false;
  s.thread += valueOf(d);
  s.defenders.splice(s.defenders.indexOf(d), 1);
  refreshPaths(s, level);
  s.events.push({ e: 'sell', c, r, type: d.type });
  return true;
}
export function upgrade(s, c, r) {
  const d = defenderAt(s, c, r);
  if (!d || s.phase !== 'plan' || d.type === 'button' || d.lvl >= MAX_LVL) return false;
  const cost = upgradeCost(d.type, d.lvl);
  if (s.thread < cost) return false;
  s.thread -= cost; d.lvl++;
  s.events.push({ e: 'upgrade', c, r, type: d.type, lvl: d.lvl });
  return true;
}

export function neighbours(s, d) {
  let n = 0;
  for (const [dc, dr] of DIRS) if (defenderAt(s, d.c + dc, d.r + dr)) n++;
  return n;
}
export const seamBonus = (n) => 1 + 0.15 * Math.min(3, n);

// ---- night ----
export function waveSpawns(wave) {
  const out = [];
  for (const [type, n, t0, dt, spawn] of wave.groups) for (let i = 0; i < n; i++) out.push({ type, t: t0 + i * dt, spawn: spawn || 0 });
  return out.sort((a, b) => a.t - b.t);
}

export function startNight(s, level) {
  if (s.phase !== 'plan') return false;
  s.phase = 'night'; s.t = 0; s.bossTimer = 0;
  s.queue = waveSpawns(level.waves[s.wave]);
  for (const d of s.defenders) { d.cd = 0.3; d.off = 0; d.pulseT = 0.5; }
  s.holesAtStart = s.holes;
  s.events.push({ e: 'night', wave: s.wave });
  return true;
}

function worldPos(s, level, en) {
  if (en.air) {
    const a = level.spawns[en.spawn], h = level.heart;
    const f = Math.min(1, en.s / en.len);
    return { x: a.c + (h.c - a.c) * f, y: a.r + (h.r - a.r) * f };
  }
  const p = en.path;
  const i = Math.min(p.length - 2, Math.floor(en.s));
  const f = Math.min(1, en.s - i);
  return { x: p[i].c + (p[i + 1].c - p[i].c) * f, y: p[i].r + (p[i + 1].r - p[i].r) * f };
}
export const enemyPos = worldPos;

function mkEnemy(s, level, type, spawn, sOverride) {
  const def = ENEMIES[type];
  const sp = level.spawns[spawn];
  const path = s.paths[spawn];
  const hp = Math.round(def.hp * (level.hpMult || 1) * 10) / 10;
  const en = { id: s.nextEid++, type, spawn, hp, max: hp, air: def.air, s: sOverride || 0, slow: 0 };
  if (def.air) en.len = Math.hypot(level.heart.c - sp.c, level.heart.r - sp.r);
  else { en.path = path; en.len = path.length - 1; }
  const p = worldPos(s, level, en); en.x = p.x; en.y = p.y;
  return en;
}

function remaining(en) { return en.len - en.s; }

function damage(s, en, dmg, pierce) {
  const arm = pierce ? 0 : ENEMIES[en.type].armor;
  const d = Math.max(1, dmg - arm);
  en.hp -= d;
  s.events.push({ e: 'hit', id: en.id, x: en.x, y: en.y, dmg: d });
}

export function tick(s, level) {
  if (s.phase !== 'night') return;
  s.t += DT;
  // spawns
  while (s.queue.length && s.queue[0].t <= s.t + 1e-9) {
    const q = s.queue.shift();
    const en = mkEnemy(s, level, q.type, q.spawn);
    s.enemies.push(en);
    s.events.push({ e: 'spawn', id: en.id, type: q.type, x: en.x, y: en.y });
  }
  // boss summons
  const boss = s.enemies.find((e) => e.type === 'duchess');
  if (boss) {
    s.bossTimer += DT;
    if (s.bossTimer >= 5) { s.bossTimer = 0; const en = mkEnemy(s, level, 'moth', boss.spawn, 0); en.x = boss.x; en.y = boss.y; en.s = boss.s; s.enemies.push(en); s.events.push({ e: 'spawn', id: en.id, type: 'moth', x: en.x, y: en.y, from: 'boss' }); }
  }
  // defenders act
  for (const d of s.defenders) {
    const def = DEFENDERS[d.type];
    if (d.off > 0) { d.off -= DT; continue; }
    const mult = UPGRADE_MULT[d.lvl - 1] * seamBonus(neighbours(s, d));
    if (def.rate) {
      d.cd -= DT;
      if (d.cd > 0) continue;
      const range = def.range + 0.15 * (d.lvl - 1);
      let best = null, br = Infinity;
      for (const e of s.enemies) {
        if (e.hp <= 0) continue;
        if (e.air && !def.air) continue;
        if (Math.hypot(e.x - d.c, e.y - d.r) <= range && remaining(e) < br) { best = e; br = remaining(e); }
      }
      if (best) {
        d.cd = 1 / (def.rate * (1 + 0.1 * (d.lvl - 1)));
        s.events.push({ e: 'shoot', id: d.id, type: d.type, c: d.c, r: d.r, tx: best.x, ty: best.y, target: best.id });
        damage(s, best, def.dmg * mult, def.pierce);
      }
    } else if (def.pulse) {
      d.pulseT -= DT;
      if (d.pulseT > 0) continue;
      const range = def.range + 0.15 * (d.lvl - 1);
      const hit = s.enemies.filter((e) => e.hp > 0 && Math.hypot(e.x - d.c, e.y - d.r) <= range);
      if (hit.length) {
        d.pulseT = def.pulse;
        s.events.push({ e: 'pulse', id: d.id, type: d.type, c: d.c, r: d.r, range });
        for (const e of hit) {
          if (d.type === 'sachet') damage(s, e, def.dmg * mult * (e.air ? def.airMult : 1), false);
          else { e.slow = def.slowT; }
        }
      } else d.pulseT = 0.2;
    }
  }
  // deaths
  for (const e of s.enemies) {
    if (e.hp > 0) continue;
    const def = ENEMIES[e.type];
    s.kills++;
    if (def.boss) {
      s.tuckered = true;
      s.events.push({ e: 'tuckered', x: e.x, y: e.y });
      continue;
    }
    s.events.push({ e: 'die', id: e.id, type: e.type, x: e.x, y: e.y });
    if (def.dust) {
      for (const d of s.defenders) if (Math.hypot(d.c - e.x, d.r - e.y) <= 1.7) d.off = 4;
      s.events.push({ e: 'dust', x: e.x, y: e.y });
    }
    if (def.split) for (let i = 0; i < def.split; i++) {
      const g = mkEnemy(s, level, 'grub', e.spawn, Math.max(0, e.s - 0.35 * (i + 1)));
      g.s = Math.max(0, e.s - 0.3 * i); const p = worldPos(s, level, g); g.x = p.x; g.y = p.y;
      s.enemies.push(g); s.events.push({ e: 'spawn', id: g.id, type: 'grub', x: g.x, y: g.y, from: 'cocoon' });
    }
  }
  s.enemies = s.enemies.filter((e) => e.hp > 0);
  // movement
  for (const e of s.enemies) {
    const def = ENEMIES[e.type];
    if (e.slow > 0) e.slow -= DT;
    const sp = def.speed * (e.slow > 0 ? 0.5 : 1);
    e.s += sp * DT;
    if (e.s >= e.len) {
      s.holes = Math.max(0, s.holes - def.bite);
      s.events.push({ e: 'bite', id: e.id, type: e.type, n: def.bite, x: e.x, y: e.y });
      e.hp = -999; e.gone = true;
      continue;
    }
    const p = worldPos(s, level, e); e.x = p.x; e.y = p.y;
  }
  s.enemies = s.enemies.filter((e) => e.hp > -999);
  // end of wave
  if (s.holes <= 0) { s.phase = 'lost'; s.events.push({ e: 'lost' }); return; }
  if (!s.queue.length && !s.enemies.length) {
    const w = level.waves[s.wave];
    let income = w.reward;
    for (const d of s.defenders) if (d.type === 'spool') income += DEFENDERS.spool.income * d.lvl;
    s.thread += income;
    s.events.push({ e: 'dawn', wave: s.wave, income });
    s.wave++;
    s.phase = s.wave >= level.waves.length ? 'won' : 'plan';
    if (s.phase === 'won') s.events.push({ e: 'won' });
  }
}

export function runWave(s, level, maxTicks = 6000) {
  const w = s.wave;
  startNight(s, level);
  let n = 0;
  while (s.phase === 'night' && n++ < maxTicks) tick(s, level);
  s.events.length = 0;
  return s.phase !== 'lost';
}

export function stars(s) {
  const lost = s.maxHoles - s.holes;
  return lost <= Math.max(1, Math.floor(s.maxHoles * 0.1)) ? 3 : lost <= Math.floor(s.maxHoles * 0.5) ? 2 : 1;
}

export function snapshot(s) { return structuredClone({ ...s, events: [] }); }
export { COLS, ROWS };
