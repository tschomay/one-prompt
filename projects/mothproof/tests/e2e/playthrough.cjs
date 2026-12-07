// The bot: plays all 12 nights + the finale by touch on an emulated phone. Usage: node playthrough.cjs "iPhone 13"
const L = require('./lib.cjs'); const fs = require('fs');
(async () => {
  const dev = process.argv[2] || 'iPhone 13';
  const START = +(process.env.START || 1);
  const init = START > 1 ? `localStorage.setItem('mothproof.v1', JSON.stringify({progress:{cleared:Object.fromEntries([...Array(${START - 1})].map((_,i)=>[i+1,3])),seen:{},last:${START}}}))` : undefined;
  const { browser, page, errors, loadMs } = await L.launch(dev, { init });
  const t0 = Date.now(), results = []; let draws = 0, tris = 0;
  if (START > 1) { await L.tapEl(page, '#bMap'); await L.sleep(400); await L.tapEl(page, `.patch[data-n="${START}"]`); } else await L.tapEl(page, '#bPlay');
  await L.sleep(500);
  for (let n = START; n <= 12; n++) {
    await L.dialogs(page, { real: n === 1 });
    const info = await page.evaluate(() => window.__game.scene.info());
    const r = await L.playNight(page); r.night = n; results.push(r); console.log(dev, 'night', n, JSON.stringify(r), Math.round((Date.now() - t0) / 1000) + 's');
    const i2 = await page.evaluate(() => window.__game.scene.info()); draws = Math.max(draws, i2.calls, info.calls); tris = Math.max(tris, i2.tris, info.tris);
    if (!r.won) break;
    if (n < 12) { await L.tapEl(page, '#rNext'); await L.sleep(400); }
  }
  // finale: land lines, then offer
  let ended = false;
  if (results.length && results[results.length - 1].finale) {
    await L.dialogs(page, { real: true });
    await page.waitForSelector('#bOffer', { timeout: 15000 }); await L.tapEl(page, '#bOffer'); await L.sleep(3800);
    await L.dialogs(page, { real: true }); await page.waitForSelector('.endcard', { timeout: 15000 }); ended = true;
    await L.tapEl(page, '#eCred'); await L.sleep(800); await page.screenshot({ path: `tests/e2e/shots/${dev.replace(/\s/g, '')}-credits.png` });
  }
  const out = { device: dev, results, ended, errors, loadMs, seconds: Math.round((Date.now() - t0) / 1000), maxDraws: draws, maxTris: tris };
  fs.writeFileSync(`tests/e2e/results-${dev.replace(/\s/g, '')}.json`, JSON.stringify(out, null, 1));
  console.log(JSON.stringify({ ...out, results: results.map((r) => r.won) }));
  await browser.close();
  process.exit(ended && errors.length === 0 ? 0 : 1);
})();
