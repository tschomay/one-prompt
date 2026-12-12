// Every tunable number of the simulation lives here. Units: playfield units (360 × 640, y up), seconds.
export const W = 360;
export const H = 640;
export const DT = 1 / 60;

// The Kettle: Wren's one-seat brass airship. Only the boiler-light at its centre can be hit.
export const SHIP = {
  hitR: 3.6,        // the boiler-light: the only part that can be hit
  speed: 640,       // max speed toward the thumb's target, units/s
  startX: W / 2,
  startY: 120,
  margin: 10,       // how close to the field edge the ship may go
};

// The guns fire on their own at the nearest thing in the sky.
export const GUN = {
  interval: 0.15,   // s between volleys
  speed: 720,       // bolt speed
  spread: 0.13,     // radians between barrels
  r: 3,             // bolt radius (for hitting things)
  life: 1.1,
  ptR: 16,          // a boss's weak point is this big
};

// Hold still to build steam; a full boiler vents in a burst that clears bullets and scalds what's near.
export const STEAM = {
  stillDelay: 0.22, // s without steering before the ship counts as still
  still2: 9,        // moving slower than this (units/frame²) still counts as holding still
  charge: 1.8,      // s of stillness for a burst
  drain: 1.6,       // how fast the gauge falls while flying (× charge rate)
  radius: 84,
  restoke: 60,
  parked: 4,        // s of total stillness before the fleet has the Kettle's range (aimed shots; see sim.updateParked)
  parkedEvery: 0.9, // s between those aimed volleys
      // after a burst the boiler is cold: fly this far to stoke it again (a parked ship gets one burst)
  dmg: 8,
};

// Orbiting cogs (an upgrade): they circle the ship, bite enemies and pop bullets.
export const COGS = { r: 28, speed: 3.4, cd: 0.4, popR: 7 };

// Cogs dropped by wrecks (XP). They sink slowly; fly near and they come to you.
export const LOOT = { magnet: 58, pickup: 14, sink: 26, life: 14 };

export const LIFE = {
  hearts: 4,        // hull plates: hits the Kettle can take before the sky is lost
  invuln: 2.0,      // seconds of grace after a hit
  mercyR: 95,       // bullets this close are blown away when the ship is hit
  breath: 1.2,      // grace after a resume, a card pick or the start of a sky
};

// Enemy HP is authored in "knots" (the old unit); one knot is this many bolt hits before the sky's own multiplier.
export const HP_PER_KNOT = 6;

// Upgrades ("fittings"). `max` is the number of levels. Icons are keys the UI draws as inline SVG.
export const UPGRADES = [
  { id: 'barrels', name: 'Twin Barrels', icon: 'barrels', max: 4, blurb: '+1 barrel in the volley', offense: true },
  { id: 'gears',   name: 'Gear Train',   icon: 'gears',   max: 5, blurb: 'Fire faster', offense: true },
  { id: 'shot',    name: 'Heavy Shot',   icon: 'shot',    max: 3, blurb: 'Bolts hit harder', offense: true },
  { id: 'drill',   name: 'Drill Bolts',  icon: 'drill',   max: 3, blurb: 'Bolts punch through', offense: true },
  { id: 'cogs',    name: 'Orbiting Cogs',icon: 'cogs',    max: 4, blurb: 'Cogs circle you, bite and block', offense: true },
  { id: 'boiler',  name: 'Big Boiler',   icon: 'boiler',  max: 4, blurb: 'Faster, wider steam burst' },
  { id: 'lode',    name: 'Lodestone',    icon: 'lode',    max: 3, blurb: 'Pull cogs from further' },
  { id: 'plate',   name: 'Hull Plate',   icon: 'plate',   max: 3, blurb: '+1 plate, and a repair' },
];
export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

// Cogs needed to go from level l to l + 1.
export const xpNeed = (l) => 10 + 5 * l;

// Assist ("Kind Wind"). It changes the player's side and the pattern density; it never slows the enemy world.
export const ASSIST = {
  off:  { id: 'off',  density: 1.0,  hearts: 0, nudge: 0,   hitR: 1.0, magnet: 0 },
  kind: { id: 'kind', density: 0.62, hearts: 2, nudge: 1.0, hitR: 0.8, magnet: 30 },
};

export const MAX_BULLETS = 2400;
export const BULLET_ARM = 0.2;   // a freshly thrown bullet is harmless (and drawn faint) for this long
export const BOOST = { hearts: 2, barrels: 1 };   // help tier 3: "Pim's spare parts" for one sky

// A build ({id: level}) + assist + boost → the numbers the sim uses.
export function derive(build = {}, assist = ASSIST.off, boost = false) {
  const L = (id) => build[id] || 0;
  return {
    barrels: 1 + L('barrels') + (boost ? BOOST.barrels : 0),
    interval: GUN.interval * Math.pow(0.87, L('gears')),
    dmg: 1 + 0.5 * L('shot'),
    pierce: L('drill'),
    cogs: L('cogs'),
    charge: Math.max(0.8, STEAM.charge - 0.22 * L('boiler')),
    radius: STEAM.radius + 14 * L('boiler'),
    burstDmg: STEAM.dmg * (1 + 0.35 * L('boiler')),
    magnet: LOOT.magnet + 34 * L('lode') + assist.magnet,
    hearts: LIFE.hearts + L('plate') + assist.hearts + (boost ? BOOST.hearts : 0),
  };
}
