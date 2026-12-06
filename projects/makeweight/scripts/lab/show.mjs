import { parseBoard } from '../../src/logic/board.js';
export function show(def) {
  const b = parseBoard(def);
  const lines = [];
  for (let y = b.H - 1; y >= 0; y--) {
    let row = '';
    for (let x = 0; x < b.W; x++) {
      const sc = b.scales.find((s) => (s.l === x || s.r === x) && Math.abs(y - s.y) <= 1);
      row += sc ? (sc.l === x ? 'L' : 'R') : b.cell(x, y);
    }
    lines.push(`y${y} ${row}`);
  }
  for (const s of b.scales) {
    const name = (n) => b.nodes[n].id.replace('seg:', '');
    lines.push(`  ${s.id}: ` + [-1, 0, 1].map((p) => `${p}: L[${s.dock[p + 1].L.map(name)}] R[${s.dock[p + 1].R.map(name)}]`).join(' | '));
  }
  return lines.join('\n');
}
if (process.argv[1] && process.argv[1].endsWith('show.mjs') && process.argv[2]) {
  const T = (await import('./' + process.argv[2])).default;
  for (const [k, spec] of Object.entries(T)) { if (process.argv[3] && process.argv[3] !== k) continue; console.log('==', k); console.log(show(spec.tpl)); }
}
