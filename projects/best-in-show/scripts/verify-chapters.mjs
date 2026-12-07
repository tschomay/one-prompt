// Verifies every chapter with the rules the game ships:
//  1. the reference solution (stored in src/content/chapters.js) is legal and wins before the deadline;
//  2. the naive reading-order agent FAILS every chapter after the first;
//  3. every chapter has at least two plantings in its reference (no one-move answers).
// Exit 1 on any violation. Usage: node scripts/verify-chapters.mjs
import { CHAPTERS } from '../src/content/chapters.js';
import { startState, applyMove, canPlant, isWon, isLost } from '../src/logic/rules.js';
import { naivePlay } from '../src/logic/solver.js';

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

function main() {
  let failed = false;
  const rows = [];
  CHAPTERS.forEach((ch, n) => {
    const moves = parseReference(ch.reference);
    const rep = replay(ch, moves);
    const naive = naivePlay(ch, startState(ch));
    const plantings = moves.filter((m) => m.type === 'plant').length;
    const problems = [];
    if (!rep.ok) problems.push(`reference: ${rep.why}`);
    if (rep.ok && rep.state.day - 1 > ch.deadline) problems.push('reference overruns deadline');
    if (n > 0 && naive.won) problems.push('naive agent solves it (too easy)');
    if (plantings < 2) problems.push('fewer than two plantings');
    if (problems.length) failed = true;
    rows.push({
      chapter: `${n + 1}. ${ch.title}`,
      board: `${ch.W}x${ch.H}`,
      deadline: ch.deadline,
      referenceMoves: moves.length,
      plantings,
      daysUsed: rep.state.day - (rep.ok ? 0 : 0),
      naiveWon: naive.won,
      naiveDayLost: naive.state.lost ? naive.state.day : '—',
      verdict: problems.length ? problems.join('; ') : 'ok',
    });
  });
  console.table(rows);
  if (failed) {
    console.error('verify-chapters: FAILED');
    process.exit(1);
  }
  console.log('verify-chapters: all chapters pass');
}

if (import.meta.url === `file://${process.argv[1]}`) main();
