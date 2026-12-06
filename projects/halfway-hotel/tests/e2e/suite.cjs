// E2E suite: menus & settings, save/resume, hints, budgets (payload, first frame on throttled 4G,
// draw calls), HDR sanity, tap precision on every room, screenshots of every case at each tier.
//   node tests/e2e/suite.cjs [--device "Pixel 7"] [--url http://localhost:4173] [--shots dir]
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const DEVICE = arg('device', 'iPhone 13'), URL = arg('url', 'http://localhost:4173'), SHOTS = arg('shots', null);
const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok, info }); console.log(`${ok ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const SAVE_ALL = JSON.stringify({ caseIdx: 5, solved: ['cake', 'lens', 'bell', 'fuse', 'key', 'guestbook'], progress: null, finished: true,
  settings: { sound: false, music: 0.7, sfx: 0.9, caption: 'm', reduced: false, hand: 'right', quality: 'auto' } });

async function newPage(browser, opts = {}) {
  const ctx = await browser.newContext({ ...devices[DEVICE] });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  page.on('pageerror', (e) => page.errors.push(String(e)));
  if (opts.save) await ctx.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('halfway-hotel-v1', s); sessionStorage.setItem('seeded', 1); } }, opts.save);
  return page;
}
const tapEl = async (page, sel) => { await page.locator(sel).first().evaluate(e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(80); const bb = await page.locator(sel).first().boundingBox(); await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.waitForTimeout(120); };
async function skipDialogue(page) {
  for (let i = 0; i < 60; i++) {
    if (await page.isVisible('#dialogue')) { await tapEl(page, '#dialogue'); continue; }
    if (await page.isVisible('#screen .case-card')) { await page.touchscreen.tap(195, 300); await page.waitForTimeout(200); continue; }
    break;
  }
}
async function openCase(page, n) {
  await tapEl(page, '[data-a="cases"]');
  await tapEl(page, `[data-i="${n}"]`);
  await page.waitForTimeout(300);
  await skipDialogue(page);
  await page.waitForTimeout(900);
}

(async () => {
  const browser = await chromium.launch();
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${DEVICE.replace(/ /g, '')}-${name}.png`) }); };

  // ── payload
  const dist = path.join(__dirname, '../../dist');
  let bytes = 0; const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); const s = fs.statSync(p); if (s.isDirectory()) walk(p); else bytes += s.size; } };
  walk(dist);
  check('payload < 15 MB', bytes < 15e6, `${(bytes / 1024).toFixed(0)} KB uncompressed`);

  // ── first playable frame on throttled 4G + 4x CPU
  {
    const page = await newPage(browser);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 170, downloadThroughput: 9e6 / 8, uploadThroughput: 1.5e6 / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const t0 = Date.now();
    await page.goto(URL + '/?dpr=1');
    await page.waitForFunction(() => window.__hh && window.__hh.ready && window.__hh.frames > 1, null, { timeout: 30000 });
    const ms = Date.now() - t0;
    check('first playable frame < 5 s (4G, 4× CPU)', ms < 5000, `${ms} ms`);
    await page.context().close();
  }

  // ── menus, settings, save/resume
  {
    const page = await newPage(browser);
    await page.goto(URL + '/?fast&dpr=1');
    await page.waitForFunction(() => window.__hh && window.__hh.ready);
    await shot(page, 'title');
    await tapEl(page, '[data-a="settings"]');
    await shot(page, 'settings');
    await tapEl(page, '[data-k="hand"] [data-v="left"]');
    check('handedness mirrors the HUD', await page.evaluate(() => document.body.classList.contains('left') && getComputedStyle(document.querySelector('#hud')).flexDirection === 'row-reverse'));
    await tapEl(page, '[data-k="caption"] [data-v="xl"]');
    check('caption size applies', await page.evaluate(() => document.body.classList.contains('cap-xl')));
    await tapEl(page, '[data-k="reduced"] [data-v="true"]');
    check('reduced motion applies', await page.evaluate(() => document.body.classList.contains('reduced')));
    await tapEl(page, '[data-k="sound"] [data-v="false"]');
    check('sound off saves', await page.evaluate(() => JSON.parse(localStorage.getItem('halfway-hotel-v1')).settings.sound === false));
    await tapEl(page, '[data-k="quality"] [data-v="low"]');
    check('graphics quality switches', await page.evaluate(() => window.__hh.stage.quality === 'low'));
    await tapEl(page, '[data-k="hand"] [data-v="right"]'); await tapEl(page, '[data-k="caption"] [data-v="m"]'); await tapEl(page, '[data-k="reduced"] [data-v="false"]'); await tapEl(page, '[data-k="quality"] [data-v="auto"]');
    await tapEl(page, '[data-back]');
    await tapEl(page, '[data-a="credits"]');
    check('credits screen', await page.isVisible('text=Starring'));
    await tapEl(page, '[data-back]');
    // start, find one clue, reload, resume
    await tapEl(page, '[data-a="new"]');
    await skipDialogue(page);
    await page.waitForTimeout(800);
    const g = await page.evaluate(() => window.__hh.markers().find((m) => m.kind.includes('glint')));
    await page.touchscreen.tap(g.x, g.y); await page.waitForTimeout(400);
    await skipDialogue(page);
    await page.waitForTimeout(500);
    // hint panel during investigation
    await tapEl(page, '#btn-hint');
    check('investigation help lists rooms', await page.isVisible('#screen .hints'));
    await tapEl(page, '[data-back]');
    await page.reload();
    await page.waitForFunction(() => window.__hh && window.__hh.ready);
    check('Continue offered after reload', await page.isVisible('[data-a="continue"]'));
    await tapEl(page, '[data-a="continue"]');
    await page.waitForTimeout(600);
    check('resume keeps found evidence', await page.evaluate(() => window.__hh.S.found.size === 1 && window.__hh.S.phase === 'investigate'));
    await tapEl(page, '#btn-menu');
    check('pause menu', await page.isVisible('text=Paused'));
    await tapEl(page, '[data-a="rules"]');
    await shot(page, 'how-to-play');
    check('how to play', await page.isVisible('text=Liars'));
    check('no console errors (menus)', page.errors.length === 0, page.errors.join(' | '));
    await page.context().close();
  }

  // ── every case: screenshot at both tiers, draw calls, HDR scan; tap precision + hints in case 2
  {
    const page = await newPage(browser, { save: SAVE_ALL });
    await page.goto(URL + '/?fast&dpr=2');
    await page.waitForFunction(() => window.__hh && window.__hh.ready);
    let worst = { calls: 0, tris: 0 };
    for (let n = 0; n < 6; n++) {
      for (const q of ['high', 'low']) {
        await page.evaluate((q) => { const d = window.__hh.data; d.settings.quality = q; localStorage.setItem('halfway-hotel-v1', JSON.stringify(d)); }, q);
        await page.reload(); await page.waitForFunction(() => window.__hh && window.__hh.ready);
        await openCase(page, n);
        await page.waitForTimeout(700);
        const info = await page.evaluate(() => window.__hh.stage.info());
        if (info.calls > worst.calls) worst = info;
        await shot(page, `case${n + 1}-${q}`);
        if (q === 'high') {
          const hdr = await page.evaluate(() => window.__hh.hdrScan());
          check(`HDR scan case ${n + 1}`, hdr.bad === 0 && hdr.max <= 1.0001, `max ${hdr.max.toFixed(3)}, bad ${hdr.bad}`);
        }
      }
    }
    check('draw calls per frame < 250', worst.calls < 250, `worst ${worst.calls} calls, ${worst.tris} tris`);

    // tap precision: case 2 uses all nine rooms. Get to deduction by examining every glint.
    await page.reload(); await page.waitForFunction(() => window.__hh && window.__hh.ready);
    await openCase(page, 1);
    for (let i = 0; i < 20; i++) {
      const vp = page.viewportSize();
      const g = await page.evaluate(() => window.__hh.markers().find((m) => m.kind.includes('glint')));
      if (!g) break;
      if (g.x < 0 || g.y < 0 || g.x > vp.width || g.y > vp.height) { await tapEl(page, '#btn-back').catch(() => {}); await page.waitForTimeout(800); continue; }
      await page.touchscreen.tap(g.x, g.y); await page.waitForTimeout(400); await skipDialogue(page); await page.waitForTimeout(700);
    }
    await skipDialogue(page);
    await page.waitForTimeout(800);
    check('reached deduction', await page.evaluate(() => window.__hh.S.phase === 'deduce'));
    const rooms = ['lodge', 'lobby', 'kitchen', 'library', 'music', 'blue', 'observatory', 'suite', 'attic'];
    let taps = 0, hits = 0, misses = [];
    for (const r of rooms) {
      const box = await page.evaluate((r) => window.__hh.roomBox(r), r);
      const pts = [[0.5, 0.5], [0.18, 0.22], [0.82, 0.22], [0.18, 0.8], [0.82, 0.8], [0.6, 0.85]];
      for (const [fx, fy] of pts) {
        const x = box.x0 + (box.x1 - box.x0) * fx, y = box.y0 + (box.y1 - box.y0) * fy;
        if (y > (await page.evaluate(() => document.querySelector('#ledger').getBoundingClientRect().top)) - 4) continue; // under the ledger
        taps++;
        await page.touchscreen.tap(x, y); await page.waitForTimeout(250);
        const title = await page.evaluate(() => { const t = document.querySelector('#ring .rtitle'); return t ? t.textContent : null; });
        const want = await page.evaluate((r) => window.__hh.roomName(r), r);
        if (title && title.includes(want)) hits++; else misses.push(`${r}@${fx},${fy}→${title}`);
        if (await page.isVisible('#ring')) { await page.waitForTimeout(400); await page.touchscreen.tap(5, 380); await page.waitForTimeout(200); }
      }
    }
    check('tap precision: every room tap opens that room', hits === taps && taps >= 40, `${hits}/${taps}${misses.length ? ' misses: ' + misses.slice(0, 5).join('; ') : ''}`);
    // ground floor must not be under the ledger
    const lodge = await page.evaluate(() => window.__hh.roomBox('lodge'));
    const ledgerTop = await page.evaluate(() => document.querySelector('#ledger').getBoundingClientRect().top);
    check('ground floor clear of the open ledger', lodge.y1 - (lodge.y1 - lodge.y0) * 0.3 < ledgerTop, `room bottom ${lodge.y1.toFixed(0)}, ledger top ${ledgerTop.toFixed(0)}`);
    // hints: tier 3 places someone correctly
    await tapEl(page, '#btn-hint'); await tapEl(page, '[data-more]'); await tapEl(page, '[data-more]'); await tapEl(page, '[data-more]');
    await shot(page, 'hints');
    await tapEl(page, '[data-show]');
    await page.waitForTimeout(600);
    check('tier-3 hint places a suspect correctly', await page.evaluate(() => { const S = window.__hh.S; return Object.keys(S.placed).length === 1 && Object.entries(S.placed).every(([g, r]) => S.c.truth[g] === r); }));
    // a wrong placement shows ✗, clear empties
    const ringPick = async (room, who) => { const b = await page.evaluate((r) => window.__hh.roomBox(r), room); await page.touchscreen.tap((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2); await page.waitForTimeout(450); await tapEl(page, `#ring .rb[data-g="${who}"]`); await page.waitForTimeout(500); };
    await ringPick('suite', 'brunhilde');
    await shot(page, 'deduce-wrong');
    check('a wrong placement shows ✗', await page.evaluate(() => document.querySelectorAll('#ledger-list li.bad').length > 0));
    await tapEl(page, '#btn-clear');
    check('clear empties the board', await page.evaluate(() => Object.keys(window.__hh.S.placed).length === 0));
    check('no console errors (cases)', page.errors.length === 0, page.errors.join(' | '));
    await page.context().close();
  }
  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${DEVICE}: ${results.length - failed.length}/${results.length} passed`);
  fs.writeFileSync(path.join(__dirname, `results-${DEVICE.replace(/ /g, '')}.json`), JSON.stringify(results, null, 1));
  process.exit(failed.length ? 1 : 0);
})();
