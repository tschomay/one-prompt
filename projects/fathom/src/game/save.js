// Everything the player keeps: settings, which depth they reached, the build they carry into each depth.
// localStorage can be blocked (private mode, embedded frames), so every call is guarded and falls back to memory.
const KEY = 'fathom.save.v1';
const DEFAULTS = () => ({
  v: 1,
  settings: { music: true, sfx: true, caption: 'm', reduced: false, hand: 'right', gfx: 'auto', assist: 'off' },
  unlocked: 1,            // highest depth the player may dive
  cleared: {},            // depth -> true
  kits: {},               // depth -> kit the player carries INTO that depth (so a retry starts from the same build)
  deaths: {},             // depth -> deaths so far (drives the three help tiers)
  boost: {},              // depth -> true if "Take the boost" was accepted
  seen: {},               // one-shot hints
  ending: false, plays: 0,
});

let mem = null;
export function load() {
  if (mem) return mem;
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { raw = null; }
  const d = DEFAULTS();
  mem = raw && raw.v === 1 ? { ...d, ...raw, settings: { ...d.settings, ...(raw.settings || {}) } } : d;
  return mem;
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify(mem || DEFAULTS())); } catch { /* storage unavailable: the in-memory copy still works for this visit */ } }
export function reset() { mem = DEFAULTS(); save(); return mem; }
export const settings = () => load().settings;
