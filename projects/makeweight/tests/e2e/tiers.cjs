// Screenshot one puzzle at every quality tier (phone size), side by side.
const { launch } = require('./lib.cjs');
const { execSync } = require('child_process');
(async () => {
  const level = process.argv[2] || '1-2';
  const files = [];
  for (const tier of ['high', 'medium', 'low']) {
    const { browser, page, errors } = await launch('iPhone 13', { query: `?level=${level}&story=0&tier=${tier}`, dsf: 2 });
    await page.waitForTimeout(4500);
    const f = `tests/e2e/out/tier-${level}-${tier}.png`;
    await page.screenshot({ path: f });
    files.push(f);
    if (errors.length) console.log(tier, errors.join('\n'));
    await browser.close();
  }
  execSync(`python3 tests/e2e/sheet.py tests/e2e/out/tiers-${level}.png 390 844 ${files.join(' ')}`);
})();
