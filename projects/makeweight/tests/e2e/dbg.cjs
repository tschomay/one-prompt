const { launch, drag, touch, snapshot, nodePoint, waitIdle } = require('./lib.cjs');
(async () => {
  const { browser, page, cdp, errors } = await launch('iPhone 13', { query: '?level=1-1&story=0' });
  await page.waitForTimeout(4000);
  await page.evaluate(() => {
    window.__log = [];
    for (const t of ['pointerdown', 'pointermove', 'pointerup', 'touchstart']) window.addEventListener(t, (e) => window.__log.push(t + ' ' + Math.round(e.clientX || (e.touches && e.touches[0]?.clientX) || 0) + ' ' + (e.target.id || e.target.className)), true);
  });
  const s = await snapshot(page);
  console.log('mode', s.mode);
  const f = s.figs[0];
  await drag(page, cdp, f.x, f.y, f.x - 40, f.y - 10);
  await page.waitForTimeout(500);
  console.log(await page.evaluate(() => window.__log.slice(0, 8).join('\n')));
  console.log(await page.evaluate(() => JSON.stringify({ sel: window.__mw.puzzle.selected, ent: window.__mw.puzzle.entityAt(0, 0), mode: window.__mw.mode, block: window.__mw.blockInput() })));
  await browser.close();
})();
