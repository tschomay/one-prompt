const { launch } = require('./lib.cjs');
(async () => {
  for (const lvl of ['1-1', '1-3', '2-2', '3-4', '4-4', '5-2', '5-3']) {
    const { browser, page } = await launch('iPhone 13', { query: `?level=${lvl}&story=0&tier=high` });
    await page.waitForTimeout(3500);
    const d = await page.evaluate(() => new Promise((res) => { const s = window.__mw.stage; let n = 0; const t0 = performance.now(); const f = () => { n++; if (n < 30) requestAnimationFrame(f); else res({ ...s.debugInfo(), ms: (performance.now() - t0) / 30 }); }; requestAnimationFrame(f); }));
    console.log(lvl, JSON.stringify({ calls: d.calls, tris: d.tris, ms: d.ms.toFixed(1) }));
    await browser.close();
  }
})();
