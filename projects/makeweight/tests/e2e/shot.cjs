// node tests/e2e/shot.cjs <url-query> <out.png> [waitMs] [device]
const { chromium, devices } = require('playwright');
(async () => {
  const q = process.argv[2] || '';
  const out = process.argv[3] || 'tests/e2e/out/shot.png';
  const wait = +(process.argv[4] || 2500);
  const dev = devices[process.argv[5] || 'iPhone 13'];
  const base = process.env.BASE || 'http://localhost:5173/';
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ ...dev, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.goto(base + q);
  await page.waitForTimeout(wait);
  await page.screenshot({ path: out });
  if (errs.length) console.log(errs.slice(0, 10).join('\n'));
  await browser.close();
})();
