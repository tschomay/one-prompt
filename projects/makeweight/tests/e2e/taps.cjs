// Tap-precision test (lessons § Input): on every board, for every piece and every legal destination,
// tap the piece, then tap the screen-space centre of EVERY cell of that destination (including cells
// partly covered by other figures, and points near cell edges), and assert the intended move happened
// (then undo). Also: with a piece selected, a tap on a cell where another figure stands must still move
// the selected piece if that cell is a legal destination (ground first).
const { launch, tap, waitIdle } = require('./lib.cjs');
const LEVELS = process.argv[2] ? process.argv[2].split(',') : ['1-1', '1-2', '1-3', '1-4', '2-1', '2-2', '2-3', '2-4', '3-1', '3-2', '3-3', '3-4', '4-1', '4-2', '4-3', '4-4', '5-1', '5-2', '5-3'];
(async () => {
  const base = process.env.BASE || 'http://localhost:5173/';
  const { browser, page, cdp, errors } = await launch(process.argv[3] || 'iPhone 13', { base, query: '?level=1-1&story=0', reduced: true });
  await page.waitForTimeout(3000);
  let total = 0, ok = 0, behind = 0, behindOk = 0;
  const fails = [];
  for (const id of LEVELS) {
    const okBefore = ok, totBefore = total, missBefore = fails.length;
    await page.evaluate((id) => { const g = window.__mw; g.loadBoard(id); g.mode = 'play'; }, id);
    await page.waitForTimeout(400);
    // every (piece, destination, cell) triple from the start state
    const plan = await page.evaluate(() => {
      const P = window.__mw.puzzle;
      const { destinations } = window.__mwRules;
      const out = [];
      P.lv.ents.forEach((E, e) => {
        for (const d of destinations(P.lv, P.state, e)) {
          if (!d.ok) continue;
          const nd = P.lv.board.nodes[d.to];
          const cells = nd.kind === 'seg' ? Array.from({ length: nd.x1 - nd.x0 + 1 }, (_, k) => nd.x0 + k) : [nd.x];
          for (const cx of cells) out.push({ e, to: d.to, cx, kind: nd.kind });
        }
      });
      return out;
    });
    for (const item of plan) {
      const pts = await page.evaluate(({ e, to, cx, kind }) => {
        const P = window.__mw.puzzle;
        const T = window.__mwThree;
        const nd = P.lv.board.nodes[to];
        const L = window.__mwLayout;
        const y = kind === 'pan' ? (nd.side < 0 ? P.panY[nd.scale].L : P.panY[nd.scale].R) : L.floorY(nd.y);
        const centre = P.stage.project(new T.Vector3(L.cellX(cx), y + 0.45, 0.2));
        const edge = P.stage.project(new T.Vector3(L.cellX(cx) + 0.32 * L.COL, y + 0.25, 0.2));
        const fig = P.figScreen(e);
        // is another figure standing in this cell?
        const occupied = P.figs.some((f, k) => k !== e && Math.abs(f.pos.x - L.cellX(cx)) < 0.3 && Math.abs(f.pos.y - y) < 0.3);
        return { centre, edge, fig, occupied };
      }, item);
      for (const [label, p] of [['centre', pts.centre], ['edge', pts.edge]]) {
        total++;
        if (pts.occupied) behind++;
        await tap(page, cdp, pts.fig.x, pts.fig.y);
        await page.waitForTimeout(60);
        await tap(page, cdp, p.x, p.y);
        await waitIdle(page, 4000);
        const res = await page.evaluate(({ e, to }) => { const P = window.__mw.puzzle; const at = P.state.at[e]; const nd = P.lv.board.nodes[at]; const hit = at === to || (nd.kind === 'spot' && nd.seg === to); if (P.history.length) { P.busy = 0; P.undo(); } P.selected = -1; P.highlight.hide(); return hit; }, item);
        await waitIdle(page, 3000);
        if (res) { ok++; if (pts.occupied) behindOk++; } else fails.push(`${id} ${label} e${item.e}→n${item.to} cell ${item.cx}${pts.occupied ? ' (behind a figure)' : ''}`);
      }
    }
    console.log(`  ${id}: ${ok - okBefore}/${total - totBefore} taps landed${fails.length > missBefore ? ' — misses: ' + fails.slice(missBefore).join('; ') : ''}`);
  }
  console.log(`taps: ${ok}/${total} landed where intended; behind/among other figures: ${behindOk}/${behind}`);
  if (fails.length) console.log('misses:\n' + fails.slice(0, 40).join('\n'));
  if (errors.length) console.log(errors.join('\n'));
  await browser.close();
  process.exit(fails.length || errors.length ? 1 : 0);
})();
