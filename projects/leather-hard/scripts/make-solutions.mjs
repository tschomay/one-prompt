// Writes src/logic/solutions.json: for each room, the good bot's move list from the first seed that wins
// without cracking. Then replays every list through the game's step() to prove it wins.
// Usage: node scripts/make-solutions.mjs   (rerun after any change to the sim or rooms)

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ROOMS } from '../src/logic/rooms.js';
import { runRoom, goodPolicy } from '../src/logic/bots.js';
import { replayRoom } from '../src/logic/replay.js';

const out = { version: 1, rooms: {} };
let failed = 0;
for (const room of ROOMS) {
  let solution = null;
  for (let seed = 1; seed <= 60 && !solution; seed++) {
    const r = runRoom(room, goodPolicy, { seed, assist: false, reaction: 0, maxTime: 240, log: true });
    if (r.won && r.deaths === 0) solution = { seed, assist: false, moves: r.log.map((m) => [m.step, m.cmds]) };
  }
  if (!solution) {
    console.error(`no winning seed without a crack for ${room.id}`);
    failed += 1;
    continue;
  }
  const check = replayRoom(room, solution);
  if (!check.won) {
    console.error(`replay of ${room.id} (seed ${solution.seed}) did not win: ${check.reason}`);
    failed += 1;
  }
  out.rooms[room.id] = solution;
  console.log(`${room.id.padEnd(4)} seed ${String(solution.seed).padStart(2)}  moves ${String(solution.moves.length).padStart(4)}  ${check.won ? 'replays to a win' : 'FAILS'}`);
}

const file = fileURLToPath(new URL('../src/logic/solutions.json', import.meta.url));
writeFileSync(file, JSON.stringify(out));
console.log(`\nwrote ${file}`);
if (failed) {
  console.error(`${failed} room(s) failed`);
  process.exitCode = 1;
}
