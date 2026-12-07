const { chromium } = require('playwright');
const H = require('../tests/e2e/helpers.cjs');
const OUT = __dirname + '/../tests/e2e/shots/';
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const { page, errors } = await H.newPhone(browser, 'iphone');
  await H.openGame(page);
  await page.waitForTimeout(800);
  await H.begin(page);
  await H.finishCaptions(page);
  await page.waitForTimeout(300);
  // reference: b0 g2 E E E
  await H.pickSeed(page, 'bean'); await H.tapCell(page, 0);
  await H.pickSeed(page, 'marigold'); await H.tapCell(page, 2);
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + 'ch1-d1.png' });
  await H.endDay(page); await page.waitForTimeout(900);
  await H.endDay(page); await page.waitForTimeout(900);
  await page.screenshot({ path: OUT + 'ch1-d3.png' });
  await H.finishCaptions(page);
  await page.waitForTimeout(300);
  // Tap the marigold to read its card.
  await H.tapCell(page, 2); await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + 'ch1-card.png' });
  await page.click('.card .close'); await page.waitForTimeout(200);
  await H.endDay(page); await page.waitForTimeout(900);
  await H.finishCaptions(page);
  await page.waitForTimeout(400);
  console.log('state', JSON.stringify(await H.state(page)).slice(0, 400));
  await page.screenshot({ path: OUT + 'ch1-end.png' });
  console.log('errors', JSON.stringify(errors, null, 1));
  await browser.close();
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
