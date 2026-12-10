// Progress and settings in localStorage. Nothing leaves the device.
const KEY = 'hundred-skies-v1';
export const DEFAULT_SETTINGS = {
  sound: true, music: true, sfx: true, captions: 'm', reducedMotion: false, hand: 'right',
  graphics: 'auto', assist: 'off', dragSpeed: 1.25,
};
export function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    // a fresh profile takes reduced motion from the OS
    const os = { reducedMotion: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches };
    return { stars: raw.stars || {}, best: raw.best || {}, fails: raw.fails || {}, seenNotes: raw.seenNotes || {}, ended: !!raw.ended, settings: { ...DEFAULT_SETTINGS, ...os, ...(raw.settings || {}) } };
  } catch { return { stars: {}, best: {}, fails: {}, seenNotes: {}, ended: false, settings: { ...DEFAULT_SETTINGS } }; }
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
// Ribbons: one per act boss beaten (they lengthen the tail).
export function ribbonsBefore(state, id) {
  let n = 0;
  for (let b = 10; b < id; b += 10) if (state.stars[b]) n++;
  return n;
}
export function totalStars(state) { return Object.values(state.stars).reduce((a, b) => a + b, 0); }
