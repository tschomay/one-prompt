// Screens: title, chapter card, prologue caption, puzzle, pause, settings.
const { launch, tap } = require('./lib.cjs');
(async () => {
  const { browser, page, cdp, errors } = await launch('iPhone 13', { query: '' });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'tests/e2e/out/f-title.png' });
  await page.click('button[data-a=new]');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'tests/e2e/out/f-card.png' });
  await page.waitForTimeout(2600);
  for (let i = 0; i < 3; i++) { await tap(page, cdp, 195, 780); await page.waitForTimeout(700); }
  await page.screenshot({ path: 'tests/e2e/out/f-prologue.png' });
  console.log(errors.join('\n'));
  await browser.close();
})();
