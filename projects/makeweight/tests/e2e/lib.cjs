// Shared Playwright helpers: launch a phone, read live game state, act through real touch input.
const { chromium, devices } = require('playwright');

async function launch(deviceName = 'iPhone 13', { base = process.env.BASE || 'http://localhost:5173/', query = '', dsf = 1, reduced = false } = {}) {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const dev = devices[deviceName];
  const ctx = await browser.newContext({ ...dev, deviceScaleFactor: dsf, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => {
    const t = m.text();
    if ((m.type() === 'error' || m.type() === 'warning') && !/AudioContext|GPU stall|GL Driver|THREE\.Clock|PCFSoft/.test(t)) errors.push(`${m.type()}: ${t}`);
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  await page.goto(base + query);
  const cdp = await ctx.newCDPSession(page);
  return { browser, ctx, page, cdp, errors };
}

async function touch(cdp, type, x, y) {
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1, radiusX: 6, radiusY: 6, force: 1 }] });
}
async function tap(page, cdp, x, y) {
  await touch(cdp, 'touchStart', x, y);
  await page.waitForTimeout(40);
  await touch(cdp, 'touchEnd', x, y);
}
async function drag(page, cdp, x0, y0, x1, y1, steps = 10) {
  await touch(cdp, 'touchStart', x0, y0);
  for (let i = 1; i <= steps; i++) {
    await page.waitForTimeout(16);
    await touch(cdp, 'touchMove', x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps);
  }
  await page.waitForTimeout(40);
  await touch(cdp, 'touchEnd', x1, y1);
}

// Live state from the page.
async function snapshot(page) {
  return page.evaluate(() => {
    const g = window.__mw;
    const P = g.puzzle;
    if (!P) return { mode: g.mode };
    const figs = P.figs.map((f, e) => {
      const c = P.figScreen(e);
      return { e, id: P.lv.ents[e].id, x: c.x, y: c.y + (f.height ? 10 : 0) };
    });
    return { mode: g.mode, id: P.lv.id, busy: P.busy, solved: P.solved, at: P.state.at.slice(), pos: P.state.pos.slice(), figs, rects: P.nodeRects(), story: !!g.story.active, moves: P.moves };
  });
}

// Screen point for a node: the middle of its drop rect, nudged toward the floor.
function nodePoint(snap, n) {
  const r = snap.rects.find((q) => q.n === n);
  return { x: (r.x0 + r.x1) / 2, y: r.y0 + (r.y1 - r.y0) * 0.55 };
}

async function waitIdle(page, ms = 8000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const s = await page.evaluate(() => { const P = window.__mw.puzzle; return P ? { busy: P.busy, anim: P.figs.some((f) => f.anim) } : { busy: 0, anim: false }; });
    if (!s.busy && !s.anim) return;
    await page.waitForTimeout(60);
  }
}

module.exports = { launch, tap, drag, touch, snapshot, nodePoint, waitIdle };
