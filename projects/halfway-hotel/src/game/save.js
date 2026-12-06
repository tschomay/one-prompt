// Local save: progress + settings in one localStorage key.
const KEY = 'halfway-hotel-v1';
export function defaults() {
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return { caseIdx: 0, solved: [], progress: null, finished: false,
    settings: { sound: true, music: 0.7, sfx: 0.9, caption: 'm', reduced, hand: 'right', quality: 'auto' } };
}
export function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && d.settings) { const base = defaults(); return { ...base, ...d, settings: { ...base.settings, ...d.settings } }; }
  } catch (e) { /* fresh start */ }
  return defaults();
}
export function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* private mode */ } }
