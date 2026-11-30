// Progress and settings live in localStorage. Every access is guarded: private mode or blocked
// storage must never break the game, it just won't remember.
const KEY = 'sun-who-kept-a-shadow.v1';

export const DEFAULT_SETTINGS = { sound: true, music: 0.7, sfx: 0.8, caption: 'M', reducedMotion: false, hand: 'right', quality: 'auto' };

export function loadSave() {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { data = null; }
  const prefersReduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    completed: {},
    current: null,
    seenBeats: {},
    finished: false,
    ...(data || {}),
    settings: { ...DEFAULT_SETTINGS, reducedMotion: prefersReduced, ...(data?.settings || {}) },
  };
}

export function writeSave(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; }
}

export function clearSave(settings) {
  try { localStorage.setItem(KEY, JSON.stringify({ settings })); } catch { /* ignore */ }
}
