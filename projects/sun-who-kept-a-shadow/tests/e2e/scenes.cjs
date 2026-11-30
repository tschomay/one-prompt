// Screenshot every puzzle's opening state at phone size for review. node tests/e2e/scenes.cjs [url] [outdir] [dpr]
const { chromium, devices } = require('playwright');
const path = require('path');
const fs = require('fs');
const url = process.argv[2] || 'http://localhost:4173/';
const out = process.argv[3] || 'test-results/scenes';
const dpr = +(process.argv[4] || 1);
fs.mkdirSync(out, { recursive: true });
(async () => {
  const { LEVELS } = await import(path.resolve(__dirname, '../../src/content/levels.js'));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: dpr });
  const errors = [];
  for (const l of LEVELS) {
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`${l.id} pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`${l.id} ${m.text()}`); });
    await page.goto(`${url}?level=${l.id}&story=0`);
    await page.waitForFunction(() => window.__game?.mode === 'play', null, { timeout: 30000 });
    await page.waitForTimeout(1800);
    await page.screenshot({ path: path.join(out, `${l.id}.png`) });
    await page.close();
  }
  console.log(errors.join('\n') || 'no errors');
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})();
