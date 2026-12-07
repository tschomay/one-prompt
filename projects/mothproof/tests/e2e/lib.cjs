// Shared e2e driver: phone emulation, console watching, and a bot that plays through the real touch/click input path.
const { chromium, devices } = require('playwright');
const URL = process.env.URL || 'http://localhost:4173/';
async function launch(deviceName, { fresh = true, q = 'medium', init } = {}) {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ ...devices[deviceName] });
  const page = await ctx.newPage(); const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));
  if (init) await page.addInitScript(init);
  const t0 = Date.now();
  await page.goto(URL + `?dpr=1&q=${q}`); await page.waitForFunction(() => window.__firstFrame, null, { timeout: 30000 });
  return { browser, ctx, page, errors, loadMs: Date.now() - t0 };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function tapEl(page, sel) { const el = await page.$(sel); if (!el) throw new Error('missing ' + sel); await el.evaluate((e) => e.scrollIntoView({ block: 'center' })); await sleep(60); const b = await el.boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); }
async function tapTile(page, c, r) { const p = await page.evaluate(([c, r]) => window.__game.scene.tileScreen(c, r, 0.25), [c, r]); await page.touchscreen.tap(p.x, p.y); }
async function dialogs(page, { real = false } = {}) {
  for (let i = 0; i < 80; i++) {
    if (!(await page.$('#dialog'))) return;
    if (real) { const b = await page.$eval('.sheet', (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + 40]; }); await page.touchscreen.tap(b[0], b[1]); await sleep(120); await page.touchscreen.tap(b[0], b[1]); await sleep(120); }
    else { await tapEl(page, '#dSkip').catch(() => {}); await sleep(150); }
  }
}
const phase = (page) => page.evaluate(() => ({ phase: window.__game.s?.phase, wave: window.__game.s?.wave, holes: window.__game.s?.holes, thread: window.__game.s?.thread, result: !!document.querySelector('#result .card'), finale: !!window.__game.finaleOn, dialog: !!document.querySelector('#dialog'), id: window.__game.level?.id }));

async function executePlan(page, plan) {
  for (const d of plan.sell) { await tapTile(page, d.c, d.r); await sleep(60); await tapEl(page, '#iSell'); await sleep(60); }
  for (const d of plan.build) {
    await tapEl(page, `[data-tool=${d.type}]`); await sleep(40); await tapTile(page, d.c, d.r); await sleep(60);
    const lvl = d.lvl || 1;
    if (lvl > 1) { await tapEl(page, `[data-tool=${d.type}]`); await sleep(30); for (let k = 1; k < lvl; k++) { await tapTile(page, d.c, d.r); await sleep(50); await tapEl(page, '#iUp'); await sleep(60); } }
    else { await tapEl(page, `[data-tool=${d.type}]`).catch(() => {}); }
  }
  // disarm any tool
  await page.evaluate(() => { window.__game.armed = null; window.__game.renderTray(); window.__game.hideInfo(); });
}

// Plays the night currently on screen to a result. Returns { won, attempts, holes }.
async function playNight(page, { speed = 30, log = () => {} } = {}) {
  let attempts = 0, planBump = 0, losses = 0;
  for (let guard = 0; guard < 400; guard++) {
    const s = await phase(page);
    if (s.finale) return { won: true, attempts, holes: s.holes, finale: true };
    if (s.dialog) { await dialogs(page); continue; }
    if (s.result) {
      const win = await page.evaluate(() => !!document.querySelector('#rNext, #rMap') && !document.querySelector('#rRe'));
      if (win) return { won: true, attempts, holes: s.holes };
      losses++; attempts++;
      if (losses % 3 === 0) { await tapEl(page, '#rRes'); planBump = 0; } else { await tapEl(page, '#rRe'); planBump++; }
      await sleep(300); continue;
    }
    if (s.phase === 'plan') {
      const plan = await page.evaluate((b) => { window.__game.computePlan(b); const g = window.__game.ghostPlan; return { sell: g.sell.map(({ c, r }) => ({ c, r })), build: g.build, wins: g.wins }; }, planBump);
      await executePlan(page, plan);
      await tapEl(page, '#bGo'); await sleep(200);
      await page.evaluate((v) => { window.__game.speed = v; }, speed);
      continue;
    }
    if (s.phase === 'night') { await sleep(400); continue; }
    if (s.phase === 'won') { await sleep(300); continue; }
    await sleep(200);
  }
  return { won: false, attempts };
}
module.exports = { launch, sleep, tapEl, tapTile, dialogs, phase, executePlan, playNight, URL };
