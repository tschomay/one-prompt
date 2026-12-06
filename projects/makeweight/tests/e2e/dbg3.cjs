const { launch, touch, snapshot } = require('./lib.cjs');
(async () => {
  const { browser, page, cdp, errors } = await launch('iPhone 13', { query: '?level=1-1&story=0' });
  await page.waitForTimeout(4000);
  await page.evaluate(() => { window.__ids = []; for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) window.addEventListener(t, (e) => window.__ids.push(t[7] + e.pointerId), true); });
  const s = await snapshot(page);
  const f = s.figs[0];
  await touch(cdp, 'touchStart', f.x, f.y);
  for (let i = 1; i <= 6; i++) { await page.waitForTimeout(20); await touch(cdp, 'touchMove', f.x - i * 8, f.y - i * 4); }
  console.log(await page.evaluate(() => JSON.stringify({ down: window.__mw.input.down, drag: !!window.__mw.puzzle.drag, ids: window.__ids.join(' ') })));
  await touch(cdp, 'touchEnd', f.x - 48, f.y - 24);
  await page.waitForTimeout(200);
  console.log(await page.evaluate(() => JSON.stringify({ down: window.__mw.input.down, drag: !!window.__mw.puzzle.drag, ids: window.__ids.join(' ') })));
  console.log(errors.join('\n'));
  await browser.close();
})();
