const { launch, drag, tap, snapshot, nodePoint, waitIdle } = require('./lib.cjs');
(async () => {
  const { browser, page, cdp, errors } = await launch('iPhone 13', { query: '?level=1-1&story=0' });
  await page.waitForTimeout(4500);
  let s = await snapshot(page);
  console.log('mode', s.mode, 'at', s.at, 'pos', s.pos);
  // solve with the solver's plan, by drag
  const plan = await page.evaluate(() => { const P = window.__mw.puzzle; const h = []; let st = P.state; return window.__mw.puzzle.hint(); });
  console.log('hint', JSON.stringify(plan));
  for (let k = 0; k < 6; k++) {
    s = await snapshot(page);
    if (s.solved) break;
    const h = await page.evaluate(() => window.__mw.puzzle.hint());
    if (!h.move) { console.log('no move', h); break; }
    const f = s.figs[h.move.e];
    const t = nodePoint(s, h.move.to);
    console.log('drag', f.id, '→', h.move.to, Math.round(f.x), Math.round(f.y), '→', Math.round(t.x), Math.round(t.y));
    await drag(page, cdp, f.x, f.y, t.x, t.y);
    await waitIdle(page);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `tests/e2e/out/move${k}.png` });
  }
  s = await snapshot(page);
  console.log('solved', s.solved, 'moves', s.moves, 'mode', s.mode);
  console.log(errors.join('\n'));
  await browser.close();
})();
