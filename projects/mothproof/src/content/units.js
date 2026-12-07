// Defender and enemy stat tables. Pure data; shared by the sim, the UI and the balance lab.
export const COLS = 6;
export const ROWS = 8;

export const DEFENDERS = {
  button: { name: 'Button', cost: 1, blurb: 'Blocks the road. Cheap, stubborn, and a great seam partner.' },
  pin: { name: 'Pincushion', cost: 3, range: 1.75, dmg: 4, rate: 1.4, air: true, blurb: 'Pokes anything in reach. Reliable.' },
  spool: { name: 'Spool', cost: 4, income: 2, blurb: 'Pays +2 thread after every night wave.' },
  sachet: { name: 'Lavender', cost: 5, range: 2.15, dmg: 2, pulse: 1.6, airMult: 2.5, blurb: 'Whole-neighbourhood pulses. Moths hate it.' },
  shears: { name: 'Shears', cost: 7, range: 3.4, dmg: 15, rate: 0.55, pierce: true, air: true, blurb: 'Slow, long, cuts through armour.' },
  thimble: { name: 'Thimble', cost: 5, range: 2.05, pulse: 1.5, slow: 0.5, slowT: 1.7, blurb: 'Rings a bell: slows everything nearby.' },
};
export const TOOL_ORDER = ['pin', 'button', 'spool', 'sachet', 'shears', 'thimble'];

export const ENEMIES = {
  grub: { name: 'Grub', hp: 27, speed: 0.75, bite: 1, armor: 0, air: false },
  moth: { name: 'Moth', hp: 15, speed: 1.25, bite: 1, armor: 0, air: true },
  beetle: { name: 'Carpet beetle', hp: 84, speed: 0.5, bite: 2, armor: 2, air: false },
  dusty: { name: 'Dusty moth', hp: 21, speed: 1.0, bite: 1, armor: 0, air: true, dust: true },
  cocoon: { name: 'Cocoon', hp: 66, speed: 0.55, bite: 2, armor: 0, air: false, split: 2 },
  duchess: { name: 'Duchess Cinereal', hp: 570, speed: 0.34, bite: 6, armor: 1, air: true, boss: true },
};

export const UPGRADE_MULT = [1, 1.5, 2.1];
export const MAX_LVL = 3;
export function upgradeCost(type, lvl) {
  const c = DEFENDERS[type].cost;
  return lvl === 1 ? Math.max(2, Math.round(c * 0.9)) : Math.round(c * 1.4);
}
export function valueOf(d) {
  let v = DEFENDERS[d.type].cost;
  for (let l = 1; l < d.lvl; l++) v += upgradeCost(d.type, l);
  return v;
}
