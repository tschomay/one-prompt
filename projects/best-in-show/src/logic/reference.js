// Parse and replay the stored reference solutions (src/content/chapters.js `reference`).
// Shared by the game (hint tier 3) and scripts/verify-chapters.mjs.
import { startState, applyMove, canPlant, isWon, isLost } from './rules.js';

const CODE = { b: 'bean', g: 'marigold', r: 'marrow', c: 'clover' };

export function parseReference(code) {
  return code.split(' ').map((t) => (t === 'E' ? { type: 'end' } : { type: 'plant', kind: CODE[t[0]], cell: Number(t.slice(1)) }));
}

export function replay(ch, moves) {
  let s = startState(ch);
  for (const [i, m] of moves.entries()) {
    if (m.type === 'plant') {
      const c = canPlant(ch, s, m.cell, m.kind);
      if (!c.ok) return { ok: false, why: `move ${i + 1} illegal (${c.why})`, state: s };
    }
    s = applyMove(ch, s, m);
    if (isLost(s)) return { ok: false, why: `show closed on day ${s.day - 1} at move ${i + 1}`, state: s };
  }
  return { ok: isWon(s), why: isWon(s) ? 'won' : 'ended without winning', state: s };
}
