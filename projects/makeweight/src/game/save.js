// Progress and settings in localStorage (wrapped: private mode can throw).
const KEY = 'makeweight.v1';

export const DEFAULT_SETTINGS = { muted: false, music: 0.7, sfx: 0.85, captions: 'M', reducedMotion: false, hand: 'right', quality: 'auto' };

export function load() {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { data = null; }
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    solved: data?.solved || [],
    current: data?.current || null,
    seenIntro: data?.seenIntro || [],
    settings: { ...DEFAULT_SETTINGS, reducedMotion: reduce, ...(data?.settings || {}) },
  };
}

export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify({ solved: state.solved, current: state.current, seenIntro: state.seenIntro, settings: state.settings })); } catch { /* ignore */ }
}
