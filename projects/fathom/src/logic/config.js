// All tunable numbers for the Fathom sim. Units: world units (u), seconds (s).
// The sim steps at a fixed DT; nothing here knows about the DOM or Three.js.

export const DT = 1 / 30;
export const ARENA_R = 14;          // swimmable radius
export const SPAWN_R = 11.5;        // enemies appear on a ring this far from Plink (just off-screen)
export const PULSE_UNLOCK_DEPTH = 3;

export const PLAYER = {
  radius: 0.36,
  speed: 6.2,
  accel: 11,
  pips: 5,              // Glow: how many hits Plink can take
  iframes: 1.1,
  fireInterval: 0.4,
  range: 8.5,
  boltSpeed: 12,
  boltR: 0.2,
  boltLife: 0.85,
  boltSpread: 0.24,     // radians between fanned bolts
  magnet: 1.2,          // mote attraction radius
  pickupR: 0.55,
  stillDelay: 0.22,     // s without steering before Plink counts as "still"
  deadzone: 0.12,
  chargeTime: 2.0,      // s of stillness for a Soothe pulse
  pulseRadius: 3.3,
  pulseKnock: 3.4,
  pulseCalm: 1.7,
  orbitR: 1.55,
  orbitSpeed: 2.6,
  orbitCd: 0.45,
};

// Enemy catalogue. hp is multiplied by the depth's hpMult. `shape` is a render hint.
export const ENEMY = {
  drifter:  { hp: 1,  speed: 1.8, r: 0.48, xp: 1,   cost: 1,    dmg: 1, shape: 'bell' },
  darter:   { hp: 1.4, speed: 2.0, r: 0.42, xp: 2,   cost: 2,    dmg: 1, shape: 'squid', dash: 10.5, aim: 0.95, dashT: 0.55, rest: 1.1 },
  spitter:  { hp: 2,  speed: 1.5, r: 0.5,  xp: 2,   cost: 2.5,  dmg: 1, shape: 'lantern', fire: 2.7, orbSpeed: 3.4 },
  glasshell:{ hp: 2,  speed: 1.25, r: 0.56, xp: 2,   cost: 2.6,  dmg: 1, shape: 'cage', shield: true },
  swarmlet: { hp: 1,  speed: 3.2, r: 0.24, xp: 0.5, cost: 0.32, dmg: 1, shape: 'fry' },
  bloomer:  { hp: 10, speed: 1.0, r: 0.95, xp: 5,   cost: 5,    dmg: 1, shape: 'big', splits: 3 },
  urchin:   { hp: 4,  speed: 0,   r: 0.55, xp: 2,   cost: 3,    dmg: 1, shape: 'spike' },
  singer:   { hp: 260, speed: 0,   r: 0.85, xp: 12,  cost: 0,    dmg: 1, shape: 'lantern', boss: true, fire: 3.4, orbSpeed: 3.2 },
  mama:     { hp: 700, speed: 0.85,r: 1.5,  xp: 30,  cost: 0,    dmg: 1, shape: 'big', boss: true },
};

// Upgrades. `max` is the number of levels. Icons are keys the UI draws as inline SVG.
export const UPGRADES = [
  { id: 'spread', name: 'Fan',        icon: 'fan',     max: 4, blurb: '+1 bolt in a fan', offense: true },
  { id: 'rate',   name: 'Quickfire',  icon: 'rate',    max: 5, blurb: 'Fire faster', offense: true },
  { id: 'power',  name: 'Bright Bolt',icon: 'power',   max: 3, blurb: 'Bolts hit harder', offense: true },
  { id: 'pierce', name: 'Pierce',     icon: 'pierce',  max: 3, blurb: 'Bolts go through', offense: true },
  { id: 'orbit',  name: 'Sparks',     icon: 'orbit',   max: 4, blurb: 'Sparks circle you', offense: true },
  { id: 'swim',   name: 'Swift Fins', icon: 'swim',    max: 4, blurb: 'Swim faster' },
  { id: 'magnet', name: 'Magnet',     icon: 'magnet',  max: 3, blurb: 'Pull motes from afar' },
  { id: 'glow',   name: 'Glow',       icon: 'glow',    max: 3, blurb: '+1 Glow and heal' },
  { id: 'pulse',  name: 'Soothe',     icon: 'pulse',   max: 4, blurb: 'Faster, wider soothe', needsPulse: true },
];
export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

// Assist: enemy-world time (so you get more time to react) plus softer numbers. Plink always keeps full speed.
export const ASSIST = {
  off:     { id: 'off',     label: 'Off',     enemyTime: 1.0,  pips: 0, charge: 1.0,  magnet: 0,   telegraph: 1.0, iframes: 0 },
  relaxed: { id: 'relaxed', label: 'Relaxed', enemyTime: 0.78, pips: 2, charge: 0.8,  magnet: 0.6, telegraph: 1.25, iframes: 0.3 },
  chill:   { id: 'chill',   label: 'Chill',   enemyTime: 0.58, pips: 4, charge: 0.65, magnet: 1.2, telegraph: 1.5, iframes: 0.6 },
};

// XP needed to go from level l to l+1.
export const xpNeed = (l) => 8 + 4 * l;

// Turn a build ({id: level}) + assist + depth into the numbers the sim uses.
export function derive(build, assistId = 'off', depth = 1) {
  const a = ASSIST[assistId] || ASSIST.off;
  const L = (id) => build[id] || 0;
  const pulseOn = depth >= PULSE_UNLOCK_DEPTH;
  return {
    assist: a,
    bolts: 1 + L('spread'),
    fireInterval: PLAYER.fireInterval * Math.pow(0.86, L('rate')),
    dmg: 1 + L('power'),
    pierce: L('pierce'),
    orbs: L('orbit'),
    speed: PLAYER.speed * (1 + 0.1 * L('swim')),
    magnet: PLAYER.magnet + 0.9 * L('magnet') + a.magnet,
    maxPips: PLAYER.pips + L('glow') + a.pips,
    chargeTime: Math.max(0.9, PLAYER.chargeTime - 0.28 * L('pulse')) * a.charge,
    pulseRadius: PLAYER.pulseRadius + 0.55 * L('pulse'),
    pulseKnock: PLAYER.pulseKnock + 0.4 * L('pulse'),
    pulseCalm: PLAYER.pulseCalm + 0.3 * L('pulse'),
    pulseOn,
    iframes: PLAYER.iframes + a.iframes,
  };
}
