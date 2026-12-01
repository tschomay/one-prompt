// Budgets: payload, first playable frame (title interactive + first 3D frame) under throttling,
// draw calls and triangles per board (device-independent, unlike fps in software GL).
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
(async () => {
  const base = process.env.BASE || 'http://localhost:4174/';
  const dist = process.env.DIST || 'dist';
  let bytes = 0;
  const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); const st = fs.statSync(p); if (st.isDirectory()) walk(p); else bytes += st.size; } };
  walk(dist);
  const rows = [`| Payload (dist/) | < 15 MB | **${(bytes / 1024 / 1024).toFixed(2)} MB** |`];
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [label, net] of [['4G (9 Mbps, 60 ms)', { latency: 60, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (2 * 1024 * 1024) / 8 }], ['Slow 4G (1.6 Mbps, 150 ms)', { latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (0.75 * 1024 * 1024) / 8 }]]) {
    const ctx = await browser.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, ...net });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const t0 = Date.now();
    await page.goto(base);
    await page.waitForFunction(() => window.__mw && window.__mw.puzzle && document.querySelector('button[data-a=new]') && window.__mw.stage.renderer.info.render.frame > 0, null, { timeout: 30000 });
    const ms = Date.now() - t0;
    rows.push(`| First playable frame, Pixel 7, 4× CPU throttle, ${label} | < 5 s | **${(ms / 1000).toFixed(2)} s** |`);
    await ctx.close();
  }
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(base + '?level=1-1&story=0&tier=high');
  await page.waitForTimeout(3000);
  let worst = { calls: 0, tris: 0 };
  const per = [];
  for (const id of ['1-1', '1-2', '1-3', '1-4', '2-1', '2-2', '2-3', '2-4', '3-1', '3-2', '3-3', '3-4', '4-1', '4-2', '4-3', '4-4', '5-1', '5-2', '5-3']) {
    const d = await page.evaluate(async (id) => { const g = window.__mw; g.loadBoard(id); g.mode = 'play'; await new Promise((r) => setTimeout(r, 300)); return g.stage.debugInfo(); }, id);
    per.push(`${id}: ${d.calls}/${(d.tris / 1000).toFixed(1)}k`);
    if (d.calls > worst.calls) worst = { ...d, id };
  }
  rows.push(`| Draw calls per frame, worst board (${worst.id}), High, incl. shadow pass | ≤ 260 | **${worst.calls}** |`);
  rows.push(`| Triangles per frame, worst board | ≤ 300k | **${(worst.tris / 1000).toFixed(1)}k** |`);
  await browser.close();
  console.log('| Budget | Target | Measured |\n|---|---|---|\n' + rows.join('\n'));
  console.log('per board (calls/tris): ' + per.join(' · '));
})();
