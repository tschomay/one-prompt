// Automated playthrough bot. Plays the whole game from the title screen to the credits using
// only real touch input (CDP touch events): taps on tiles/characters, touch-drags on the sun dial,
// taps to advance captions. It reads the game state through window.__game to *decide* what to do
// (re-solving with the same BFS the hint system uses), but every *action* goes through input.
//
//   node tests/e2e/playthrough.cjs [url] [--device "Pixel 7"] [--shots dir] [--from 1-1]
const { chromium, devices } = require('playwright');
const path = require('path');
const fs = require('fs');

const args = process.argv.slice(2);
const url = args.find((a) => a.startsWith('http')) || 'http://localhost:4173/';
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const deviceName = opt('device', 'iPhone 13');
const shots = opt('shots', 'test-results/playthrough');
const from = opt('from', null);
fs.mkdirSync(shots, { recursive: true });

const IGNORE = [/GL Driver Message/, /GPU stall/, /WebGL: INVALID/i, /swiftshader/i, /Automatic fallback to software WebGL/i];

(async () => {
  const logic = await import(path.resolve(__dirname, '../../src/logic/solver.js'));
  const lvl = await import(path.resolve(__dirname, '../../src/logic/level.js'));
  const rules = await import(path.resolve(__dirname, '../../src/logic/rules.js'));
  // Level definitions come from the running page (never from src), so the bot always solves the
  // exact build it is playing.
  const parsed = new Map();

  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ ...devices[deviceName], deviceScaleFactor: 1 });
  if (args.includes('--fast')) {
    // Reduced motion + low quality: instant captions, quicker transitions. Same input path.
    await ctx.addInitScript(() => {
      try { localStorage.setItem('sun-who-kept-a-shadow.v1', JSON.stringify({ settings: { reducedMotion: true, quality: 'low', sound: false } })); } catch {}
    });
  }
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  const errors = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !IGNORE.some((r) => r.test(m.text()))) errors.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const tap = async (x, y) => { await touch('touchStart', x, y); await page.waitForTimeout(40); await touch('touchEnd', x, y); };
  const drag = async (x0, y0, x1, y1, steps = 18) => {
    await touch('touchStart', x0, y0);
    for (let i = 1; i <= steps; i++) { await touch('touchMove', x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps); await page.waitForTimeout(16); }
    await page.waitForTimeout(60);
    await touch('touchEnd', x1, y1);
  };
  const snap = async (name) => page.screenshot({ path: path.join(shots, name + '.png') });
  const g = (fn, arg) => page.evaluate(fn, arg);
  const vp = page.viewportSize();

  const status = () => g(() => {
    const G = window.__game;
    const p = G.puzzle;
    return {
      mode: G.mode, caption: !!G.ui.captionEl, card: !!document.querySelector('.chapter-card-overlay'),
      credits: !!document.querySelector('.credits'), dotEnd: !!document.querySelector('.dot-end'), title: !!document.querySelector('.title-screen'),
      level: p?.L.id || null, state: p ? p.state : null, busy: p ? p.busy || p.dragging : false, locked: p?.locked, won: p?.won,
    };
  });

  const t0 = Date.now();
  await page.goto(from ? `${url}?level=${from}` : url);
  await page.waitForSelector('.title-screen, .hud', { timeout: 20000 });
  await page.waitForTimeout(1500);
  if (!from) {
    await snap('00-title');
    await page.locator('.title-screen [data-a=play]').tap();
  }

  const solved = new Set();
  const shotDone = new Set();
  let guard = 0;
  let lastLevel = null;
  let stuck = 0;
  while (guard++ < 4000) {
    const s = await status();
    if (s.dotEnd) { await snap('99-the-end'); break; }
    if (s.credits) { await snap('98-credits'); await tap(vp.width / 2, vp.height / 2); await page.waitForTimeout(300); await tap(vp.width / 2, vp.height / 2); await page.waitForTimeout(800); continue; }
    if (s.card) { await snap(`card-${s.level || 'x'}`); await tap(vp.width / 2, vp.height / 2); await page.waitForTimeout(600); continue; }
    if (s.mode === 'sunrise') {
      const dial = await page.locator('.dial').boundingBox();
      await drag(dial.x + 20, dial.y + dial.height / 2, dial.x + dial.width - 10, dial.y + dial.height / 2, 30);
      await page.waitForTimeout(1200);
      continue;
    }
    if (s.caption) {
      if (!shotDone.has('cap-' + s.level)) { shotDone.add('cap-' + s.level); await page.waitForTimeout(900); await snap(`dialogue-${s.level || 'end'}`); }
      await tap(vp.width / 2, vp.height * 0.45);
      await page.waitForTimeout(args.includes('--fast') ? 60 : 140);
      continue;
    }
    if (s.mode === 'play' && s.state && !s.busy && !s.locked && !s.won) {
      if (!parsed.has(s.level)) parsed.set(s.level, lvl.parseLevel(await g((id) => window.__game.levels.find((l) => l.id === id), s.level)));
      const L = parsed.get(s.level);
      if (s.level !== lastLevel) { lastLevel = s.level; await page.waitForTimeout(500); await snap(`level-${s.level}`); }
      const sol = logic.solve(L, s.state, { maxStates: 200000 });
      if (!sol) throw new Error(`no solution from live state in ${s.level}: ${JSON.stringify(s.state)}`);
      const a = sol.actions[0];
      const before = rules.stateKey(s.state);
      if (a.type === 'sun') {
        const r = await g((to) => {
          const G = window.__game;
          const el = G.ui.dialEl.getBoundingClientRect();
          const n = G.puzzle.n;
          const x = (k) => el.left + ((24 + (k / (n - 1)) * (360 - 48)) / 360) * el.width;
          return { x0: x(G.puzzle.state.sun), x1: x(to), y: el.top + el.height * 0.5 };
        }, a.to);
        await drag(r.x0, r.y, r.x1, r.y, 10 + Math.abs(a.to - s.state.sun) * 6);
      } else if (a.type === 'dot' || a.type === 'amb') {
        if (a.type === 'amb') {
          const p = await g(() => { const G = window.__game; return G.stage.worldToScreen(G.world.ambrose.root.position.clone().setY(0.45)); });
          await tap(p.x, p.y);
          await page.waitForTimeout(250);
        }
        const p = await g((i) => { const G = window.__game; return G.stage.worldToScreen(G.world.tileCenter(i, 0.02)); }, a.to);
        await tap(p.x, p.y);
      } else if (a.type === 'lean') {
        const p = await g(() => { const G = window.__game; return G.stage.worldToScreen(G.world.gloria.root.position.clone().setY(1.6)); });
        await tap(p.x, p.y);
      }
      // wait for the action to settle
      for (let w = 0; w < 80; w++) {
        await page.waitForTimeout(100);
        const t = await status();
        if (!t.busy && (t.mode !== 'play' || rules.stateKey(t.state || {}) !== before || t.caption)) break;
      }
      const after = await status();
      if (after.state && rules.stateKey(after.state) === before && after.mode === 'play' && !after.caption) {
        stuck++;
        if (stuck > 6) throw new Error(`action ${JSON.stringify(a)} had no effect in ${s.level}`);
      } else stuck = 0;
      if (after.won || after.mode !== 'play') solved.add(s.level);
      continue;
    }
    if (s.title && solved.size) break;
    await page.waitForTimeout(150);
  }
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  console.log(`device: ${deviceName}`);
  console.log(`levels solved via touch input: ${[...solved].join(' ')} (${solved.size})`);
  console.log(`wall time: ${secs}s`);
  console.log(errors.length ? `CONSOLE ERRORS (${errors.length}):\n` + errors.join('\n') : 'console: clean');
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
