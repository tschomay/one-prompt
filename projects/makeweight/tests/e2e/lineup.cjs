const { launch } = require('./lib.cjs');
(async () => {
  const { browser, page, errors } = await launch('Pixel 7', { query: '?lineup=1&tier=high', dsf: 2 });
  await page.setViewportSize({ width: 900, height: 420 });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: 'tests/e2e/out/lineup.png' });
  console.log(errors.join('\n'));
  await browser.close();
})();
