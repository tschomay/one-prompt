// Twelve nights, five chapters. Wave groups: [type, count, startSec, everySec, spawnIndex].
export const CHAPTERS = [
  { id: 1, name: 'The Spare Room', sub: 'Where it starts', palette: ['#2f8f86', '#e0573d', '#f0b63c', '#f4e6c8', '#7a4a6b'], table: '#1d5c5a', lamp: '#ffd9a0' },
  { id: 2, name: 'The Wool Cellar', sub: 'Things with wings', palette: ['#7b4b94', '#f0b63c', '#e0707a', '#f4e6c8', '#4e8d7c'], table: '#40285a', lamp: '#ffc6a0' },
  { id: 3, name: 'The Attic', sub: 'Armour and dust', palette: ['#3d6ea8', '#f4e6c8', '#d96c3b', '#8cb4c4', '#c99a52'], table: '#2a3f5a', lamp: '#ffe2b0' },
  { id: 4, name: 'The Cedar Chest', sub: 'It is very quiet in here', palette: ['#b5653a', '#e9b872', '#8a3b3b', '#f0dcc0', '#6b8a5a'], table: '#4a2a1e', lamp: '#ffcf8a' },
  { id: 5, name: 'The Good Quilt', sub: 'Rule number one', palette: ['#d98a2b', '#a83a4a', '#2f6f8f', '#f4e6c8', '#4d3a6e'], table: '#26324a', lamp: '#ffe6b8' },
];

const g = (type, n, t0, dt, sp = 0) => [type, n, t0, dt, sp];
const W = (reward, ...groups) => ({ reward, groups });

export const LEVELS = [
  { id: 1, chapter: 1, name: 'First Night', hpMult: 0.70, spawns: [{ c: 2, r: 0 }], heart: { c: 3, r: 7 }, stones: [[0, 3], [5, 4], [1, 5]], thread: 9, lives: 10, tools: ['pin'],
    waves: [W(4, g('grub', 4, 1, 2.4)), W(5, g('grub', 6, 1, 2)), W(5, g('grub', 9, 1, 1.7))] },
  { id: 2, chapter: 1, name: 'The Long Way Round', hpMult: 0.91, spawns: [{ c: 1, r: 0 }], heart: { c: 4, r: 7 }, stones: [[3, 2], [2, 3], [3, 4], [0, 5], [5, 6]], thread: 10, lives: 10, tools: ['pin', 'button'],
    waves: [W(4, g('grub', 6, 1, 2)), W(5, g('grub', 9, 1, 1.6)), W(5, g('grub', 12, 1, 1.4))] },
  { id: 3, chapter: 1, name: 'Thread Economy', hpMult: 0.80, spawns: [{ c: 4, r: 0 }], heart: { c: 1, r: 7 }, stones: [[2, 1], [2, 2], [4, 3], [4, 4], [0, 5], [3, 5]], thread: 11, lives: 10, tools: ['pin', 'button', 'spool'],
    waves: [W(4, g('grub', 7, 1, 1.8)), W(5, g('grub', 11, 1, 1.5)), W(5, g('grub', 8, 1, 1.5), g('grub', 8, 4, 1.5)), W(6, g('grub', 14, 1, 1.2))] },
  { id: 4, chapter: 2, name: 'Wings', hpMult: 0.80, spawns: [{ c: 0, r: 0 }], heart: { c: 4, r: 7 }, stones: [[2, 2], [3, 2], [1, 4], [4, 5]], thread: 12, lives: 10, tools: ['pin', 'button', 'spool', 'sachet'],
    waves: [W(4, g('grub', 5, 1, 2), g('moth', 3, 2, 2.4)), W(5, g('moth', 8, 1, 1.4)), W(5, g('grub', 8, 1, 1.6), g('moth', 6, 3, 1.5))] },
  { id: 5, chapter: 2, name: 'Two Doors', hpMult: 0.70, spawns: [{ c: 1, r: 0 }, { c: 4, r: 0 }], heart: { c: 2, r: 7 }, stones: [[2, 3], [3, 3], [0, 5], [5, 5]], thread: 13, lives: 10, tools: ['pin', 'button', 'spool', 'sachet'],
    waves: [W(4, g('grub', 5, 1, 2, 0), g('grub', 5, 2, 2, 1)), W(5, g('moth', 5, 1, 1.6, 0), g('grub', 6, 2, 2, 1)), W(6, g('moth', 6, 1, 1.4, 1), g('grub', 8, 2, 1.6, 0)), W(6, g('moth', 8, 1, 1.2, 0), g('moth', 8, 2, 1.2, 1))] },
  { id: 6, chapter: 2, name: 'Draught', hpMult: 0.91, spawns: [{ c: 5, r: 0 }], heart: { c: 1, r: 7 }, stones: [[4, 2], [1, 3], [2, 3], [3, 5], [4, 5], [0, 6]], thread: 13, lives: 10, tools: ['pin', 'button', 'spool', 'sachet'],
    waves: [W(4, g('moth', 6, 1, 1.5), g('grub', 4, 2, 2)), W(5, g('moth', 8, 1, 1.2), g('grub', 8, 2, 1.6)), W(6, g('moth', 12, 1, 0.9), g('grub', 9, 2, 1.5)), W(6, g('moth', 10, 1, 1), g('grub', 12, 2, 1.1))] },
  { id: 7, chapter: 3, name: 'Hard Shells', hpMult: 0.70, spawns: [{ c: 2, r: 0 }], heart: { c: 3, r: 7 }, stones: [[0, 2], [5, 2], [2, 4], [3, 4], [1, 6]], thread: 14, lives: 10, tools: ['pin', 'button', 'spool', 'sachet', 'shears'],
    waves: [W(5, g('beetle', 2, 1, 4), g('grub', 5, 2, 2)), W(6, g('beetle', 3, 1, 3.5), g('moth', 5, 3, 1.6)), W(6, g('beetle', 4, 1, 3), g('grub', 8, 2, 1.5), g('moth', 4, 6, 1.5))] },
  { id: 8, chapter: 3, name: 'Beams and Boxes', hpMult: 0.73, spawns: [{ c: 0, r: 0 }, { c: 5, r: 0 }], heart: { c: 3, r: 7 }, stones: [[2, 1], [3, 1], [1, 3], [4, 3], [2, 5], [3, 5]], thread: 15, lives: 10, tools: ['pin', 'button', 'spool', 'sachet', 'shears'],
    waves: [W(5, g('beetle', 2, 1, 4, 0), g('grub', 6, 2, 1.8, 1)), W(6, g('beetle', 3, 1, 3, 1), g('moth', 6, 2, 1.4, 0)), W(7, g('beetle', 3, 1, 3, 0), g('beetle', 3, 3, 3, 1), g('moth', 6, 4, 1.4, 0)), W(7, g('beetle', 4, 1, 2.4, 1), g('grub', 10, 2, 1.2, 0), g('moth', 6, 5, 1.3, 1))] },
  { id: 9, chapter: 4, name: 'Cocoons', hpMult: 0.56, spawns: [{ c: 3, r: 0 }], heart: { c: 2, r: 7 }, stones: [[1, 1], [4, 2], [1, 4], [4, 4], [2, 5], [3, 6]], thread: 15, lives: 10, tools: ['pin', 'button', 'spool', 'sachet', 'shears', 'thimble'],
    waves: [W(5, g('cocoon', 2, 1, 5), g('grub', 4, 3, 2)), W(6, g('cocoon', 3, 1, 4), g('moth', 5, 3, 1.5)), W(7, g('cocoon', 4, 1, 3.4), g('beetle', 2, 3, 4), g('moth', 5, 5, 1.4))] },
  { id: 10, chapter: 4, name: 'Dust', hpMult: 0.48, spawns: [{ c: 1, r: 0 }, { c: 4, r: 0 }], heart: { c: 3, r: 7 }, stones: [[2, 2], [3, 2], [0, 4], [5, 4], [2, 6]], thread: 16, lives: 10, tools: ['pin', 'button', 'spool', 'sachet', 'shears', 'thimble'],
    waves: [W(5, g('dusty', 3, 1, 3, 0), g('grub', 6, 2, 1.8, 1)), W(6, g('dusty', 4, 1, 2.4, 1), g('cocoon', 2, 2, 5, 0), g('moth', 4, 4, 1.4, 0)), W(7, g('dusty', 5, 1, 2, 0), g('beetle', 3, 2, 3.5, 1), g('moth', 6, 4, 1.2, 1)), W(7, g('dusty', 4, 1, 2, 1), g('cocoon', 3, 2, 3.5, 0), g('beetle', 3, 3, 3, 1), g('moth', 6, 6, 1.1, 0))] },
  { id: 11, chapter: 5, name: 'Everyone Comes', hpMult: 0.39, spawns: [{ c: 0, r: 0 }, { c: 5, r: 0 }], heart: { c: 2, r: 7 }, stones: [[2, 1], [3, 3], [1, 3], [4, 5], [3, 6]], thread: 17, lives: 10, tools: ['pin', 'button', 'spool', 'sachet', 'shears', 'thimble'],
    waves: [W(6, g('grub', 8, 1, 1.4, 0), g('moth', 6, 2, 1.4, 1)), W(7, g('beetle', 3, 1, 3, 0), g('dusty', 4, 2, 2.2, 1), g('cocoon', 2, 4, 4, 1)), W(8, g('cocoon', 4, 1, 3, 0), g('dusty', 5, 2, 1.8, 1), g('beetle', 3, 3, 3, 1), g('moth', 8, 5, 1, 0)), W(8, g('beetle', 4, 1, 2.6, 0), g('cocoon', 4, 1, 3, 1), g('dusty', 5, 3, 1.8, 0), g('moth', 10, 4, 0.9, 1))] },
  { id: 12, chapter: 5, name: 'The Duchess', finale: true, hpMult: 0.55, spawns: [{ c: 2, r: 0 }, { c: 4, r: 0 }], heart: { c: 3, r: 7 }, stones: [[0, 3], [5, 3], [2, 5], [4, 5]], thread: 18, lives: 12, tools: ['pin', 'button', 'spool', 'sachet', 'shears', 'thimble'],
    waves: [W(7, g('grub', 8, 1, 1.4, 0), g('moth', 6, 2, 1.4, 1), g('beetle', 2, 4, 4, 0)), W(8, g('cocoon', 3, 1, 3.5, 0), g('dusty', 4, 2, 2.2, 1), g('moth', 8, 3, 1.1, 0)), W(9, g('beetle', 4, 1, 2.6, 1), g('dusty', 4, 2, 2.2, 0), g('cocoon', 3, 3, 3, 1), g('moth', 8, 5, 1.0, 0)), W(0, g('duchess', 1, 1, 1, 0), g('beetle', 3, 3, 4, 1), g('moth', 6, 6, 1.3, 1), g('dusty', 3, 9, 3, 0))] },
];
export const levelById = (id) => LEVELS.find((l) => l.id === id);
