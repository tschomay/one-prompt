// Difficulty targets per puzzle tier (lessons from game #1: measure difficulty with the solver).
export const TARGETS = {
  opener: { minLen: 1, minDead: 0, greedyMayWin: true },
  mid: { minLen: 6, minDead: 1, greedyMayWin: false },
  finale: { minLen: 10, minDead: 1, minStates: 300, greedyMayWin: false },
  final: { minLen: 13, minDead: 1, minStates: 1000, greedyMayWin: false },
  performance: { minLen: 1, minDead: 0, greedyMayWin: true },
};
export const MAX_STATES = 20000; // keeps the in-browser hint (a BFS) fast
export function tierOf(id) {
  if (id === '5-3') return 'performance';
  if (id === '5-1' || id === '5-2') return 'final';
  const k = id.split('-')[1];
  return k === '1' ? 'opener' : k === '4' ? 'finale' : 'mid';
}
