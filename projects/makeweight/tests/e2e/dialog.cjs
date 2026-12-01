const { launch, tap } = require('./lib.cjs');
(async () => {
  const level = process.argv[2] || '1-1';
  const taps = +(process.argv[3] || 2);
  const { browser, page, cdp, errors } = await launch('iPhone 13', { query: `?level=${level}`, dsf: 2 });
  await page.waitForTimeout(4200);
  for (let i = 0; i < taps; i++) { await tap(page, cdp, 200, 790); await page.waitForTimeout(150); await tap(page, cdp, 200, 790); await page.waitForTimeout(900); }
  await page.screenshot({ path: `tests/e2e/out/dialog-${level}.png` });
  console.log(errors.join('\n'));
  await browser.close();
})();
