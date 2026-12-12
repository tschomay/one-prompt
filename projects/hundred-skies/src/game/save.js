// Progress and settings in localStorage. Nothing leaves the device.
import { emptyKit, cloneKit } from '../logic/sim.js';

const KEY = 'hundred-skies-v2';   // v1 was the paper-kite game: its progress does not carry over
export const DEFAULT_SETTINGS = {
  sound: true, music: true, sfx: true, captions: 'm', reducedMotion: false, hand: 'right',
  graphics: 'auto', assist: 'off', dragSpeed: 1.25,
};
export function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    // a fresh profile takes reduced motion from the OS
    const os = { reducedMotion: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches };
    return { stars: raw.stars || {}, best: raw.best || {}, fails: raw.fails || {}, seenNotes: raw.seenNotes || {}, kits: raw.kits || {}, ended: !!raw.ended, settings: { ...DEFAULT_SETTINGS, ...os, ...(raw.settings || {}) } };
  } catch { return { stars: {}, best: {}, fails: {}, seenNotes: {}, kits: {}, ended: false, settings: { ...DEFAULT_SETTINGS } }; }
}
export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: play on without saving */ }
}
// The next sky to play: the first not yet cleared.
export function frontier(state) {
  for (let i = 1; i <= 100; i++) if (!state.stars[i]) return i;
  return 100;
}
export function unlocked(state, id) { return id <= frontier(state); }
// The Kettle's fittings carry from sky to sky within an act, and start fresh at each act's first sky (with a
// free fitting per act already flown). kits[id] is the kit the player last brought into sky id; a retry uses it again.
export function kitFor(state, id) {
  const act = Math.floor((id - 1) / 10), slot = ((id - 1) % 10) + 1;
  if (slot === 1) return emptyKit(act);
  if (state.kits[id]) return cloneKit(state.kits[id]);
  return emptyKit(act + Math.round((slot - 1) * 1.1));   // a sky opened some other way: about what a player would have by now
}
export function storeKit(state, id, kit) {
  if (id % 10 !== 0 && id < 100) state.kits[id + 1] = cloneKit(kit);
}
export function totalStars(state) { return Object.values(state.stars).reduce((a, b) => a + b, 0); }
