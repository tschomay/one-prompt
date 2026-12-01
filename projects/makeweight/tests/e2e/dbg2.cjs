const { launch, snapshot } = require('./lib.cjs');
(async () => {
  const { browser, page } = await launch('iPhone 13', { query: '?level=1-1&story=0' });
  await page.waitForTimeout(4000);
  const s = await snapshot(page);
  for (const f of s.figs) {
    const r = await page.evaluate(([x, y]) => window.__mw.puzzle.entityAt(x, y), [f.x, f.y]);
    console.log(f.id, Math.round(f.x), Math.round(f.y), '→', r);
  }
  console.log(await page.evaluate(() => { const P = window.__mw.puzzle; const f = P.figs[0]; return JSON.stringify({ pos: f.group.position, h: f.height, inner: window.innerWidth }); }));
  await browser.close();
})();
