// Playtest harness: replay a list of player commands against the real game in a phone-sized
// browser, and print what a player would see after each one (captions, barks, toasts, hints, the
// sun's position, Dot's tile) plus a screenshot. All input is real touch input.
//
//   node tests/e2e/playtest.cjs --level 1-2 [--story 0|1] [--out dir] "cmd" "cmd" ...
//
// Commands:
//   shot NAME        screenshot → <out>/NAME.png
//   tap X Z          tap the tile at grid column X, row Z (row 0 is the far side)
//   sun K            drag the sun along the dial to hour K (0 dawn … 3 noon … 6 dusk)
//   swipe DX         one-finger horizontal drag of DX pixels across the middle of the screen
//   next             tap once (advances a caption, card, etc.)
//   story            tap through dialogue until the puzzle is playable
//   amb | gloria     tap Ambrose / Gloria
//   hint | more | show | close | undo | reset | menu
//   wait S           wait S seconds
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); if (i < 0) return d; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const level = opt('level', '1-1');
const story = opt('story', '1') !== '0';
const out = opt('out', 'test-results/playtest');
const url = opt('url', 'http://localhost:4173/');
const cmds = argv;
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const tap = async (x, y) => { await touch('touchStart', x, y); await page.waitForTimeout(40); await touch('touchEnd', x, y); await page.waitForTimeout(250); };
  const drag = async (x0, y, x1, steps = 24) => { await touch('touchStart', x0, y); for (let i = 1; i <= steps; i++) { await touch('touchMove', x0 + ((x1 - x0) * i) / steps, y); await page.waitForTimeout(20); } await touch('touchEnd', x1, y); await page.waitForTimeout(400); };
  const settle = async () => { for (let i = 0; i < 60; i++) { const b = await page.evaluate(() => !!window.__game?.puzzle?.busy); if (!b) break; await page.waitForTimeout(100); } await page.waitForTimeout(300); };
  const report = async (label) => {
    const r = await page.evaluate(() => {
      const G = window.__game;
      const p = G.puzzle;
      const txt = (sel) => [...document.querySelectorAll(sel)].map((e) => e.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean);
      const xz = (i) => (p ? [i % p.L.W, Math.floor(i / p.L.W)] : null);
      return {
        mode: G.mode, level: p?.L.id, sun: p?.state.sun, dot: p ? xz(p.state.dot) : null, ambrose: p && p.state.amb >= 0 ? xz(p.state.amb) : null,
        won: p?.won, undoable: p?.undoStack.length,
        caption: txt('.caption'), barks: txt('.bark'), toast: txt('.toast'), tutorial: txt('.tutorial'), modal: txt('.modal'), card: txt('.chapter-card-overlay'), banner: txt('.solved-banner'),
      };
    });
    console.log(`[${label}] ` + JSON.stringify(r));
  };
  await page.goto(`${url}?level=${level}${story ? '' : '&story=0'}`);
  await page.waitForFunction(() => window.__game && (window.__game.mode === 'play' || document.querySelector('.chapter-card-overlay, .caption')), null, { timeout: 30000 });
  await page.waitForTimeout(800);
  await report('start');
  for (const c of cmds) {
    const [k, a, b] = c.split(/\s+/);
    try {
      if (k === 'shot') { await page.screenshot({ path: path.join(out, (a || 'shot') + '.png') }); console.log(`[shot] ${path.join(out, (a || 'shot') + '.png')}`); continue; }
      if (k === 'wait') await page.waitForTimeout(+a * 1000);
      if (k === 'next') await tap(195, 380);
      if (k === 'story') { for (let i = 0; i < 120; i++) { const m = await page.evaluate(() => window.__game.mode); if (m === 'play') break; await tap(195, 380); } }
      if (k === 'tap') {
        const p = await page.evaluate(([x, z]) => { const G = window.__game; const L = G.puzzle.L; return G.stage.worldToScreen(G.world.tileCenter(z * L.W + x, 0.02)); }, [+a, +b]);
        await tap(p.x, p.y);
        await settle();
      }
      if (k === 'sun') {
        const r = await page.evaluate((to) => { const G = window.__game; const el = G.ui.dialEl.getBoundingClientRect(); const n = G.puzzle.n; const x = (s) => el.left + ((24 + (s / (n - 1)) * 312) / 360) * el.width; return { x0: x(G.puzzle.sVis), x1: x(to), y: el.top + el.height / 2 }; }, +a);
        await drag(r.x0, r.y, r.x1);
        await settle();
      }
      if (k === 'swipe') await drag(195, 420, 195 + +a);
      if (k === 'amb' || k === 'gloria') {
        const p = await page.evaluate((w) => { const G = window.__game; const o = w === 'amb' ? G.world.ambrose : G.world.gloria; return G.stage.worldToScreen(o.root.position.clone().setY(w === 'amb' ? 0.45 : 1.6)); }, k);
        await tap(p.x, p.y);
        await settle();
      }
      if (['hint', 'undo', 'reset', 'menu'].includes(k)) { await page.click(`.hud [data-a=${k}]`); await page.waitForTimeout(500); await settle(); }
      if (['more', 'show', 'close'].includes(k)) { await page.click(`.modal [data-a=${k}]`); await page.waitForTimeout(600); }
    } catch (e) { console.log(`[error] ${c}: ${e.message.split('\n')[0]}`); }
    await report(c);
  }
  if (errs.length) console.log('[page errors] ' + errs.join(' | '));
  await browser.close();
})();
