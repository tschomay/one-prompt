// e2e suite: menus/settings, tap precision, payload + first-frame budget, per-night screenshots, no console errors.
const L = require('./lib.cjs'); const fs = require('fs'); const path = require('path');
const dev = process.argv[2] || 'iPhone 13'; const tag = dev.replace(/\s/g, '');
const checks = []; const ck = (name, ok, extra = '') => { checks.push({ name, ok: !!ok, extra }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? ' — ' + extra : '')); };
const SEEN = Object.fromEntries([...Array(12)].map((_, i) => [i + 1, 1]));
const progress = (n) => `if(!localStorage.getItem('mothproof.v1')) localStorage.setItem('mothproof.v1', JSON.stringify({progress:{cleared:Object.fromEntries([...Array(${n})].map((_,i)=>[i+1,2])),seen:${JSON.stringify(SEEN)},last:${n + 1}}}))`;
(async () => {
  // static checks: payload and no float render targets
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const bytes = walk('dist').reduce((a, f) => a + fs.statSync(f).size, 0);
  ck('payload < 15 MB', bytes < 15e6, (bytes / 1e6).toFixed(2) + ' MB');
  const src = walk('src').map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  ck('no float/HDR render targets', !/HalfFloatType|FloatType|WebGLRenderTarget|EffectComposer/.test(src));

  // first frame under throttled 4G + 4x CPU
  {
    const { browser, ctx, page, errors } = await L.launch(dev).catch(() => ({}));
    await browser?.close();
    const b = await require('playwright').chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const c = await b.newContext({ ...require('playwright').devices[dev] }); const p = await c.newPage(); const cdp = await c.newCDPSession(p);
    await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8 * 4, uploadThroughput: 750e3 / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const t0 = Date.now(); await p.goto(L.URL + '?dpr=1&q=medium'); await p.waitForFunction(() => window.__firstFrame, null, { timeout: 60000 }); const ms = Date.now() - t0;
    ck('first playable frame < 5 s (4G, 4x CPU)', ms < 5000, ms + ' ms'); await b.close();
  }

  const { browser, page, errors } = await L.launch(dev, { init: progress(11) });
  const shot = async (n) => page.screenshot({ path: `tests/e2e/shots/${tag}-${n}.png` });
  await shot('title');
  // settings: handedness, caption size, reduced motion persist across reload
  await L.tapEl(page, '#bSet'); await L.sleep(200);
  await L.tapEl(page, '.seg[data-key=left] button[data-v=true]'); await L.tapEl(page, '.seg[data-key=captions] button[data-v=l]'); await L.tapEl(page, '.seg[data-key=reduced] button[data-v=true]'); await L.tapEl(page, '.seg[data-key=sound] button[data-v=false]');
  await shot('settings');
  ck('settings apply', await page.evaluate(() => document.body.classList.contains('left') && document.body.classList.contains('cap-l') && document.body.classList.contains('reduced')));
  await L.tapEl(page, '#sDone'); await page.reload(); await page.waitForFunction(() => window.__firstFrame);
  ck('settings persist after reload', await page.evaluate(() => document.body.classList.contains('left') && document.body.classList.contains('cap-l') && JSON.parse(localStorage['mothproof.v1']).settings.sound === false));
  await L.tapEl(page, '#bSet'); await L.tapEl(page, '.seg[data-key=left] button[data-v=false]'); await L.tapEl(page, '.seg[data-key=captions] button[data-v=m]'); await L.tapEl(page, '.seg[data-key=reduced] button[data-v=false]'); await L.tapEl(page, '.seg[data-key=sound] button[data-v=true]'); await L.tapEl(page, '#sDone');
  // map
  await L.tapEl(page, '#bMap'); await L.sleep(300); await shot('map');
  ck('map: 12 patches, night 12 unlocked', await page.evaluate(() => document.querySelectorAll('.patch').length === 12 && !document.querySelector('.patch[data-n="12"]').classList.contains('locked')));
  // every night: loads, plan screenshot, no errors, tap precision
  for (let n = 1; n <= 12; n++) {
    if (n > 1) { await L.tapEl(page, '#menuBtn'); await L.tapEl(page, '#pM'); await L.sleep(200); }
    await L.tapEl(page, `.patch[data-n="${n}"]`); await L.sleep(500); await L.dialogs(page);
    await page.evaluate(() => { const g = window.__game; g.s.thread = 60; g.renderHud(); g.renderTray(); });
    // fill a block of tiles with buttons, then tap each defender's visual body: it must select that defender
    const res = await page.evaluate(() => { const g = window.__game, lv = g.level; const free = []; for (let r = 1; r < 7; r++) for (let c = 0; c < 6; c++) if (!lv.stones.some(([a, b]) => a === c && b === r) && !(c === lv.heart.c && r === lv.heart.r) && !lv.spawns.some((s) => s.c === c && s.r === r)) free.push([c, r]); return free; });
    await L.tapEl(page, '[data-tool=pin]'); let placed = 0;
    for (const [c, r] of res.filter((_, i) => i % 3 === 0).slice(0, 10)) { const before = await page.evaluate(() => window.__game.s.defenders.length); await L.tapTile(page, c, r); await L.sleep(40); const after = await page.evaluate(() => window.__game.s.defenders.length); if (after > before) placed++; else if (await page.evaluate(() => window.__game.s.thread < 3)) break; }
    let bad = 0, tested = 0;
    const defs = await page.evaluate(() => window.__game.s.defenders.map(({ c, r }) => ({ c, r })));
    for (const d of defs) { for (const dy of [0, -14]) { const pt = await page.evaluate(([c, r]) => window.__game.scene.tileScreen(c, r, 0.3), [d.c, d.r]); await page.touchscreen.tap(pt.x, pt.y + dy); await L.sleep(30); const sel = await page.evaluate(() => window.__game.sel); tested++; if (!sel || sel.c !== d.c || sel.r !== d.r) bad++; } }
    ck(`night ${n}: tap precision (${tested} taps on ${defs.length} defenders)`, bad === 0, bad ? bad + ' mis-taps' : '');
    await page.evaluate(() => { window.__game.armed = null; window.__game.sel = null; window.__game.scene.select(null); window.__game.hideInfo(); window.__game.renderTray(); });
    await L.sleep(200); await shot(`night${n}-plan`);
  }
  // hints: all three tiers produce UI and tier 3 offers a plan
  await L.tapEl(page, '#menuBtn'); await L.tapEl(page, '#pM'); await L.tapEl(page, '.patch[data-n="4"]'); await L.sleep(400); await L.dialogs(page);
  await L.tapEl(page, '#bHint'); await L.sleep(200); const t1 = await page.$('.bubble.coach'); await L.tapEl(page, '#bHint'); await L.sleep(300); await L.tapEl(page, '#bHint'); await L.sleep(1500);
  ck('hint tiers 1-3', !!t1 && !!(await page.$('#iPlan'))); await shot('hint-tier3');
  await L.tapEl(page, '#iPlan'); await L.sleep(300); ck('"Sew the plan" builds defenders', await page.evaluate(() => window.__game.s.defenders.length > 0));
  await L.tapEl(page, '#bUndo'); await L.sleep(200); ck('undo reverts the plan', await page.evaluate(() => window.__game.s.defenders.length === 0));
  // pause menu, dialog screenshot
  await L.tapEl(page, '#menuBtn'); await L.sleep(200); await shot('pause'); await L.tapEl(page, '#pR');
  ck('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  fs.writeFileSync(`tests/e2e/suite-${tag}.json`, JSON.stringify(checks, null, 1));
  const failed = checks.filter((c) => !c.ok); console.log(`${checks.length - failed.length}/${checks.length} checks passed`); process.exit(failed.length ? 1 : 0);
})();
