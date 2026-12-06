const { launch } = require('./lib.cjs');
(async () => {
  const { browser, page } = await launch('iPhone 13', { query: '?level=1-3&story=0&tier=low' });
  await page.waitForTimeout(3500);
  console.log(await page.evaluate(() => { const s = window.__mw.stage; return JSON.stringify({ tier: s.tierName, sm: s.renderer.shadowMap.enabled, cast: s.sun.castShadow, auto: s.auto }); }));
  await browser.close();
})();
