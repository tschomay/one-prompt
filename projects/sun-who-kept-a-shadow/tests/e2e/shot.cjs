// Dev aid: screenshot key screens at phone size. node tests/e2e/shot.cjs [url] [outdir]
const { chromium, devices } = require('playwright');
const url = process.argv[2] || 'http://localhost:4173/';
const out = process.argv[3] || 'test-results/shots';
require('fs').mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(url);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${out}/01-title.png` });
  await page.click('text=Begin');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/02-card.png` });
  await page.mouse.click(195, 400);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/03-prologue.png` });
  // advance narrator lines
  for (let i = 0; i < 4; i++) { await page.mouse.click(195, 600); await page.waitForTimeout(700); }
  await page.screenshot({ path: `${out}/04-sunrise-prompt.png` });
  await page.mouse.move(80, 420); await page.mouse.down();
  for (let x = 80; x <= 330; x += 10) { await page.mouse.move(x, 420); await page.waitForTimeout(16); }
  await page.mouse.up();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/05-after-rise.png` });
  for (let i = 0; i < 24; i++) { await page.mouse.click(195, 600); await page.waitForTimeout(250); }
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/06-puzzle.png` });
  console.log(errors.join('\n') || 'no console errors');
  await browser.close();
})();
