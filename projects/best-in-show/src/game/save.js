// Local saves only (no backend). One key, versioned. Settings and progress are kept separately so a
// broken progress blob never resets the player's settings.
const KEY = 'best-in-show:v1';

export const DEFAULT_SETTINGS = {
  sound: true,
  captions: 'm', // s | m | l
  reducedMotion: null, // null = follow the device setting
  hand: 'right', // right | left
  quality: 'auto', // auto | low | medium | high
};

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

function write(blob) {
  try {
    localStorage.setItem(KEY, JSON.stringify(blob));
  } catch {
    // Storage can be full or blocked (private mode). The game still plays; progress just isn't kept.
  }
}

export function loadSettings() {
  return { ...DEFAULT_SETTINGS, ...(read().settings || {}) };
}

export function saveSettings(settings) {
  const blob = read();
  blob.settings = settings;
  write(blob);
}

export function loadProgress() {
  return read().progress || null;
}

// progress: { chapter, state, history, done: [chapter ids won], hintsUsed }
export function saveProgress(progress) {
  const blob = read();
  blob.progress = progress;
  write(blob);
}

export function clearProgress() {
  const blob = read();
  delete blob.progress;
  write(blob);
}
