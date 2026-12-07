const KEY = 'mothproof.v1';
const DEFAULTS = { settings: { sound: true, music: 0.6, sfx: 0.8, captions: 'm', reduced: false, left: false, quality: 'auto', speed: 2 }, progress: { cleared: {}, ended: false, seen: {}, last: 1 } };
export function load() {
  try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return { settings: { ...DEFAULTS.settings, ...(o.settings || {}) }, progress: { ...DEFAULTS.progress, ...(o.progress || {}), cleared: { ...(o.progress?.cleared || {}) }, seen: { ...(o.progress?.seen || {}) } } }; }
  catch { return structuredClone(DEFAULTS); }
}
export function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* private mode */ } }
export function reset() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
export const reducedPref = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
