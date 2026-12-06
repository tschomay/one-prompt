// Case skeletons for the design lab: the TRUE arrangement each case's story is built on.
const LOW = ['lodge', 'lobby', 'kitchen', 'library', 'music', 'blue'];
const DARK = ['music', 'blue', 'observatory', 'attic']; // no fire, no stove
export const SKELETONS = {
  cake: { suspects: ['vesper', 'quill', 'brunhilde'], rooms: LOW, crimeRoom: 'kitchen',
    truth: { brunhilde: 'kitchen', vesper: 'library', quill: 'music' }, idealClues: 4, maxClues: 5 },
  lens: { suspects: ['vesper', 'quill', 'brock', 'brunhilde'], crimeRoom: 'observatory',
    truth: { vesper: 'observatory', quill: 'attic', brock: 'blue', brunhilde: 'lobby' }, idealClues: 6, maxClues: 7 },
  bell: { suspects: ['vesper', 'quill', 'brock', 'brunhilde'], crimeRoom: 'lobby', liar: true,
    truth: { brock: 'lobby', vesper: 'suite', quill: 'library', brunhilde: 'kitchen' },
    fixed: [
      { speaker: 'brock', pred: { t: 'in', g: 'brock', r: 'blue' } },
      { speaker: 'vesper', pred: { t: 'floor', g: 'vesper', f: 2 } },
      { speaker: 'quill', pred: { t: 'tag', g: 'quill', tag: 'fireplace' } },
      { speaker: 'brunhilde', pred: { t: 'floor', g: 'brunhilde', f: 0 } },
    ], idealClues: 7, maxClues: 8 },
  fuse: { suspects: ['vesper', 'quill', 'brock', 'brunhilde', 'tobias'], crimeRoom: 'attic', dark: DARK,
    tags: ['dark', 'fireplace', 'window', 'cold'],
    truth: { tobias: 'attic', brock: 'suite', vesper: 'observatory', quill: 'kitchen', brunhilde: 'music' }, idealClues: 7, maxClues: 8 },
  key: { suspects: ['vesper', 'quill', 'brock', 'brunhilde', 'tobias'], crimeRoom: 'library', liar: true,
    truth: { quill: 'library', tobias: 'lodge', vesper: 'attic', brock: 'music', brunhilde: 'observatory' },
    fixed: [
      { speaker: 'quill', pred: { t: 'floor', g: 'quill', f: 2 } },
      { speaker: 'vesper', pred: { t: 'tag', g: 'vesper', tag: 'cold' } },
      { speaker: 'brock', pred: { t: 'floor', g: 'brock', f: 1 } },
      { speaker: 'brunhilde', pred: { t: 'tag', g: 'brunhilde', tag: 'window' } },
      { speaker: 'tobias', pred: { t: 'tag', g: 'tobias', tag: 'stove' } },
    ], idealClues: 9, maxClues: 10 },
  guestbook: { suspects: ['hopwood', 'vesper', 'quill', 'brock', 'brunhilde', 'tobias'], crimeRoom: 'lodge', liar: true, dark: DARK,
    tags: ['dark', 'fireplace', 'window', 'cold', 'stove'],
    truth: { hopwood: 'lodge', tobias: 'kitchen', brunhilde: 'lobby', vesper: 'library', quill: 'observatory', brock: 'blue' },
    fixed: [
      { speaker: 'hopwood', pred: { t: 'tag', g: 'hopwood', tag: 'window' } },
      { speaker: 'vesper', pred: { t: 'tag', g: 'vesper', tag: 'fireplace' } },
      { speaker: 'quill', pred: { t: 'tag', g: 'quill', tag: 'dark' } },
      { speaker: 'brock', pred: { t: 'floor', g: 'brock', f: 1 } },
      { speaker: 'brunhilde', pred: { t: 'floor', g: 'brunhilde', f: 0 } },
      { speaker: 'tobias', pred: { t: 'nextDoor', a: 'tobias', b: 'brunhilde' } },
    ], idealClues: 10, maxClues: 11 },
};
