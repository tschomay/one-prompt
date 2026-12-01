const { launch, tap, waitIdle } = require('./lib.cjs');
(async () => {
  const { browser, page, cdp } = await launch('iPhone 13', { query: '?level=5-3&story=0', reduced: true });
  await page.waitForTimeout(3500);
  const info = await page.evaluate(() => {
    const P = window.__mw.puzzle; const T = window.__mwThree; const L = window.__mwLayout;
    const figs = P.figs.map((f, e) => ({ id: P.lv.ents[e].id, s: P.figScreen(e), pos: [f.pos.x.toFixed(2), f.pos.y.toFixed(2)] }));
    const c4 = P.stage.project(new T.Vector3(L.cellX(4), L.floorY(2) + 0.45, 0.2));
    const c5 = P.stage.project(new T.Vector3(L.cellX(5), L.floorY(2) + 0.45, 0.2));
    return { figs, c4, c5, at: P.state.at, nodes: P.lv.board.nodes.map((n) => n.id), rects: P.nodeRects().map((r) => [r.n, Math.round(r.x0), Math.round(r.x1), Math.round(r.y0), Math.round(r.y1)]) };
  });
  console.log(JSON.stringify(info));
  const t = info.figs[3].s;
  await tap(page, cdp, t.x, t.y);
  await page.waitForTimeout(100);
  console.log('selected', await page.evaluate(() => window.__mw.puzzle.selected));
  await tap(page, cdp, info.c4.x, info.c4.y);
  await waitIdle(page);
  console.log('after', await page.evaluate(() => JSON.stringify({ at: window.__mw.puzzle.state.at, sel: window.__mw.puzzle.selected, n: window.__mw.puzzle.nodeAt(0, 0) })));
  await browser.close();
})();
