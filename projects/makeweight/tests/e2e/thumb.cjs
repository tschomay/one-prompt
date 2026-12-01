const { launch } = require('./lib.cjs');
(async () => {
  const { browser, page } = await launch('iPhone 13', { base: process.env.BASE, query: '?tier=high', dsf: 2 });
  await page.waitForTimeout(4500);
  await page.screenshot({ path: 'tests/e2e/out/title-full.png' });
  await browser.close();
})();
