// Replays a stored move list through the same step() the game uses (docs/design.md § Difficulty targets).
// A solution is { seed, assist, moves: [[step, commands], ...] }. The move list is the good bot's log.

import { createRoomState, step, DT } from './sim.js';

export function replayRoom(def, solution) {
  const moves = new Map(solution.moves.map(([s, cmds]) => [s, cmds]));
  const state = createRoomState(def, { assist: !!solution.assist, seed: solution.seed });
  const maxSteps = Math.round(240 / DT);
  for (let i = 0; i < maxSteps; i++) {
    step(state, moves.get(state.step) ?? []);
    if (state.status === 'won') return { won: true, deaths: 0, time: state.t, hits: state.hits, kills: state.kills };
    if (state.status === 'dead') return { won: false, reason: 'cracked', time: state.t, hits: state.hits };
  }
  return { won: false, reason: 'time', time: state.t, hits: state.hits };
}
