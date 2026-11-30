// Budget checks: payload, first playable frame on throttled 4G with a slowed CPU, and per-scene
// render cost (draw calls, triangles) as a device-independent proxy for frame time.
//   node tests/e2e/budgets.cjs [url] [distDir]
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const url = process.argv[2] || 'http://localhost:4173/';
const dist = process.argv[3] || 'dist';
const BUDGET = { payloadMB: 15, firstFrameS: 5, calls: 260, triangles: 300000 };
const fails = [];
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) fails.push(msg); };

function walk(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])); }

(async () => {
  // 1. payload
  const files = walk(dist);
  const raw = files.reduce((n, f) => n + fs.statSync(f).size, 0);
  const gz = files.reduce((n, f) => n + zlib.gzipSync(fs.readFileSync(f)).length, 0);
  check(raw / 1e6 < BUDGET.payloadMB, `payload ${(raw / 1e6).toFixed(2)} MB raw, ${(gz / 1e3).toFixed(0)} KB gzipped (budget ${BUDGET.payloadMB} MB)`);

  const { LEVELS } = await import(path.resolve(__dirname, '../../src/content/levels.js'));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

  // 2. first playable frame: the title menu is interactive and the first 3D frame is drawn.
  //    Measured on "Slow 4G" (1.6 Mbps, 150 ms RTT) and "4G" (9 Mbps, 60 ms), both with a 4x slower CPU.
  for (const [name, mbps, lat] of [['Slow 4G', 1.6, 150], ['4G', 9, 60]]) {
    const ctx = await browser.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: lat, downloadThroughput: (mbps * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.goto(url, { waitUntil: 'commit' });
    await page.waitForFunction(() => performance.getEntriesByName('first-frame').length && document.querySelector('.title-screen [data-a=play]'), null, { timeout: 60000 });
    const s = await page.evaluate(() => performance.getEntriesByName('first-frame')[0].startTime / 1000);
    check(s < BUDGET.firstFrameS, `first playable frame ${s.toFixed(2)} s on ${name} (${mbps} Mbps, ${lat} ms RTT) with 4x CPU throttle (budget ${BUDGET.firstFrameS} s)`);
    await ctx.close();
  }

  // 3. render cost per scene + frame timing (headless software GL: timings are indicative only)
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
  let worst = { calls: 0, triangles: 0 };
  const rows = [];
  for (const l of LEVELS) {
    const page = await ctx.newPage();
    await page.goto(`${url}?level=${l.id}&story=0`);
    await page.waitForFunction(() => window.__game?.mode === 'play', null, { timeout: 30000 });
    await page.waitForTimeout(800);
    const st = await page.evaluate(async () => {
      const G = window.__game;
      const times = [];
      let last = performance.now();
      await new Promise((res) => { let n = 0; const f = () => { const now = performance.now(); times.push(now - last); last = now; if (++n < 40) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
      times.sort((a, b) => a - b);
      return { ...G.stage.post.stats, p50: times[Math.floor(times.length / 2)], quality: G.stage.quality };
    });
    rows.push(`${l.id}: ${st.calls} calls, ${st.triangles} tris, ${st.geometries} geometries, frame p50 ${st.p50.toFixed(0)} ms (software GL, quality ${st.quality})`);
    if (st.calls > worst.calls) worst.calls = st.calls;
    if (st.triangles > worst.triangles) worst.triangles = st.triangles;
    await page.close();
  }
  console.log(rows.join('\n'));
  check(worst.calls <= BUDGET.calls, `worst scene draw calls ${worst.calls} incl. shadow pass (budget ${BUDGET.calls})`);
  check(worst.triangles <= BUDGET.triangles, `worst scene triangles ${worst.triangles} incl. shadow pass (budget ${BUDGET.triangles})`);
  await browser.close();
  process.exit(fails.length ? 1 : 0);
})();
