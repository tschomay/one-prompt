// Solve a level by touch with solver guidance; screenshot a drag preview mid-way and the solve moment.
const { launch, drag, touch, snapshot, nodePoint, waitIdle } = require('./lib.cjs');
(async () => {
  const level = process.argv[2] || '1-1';
  const { browser, page, cdp, errors } = await launch('iPhone 13', { query: `?level=${level}&story=0`, dsf: 2 });
  await page.waitForTimeout(4500);
  let k = 0;
  for (; k < 40; k++) {
    const s = await snapshot(page);
    if (s.solved) break;
    const h = await page.evaluate(() => window.__mw.puzzle.hint());
    if (!h.move) break;
    const f = s.figs[h.move.e];
    const t = nodePoint(s, h.move.to);
    if (k === 1) {
      // hold a drag over the target and screenshot the preview
      await touch(cdp, 'touchStart', f.x, f.y);
      for (let i = 1; i <= 10; i++) { await page.waitForTimeout(16); await touch(cdp, 'touchMove', f.x + ((t.x - f.x) * i) / 10, f.y + ((t.y - f.y) * i) / 10); }
      await page.waitForTimeout(300);
      await page.screenshot({ path: `tests/e2e/out/${level}-drag.png` });
      await touch(cdp, 'touchEnd', t.x, t.y);
    } else await drag(page, cdp, f.x, f.y, t.x, t.y);
    await page.waitForTimeout(900);
    const solved = await page.evaluate(() => window.__mw.puzzle.solved);
    if (solved) { await page.waitForTimeout(350); await page.screenshot({ path: `tests/e2e/out/${level}-solved.png` }); console.log(level, 'solved in', k + 1, 'moves'); break; }
    await waitIdle(page);
    await page.waitForTimeout(150);
  }
  if (errors.length) console.log(errors.join('\n'));
  await browser.close();
})();
