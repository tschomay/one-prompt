// Fathom e2e: drives the FROZEN production build (dist/) in real Chromium on a phone profile, with real touch events.
//   node tests/e2e/suite.cjs "iPhone 13"      [--only=name] [--quick] [--shots]
// The long tests have the skilled bot (src/logic/bots.js) steer by CDP touch drags, tap the upgrade cards, and clear
// the depth screens, exactly as a person's thumb would. Nothing in the page is mocked.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const L = require('./lib.cjs');

const DEVICE = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'iPhone 13';
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7);
const QUICK = process.argv.includes('--quick');
const ROOT = path.resolve(__dirname, '../..');
const SHOTS = path.join(__dirname, 'shots', DEVICE.replace(/\W+/g, '-').toLowerCase());
fs.mkdirSync(SHOTS, { recursive: true });

const results = []; const tests = [];
const test = (name, fn, long = false) => tests.push({ name, fn, long });
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const note = {}; // numbers worth reporting

let URL_BASE, srv, browser;
const q = (extra = '') => `${URL_BASE}?gfx=low${extra}`;

async function fresh(opts = {}) {
  const h = await L.openPage(browser, DEVICE, opts);
  h.page.setDefaultTimeout(9000);
  await h.page.goto(opts.url || q(opts.query || ''), { waitUntil: 'load' });
  await h.page.waitForFunction(() => window.__fathom && window.__fathom.state().calls > 0, null, { timeout: 15000 });
  return h;
}
const rect = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom, vis: cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0, vw: innerWidth, vh: innerHeight }; }, sel);
const shot = async (h, name) => { const buf = await h.page.screenshot({ path: path.join(SHOTS, name + '.png') }); return buf; };
const noErrors = (h, label) => { const bad = h.logs.filter((l) => !['log', 'info', 'debug'].includes(l.type) && !(l.type === 'warning' && /GPU|WebGL.*(performance|ReadPixels)/i.test(l.text))); ok(!bad.length, `${label}: console problems: ${JSON.stringify(bad.slice(0, 3))}`); };

/** the skilled bot, but with a thumb: poll the page for a steering vector, drag, tap cards, tap through depth screens */
async function playBot(h, { until, maxMs = 120000, anchor, onCard } = {}) {
  const { page, cdp } = h; const vp = page.viewportSize();
  const th = L.thumb(cdp, page, anchor || { x: vp.width / 2, y: vp.height * 0.74 });
  const t0 = Date.now(); const info = { cards: 0, deaths: 0, cleared: [], ms: 0 };
  try {
    for (;;) {
      if (Date.now() - t0 > maxMs) { info.timeout = true; break; }
      const s = await page.evaluate(() => { const f = window.__fathom; return { st: f.state(), v: f.botVec(), pick: f.botPick() }; });
      const st = s.st;
      if (until && until(st, info)) break;
      if (st.mode === 'play' && st.ui === 'offer') { await th.up(); await sleep(480); await page.tap(`.card >> nth=${Math.max(0, s.pick)}`); info.cards++; if (onCard) await onCard(st); continue; }
      if (st.mode === 'play' && !st.paused) {
        const m = Math.hypot(s.v.x, s.v.y); if (m < 0.12) await th.up(); else await th.to(s.v.x, s.v.y);
        await sleep(25); continue;
      }
      await th.up();
      if (st.mode === 'clear') { info.cleared.push(st.depth); await page.tap('#c-next'); await sleep(450); continue; }
      if (st.mode === 'dead') { info.deaths++; await page.tap('#d-retry'); await sleep(450); continue; }
      if (st.mode === 'ending') break;
      await sleep(150);
    }
  } finally { await th.up(); }
  info.ms = Date.now() - t0; return info;
}

// ───────────────────────── tests ─────────────────────────

test('boot: first frame, payload, clean console', async () => {
  const h = await L.openPage(browser, DEVICE); const t0 = Date.now();
  await h.page.goto(q(), { waitUntil: 'load' });
  await h.page.waitForFunction(() => window.__fathom && window.__fathom.state().calls > 0, null, { timeout: 15000 });
  const ms = Date.now() - t0; note.firstFrameMs = ms; ok(ms < 5000, `first frame took ${ms} ms (budget 5000)`);
  await sleep(500);
  note.payloadKB = Math.round(h.bytes.n / 1024); ok(h.bytes.n < 15 * 1024 * 1024, `payload ${note.payloadKB} KB over 15 MB`);
  const s = await L.state(h.page); ok(s.mode === 'title', 'boots to title'); ok(/swiftshader|angle|mali|adreno|apple|nvidia|intel|amd/i.test(s.gpu), 'a GPU renderer is reported: ' + s.gpu);
  const buf = await shot(h, '01-title'); const px = await L.pixelStats(h.page, buf);
  ok(px.mean > 0.04 && px.mean < 0.85, `title luminance ${px.mean.toFixed(2)}`); ok(px.nan === 0, 'no NaN-magenta pixels'); ok(px.white < 0.1, `title blown out ${px.white.toFixed(2)}`); ok(px.colors > 40, 'title has colour variety');
  noErrors(h, 'boot'); await h.ctx.close();
});

test('title: thumb-sized buttons in the lower two thirds', async () => {
  const h = await fresh();
  for (const [sel, minH] of [['#t-play', 60], ['#t-map', 56], ['#t-set', 56]]) {
    const r = await rect(h.page, sel); ok(r && r.vis, sel + ' visible'); ok(r.h >= minH, `${sel} is ${r.h}px tall (min ${minH})`); ok(r.y >= r.vh * 0.5, `${sel} top at ${Math.round(r.y / r.vh * 100)}% of the screen`); ok(r.b <= r.vh && r.x >= 0 && r.r <= r.vw, sel + ' on screen');
  }
  await h.ctx.close();
});

test('play: HUD, pause button on the thumb side, real touch steers', async () => {
  const h = await fresh(); const { page, cdp } = h; const vp = page.viewportSize();
  await page.tap('#t-play'); await sleep(400);
  let s = await L.state(page); ok(s.mode === 'play', 'tap Play starts a dive');
  const pb = await rect(page, '#pausebtn'); ok(pb.w >= 56 && pb.h >= 56, `pause button ${pb.w}×${pb.h}`); ok(pb.vw - pb.r <= 24 && pb.y < 80, 'pause sits in the top-right corner by default');
  for (const sel of ['#pips', '#xp', '#prog']) ok((await rect(page, sel)).vis, sel + ' visible');
  const th = L.thumb(cdp, page, { x: vp.width / 2, y: vp.height * 0.7 });
  const x0 = (await L.state(page)).x; await th.to(1, 0); await sleep(1300);
  ok(await page.evaluate(() => document.querySelector('#stick').classList.contains('on')), 'the floating stick shows under the thumb');
  const x1 = (await L.state(page)).x; await th.up();
  ok(x1 - x0 > 2, `dragging right moved Plink ${ (x1 - x0).toFixed(1) } units`);
  const y0 = (await L.state(page)).y; await th.to(0, 1); await sleep(1000); const y1 = (await L.state(page)).y; await th.up();
  ok(y1 - y0 > 1.5, `dragging down moved Plink ${(y1 - y0).toFixed(1)} units (screen-down is +y)`);
  await sleep(700); const still = await page.evaluate(() => window.__fathom.sim.p.still); ok(still, 'lifting the thumb makes Plink hold still');
  await shot(h, '02-play'); noErrors(h, 'play'); await h.ctx.close();
});

test('tap priority: dragging starts anywhere, pause button never steers', async () => {
  const h = await fresh(); const { page, cdp } = h; const vp = page.viewportSize();
  await page.tap('#t-play'); await sleep(300);
  const th = L.thumb(cdp, page, { x: vp.width / 2, y: 150 }); // up in the HUD strip, but not on a button
  const x0 = (await L.state(page)).x; await th.to(-1, 0); await sleep(900); const x1 = (await L.state(page)).x; await th.up();
  ok(x0 - x1 > 1.5, `a drag begun over the HUD still steers (${(x0 - x1).toFixed(1)})`);
  await page.tap('#pausebtn'); await sleep(300); const s = await L.state(page); ok(s.paused, 'pause button pauses');
  ok(!(await page.evaluate(() => document.querySelector('#stick').classList.contains('on'))), 'tapping pause does not start the stick');
  await h.ctx.close();
});

test('pause, settings round-trip, resume; auto-pause on hide', async () => {
  const h = await fresh(); const { page } = h;
  await page.tap('#t-play'); await sleep(500);
  await page.tap('#pausebtn'); await sleep(300);
  const t0 = (await L.state(page)).t; await sleep(900); const t1 = (await L.state(page)).t; ok(Math.abs(t1 - t0) < 0.05, 'the sim is frozen while paused');
  for (const sel of ['#p-resume', '#p-restart', '#p-set', '#p-leave']) { const r = await rect(page, sel); ok(r.vis && r.h >= 56, `${sel} visible and thumb-sized (${r.h})`); ok(r.y > r.vh * 0.4, sel + ' in the lower part'); }
  await shot(h, '03-pause');
  await page.tap('#p-set'); await sleep(250); ok((await L.state(page)).ui === 'settings', 'settings opens from pause');
  await shot(h, '04-settings'); await page.tap('#s-back'); await sleep(250); ok((await L.state(page)).ui === 'pause', 'back returns to pause');
  await page.tap('#p-resume'); await sleep(700); const s = await L.state(page); ok(!s.paused && s.t > t1, 'resume continues the dive');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await sleep(250); ok((await L.state(page)).paused, 'hiding the page pauses the game');
  await h.ctx.close();
});

test('upgrade offer: three cards in the lower two thirds, tap guard, Surprise me', async () => {
  const h = await fresh(); const { page } = h;
  await page.tap('#t-play'); await sleep(300);
  await page.evaluate(() => __fathom.skipTo(60, false));
  // click the instant the cards appear, inside the page, so the guard window is what is being tested
  const early = await page.evaluate(() => new Promise((res) => { const t = () => { if (__fathom.ui.current === 'offer') { document.querySelectorAll('.card')[1].click(); res(__fathom.ui.current); } else requestAnimationFrame(t); }; t(); }));
  await sleep(500);
  let s = await L.state(page); ok(early === 'offer', 'offer appeared'); ok(s.ui === 'offer' && s.offer && s.offer.length === 3, 'a level-up offers three cards');
  const cards = await page.evaluate(() => [...document.querySelectorAll('.card')].map((c) => { const r = c.getBoundingClientRect(); return { y: r.y, h: r.height, w: r.width, vh: innerHeight }; }));
  ok(cards.length === 3, '3 cards'); for (const c of cards) { ok(c.h >= 72, `card ${c.h}px tall`); ok(c.y >= c.vh * 0.3, `card top at ${Math.round(c.y / c.vh * 100)}%`); }
  const sr = await rect(page, '#o-surprise'); ok(sr.vis && sr.h >= 56 && sr.b <= sr.vh, 'Surprise me is reachable');
  await shot(h, '05-offer');
  ok(s.ui === 'offer', 'a tap in the first instant is ignored (no accidental pick)');
  const want = s.offer[1]; await page.tap('.card >> nth=1'); await sleep(300);
  const after = await page.evaluate(() => ({ offer: __fathom.sim.offer, build: { ...__fathom.sim.build } })); ok(!after.offer && after.build[want] === 1, `picked ${want}`);
  await page.evaluate(() => __fathom.skipTo(120, false)); await sleep(400);
  if ((await L.state(page)).ui === 'offer') { await sleep(500); await page.tap('#o-surprise'); await sleep(300); ok(!(await L.state(page)).offer, 'Surprise me picks for you'); }
  noErrors(h, 'offer'); await h.ctx.close();
});

test('death, the three help tiers, boost, and no softlock', async () => {
  const h = await fresh(); const { page } = h;
  await page.evaluate(() => __fathom.dive(2)); await sleep(400);
  const die = async () => { await page.evaluate(() => __fathom.force('dead')); await sleep(1900); };
  const vis = async (sel) => { const r = await rect(page, sel); return !!(r && r.vis); };
  await die(); ok((await L.state(page)).ui === 'dead', 'dead screen shows');
  ok((await page.textContent('#d-tip')).length > 10, 'tier 1 shows a tip'); ok(!(await vis('#d-calm')) && !(await vis('#d-boost')), 'tier 1 offers no extra help yet');
  await shot(h, '06-dead1');
  const retryY = async () => { const r = await rect(page, '#d-retry'); return r ? Math.round(r.y + r.h / 2) : -1; };
  const y1 = await retryY();
  await page.tap('#d-retry'); await sleep(400); await die();
  ok(Math.abs((await retryY()) - y1) <= 1, 'Try again stays put when help rows appear (' + y1 + ' → ' + (await retryY()) + ')');
  ok(await vis('#d-calm'), 'tier 2 (second death) offers Calm Seas'); ok(!(await vis('#d-boost')), 'but not yet the boost'); await shot(h, '07-dead2');
  await page.tap('#d-calm'); await sleep(500);
  let s = await L.state(page); ok(s.mode === 'play' && s.assist === 'relaxed', 'Calm Seas turns on and the depth restarts');
  ok(await page.evaluate(() => __fathom.sim.stats.assist.enemyTime < 0.8 && __fathom.sim.stats.maxPips >= 7), 'Relaxed: slower sea, more Glow');
  ok(await page.evaluate(() => __fathom.sim.stats.speed === 6.2), 'Plink still swims at full speed');
  await die(); await page.tap('#d-retry'); await sleep(400); await die();
  ok(await vis('#d-boost'), 'tier 3 (fourth death) offers the boost'); ok(Math.abs((await retryY()) - y1) <= 1, 'Try again still in the same place on the fourth death'); await shot(h, '08-dead4');
  await page.tap('#d-boost'); await sleep(500);
  ok(await page.evaluate(() => __fathom.sim.help === 3 && __fathom.sim.stats.bolts >= 2 && __fathom.sim.stats.maxPips >= 9), 'boost: +1 bolt, +2 Glow');
  await page.evaluate(() => __fathom.force('clear')); await sleep(2300);
  s = await L.state(page); ok(s.mode === 'clear', 'clearing works after help');
  ok(await page.evaluate(() => !__fathom.save.boost[2] && __fathom.save.deaths[2] === 0), 'the boost lasts one depth and deaths reset');
  noErrors(h, 'help'); await h.ctx.close();
});

test('clear, depth map, locks, carried build', async () => {
  const h = await fresh(); const { page } = h;
  await page.evaluate(() => { __fathom.dive(1); }); await sleep(300);
  await page.evaluate(() => { __fathom.skipTo(50, true); __fathom.force('clear'); }); await sleep(2300);
  ok((await L.state(page)).mode === 'clear', 'clear screen'); ok(/Dive to/.test(await page.textContent('#c-next')), 'next button names the next depth'); await shot(h, '09-clear');
  const lv = await page.evaluate(() => __fathom.sim.level); const bs = await page.evaluate(() => JSON.stringify(__fathom.sim.build));
  await page.tap('#c-next'); await sleep(500);
  const carried = await page.evaluate(() => ({ lvl: __fathom.sim.level, b: JSON.stringify(__fathom.sim.build) })); ok(carried.lvl === lv && carried.b === bs, 'the build carries into the next depth');
  await page.tap('#pausebtn'); await sleep(250); await page.tap('#p-leave'); await sleep(500);
  ok((await L.state(page)).mode === 'title', 'leaving goes to the title');
  ok(/Continue/.test(await page.textContent('#t-playl')), 'title offers Continue once there is progress');
  await page.tap('#t-map'); await sleep(500); await shot(h, '10-map');
  const rows = await page.evaluate(() => [...document.querySelectorAll('.dep')].map((d) => ({ n: +d.dataset.n, lock: d.classList.contains('lock'), h: d.getBoundingClientRect().height, sel: d.classList.contains('sel') })));
  ok(rows.length === 12, '12 depths listed'); ok(rows.filter((r) => !r.lock).length === 2, 'only depths 1–2 are open'); ok(rows.every((r) => r.h >= 60), 'rows are thumb-sized');
  await page.evaluate(() => document.querySelector('.dep[data-n="9"]').click()); await sleep(150);
  ok(await page.evaluate(() => !document.querySelector('.dep[data-n="9"]').classList.contains('sel')), 'a locked depth cannot be selected');
  ok(await page.evaluate(() => document.querySelector('#m-note').classList.contains('on') && /Clear depth 8/.test(document.querySelector('#m-note').textContent)), 'tapping a locked depth says what to clear first');
  await page.evaluate(() => document.querySelector('.dep[data-n="1"]').click()); await page.tap('#m-go'); await sleep(500);
  const s = await L.state(page); ok(s.mode === 'play' && s.depth === 1, 'replaying depth 1 from the map'); ok(await page.evaluate(() => __fathom.sim.level === 0), 'a replayed depth starts from its own saved build');
  noErrors(h, 'map'); await h.ctx.close();
});

test('settings persist across reload; handedness mirrors the pause button', async () => {
  const h = await fresh(); const { page } = h;
  await page.tap('#t-set'); await sleep(300);
  const set = async (k, v) => { await page.tap(`.seg[data-k="${k}"] button[data-v="${v}"]`); await sleep(120); };
  await set('hand', 'left'); await set('caption', 'l'); await set('reduced', '1'); await set('sfx', '0'); await set('music', '0'); await set('gfx', 'low'); await set('assist', 'chill');
  for (const sel of ['.seg[data-k="hand"] button', '.seg[data-k="gfx"] button', '.seg[data-k="assist"] button']) { for (const r of await page.$$eval(sel, (els) => els.map((e) => e.getBoundingClientRect().height))) ok(r >= 44, sel + ' tap target ' + r); }
  await shot(h, '11-settings-changed');
  await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.__fathom && window.__fathom.state().calls > 0);
  const S = await page.evaluate(() => __fathom.save.settings); ok(S.hand === 'left' && S.caption === 'l' && S.reduced === true && S.sfx === false && S.music === false && S.gfx === 'low' && S.assist === 'chill', 'settings survived a reload: ' + JSON.stringify(S));
  ok(await page.evaluate(() => ['lefty', 'reduced', 'cap-l'].every((c) => document.body.classList.contains(c))), 'body classes reapplied');
  await page.tap('#t-play'); await sleep(500);
  const pb = await rect(page, '#pausebtn'); ok(pb.x <= 24, `left-handed: pause on the left (x=${Math.round(pb.x)})`);
  await page.evaluate(() => __fathom.skipTo(3, true)); await sleep(100);
  ok(await page.evaluate(() => __fathom.sim.assistId === 'chill' && __fathom.sim.stats.assist.enemyTime < 0.6), 'Chill is applied to the dive');
  await page.evaluate(() => { __fathom.ui.caption('Dennis says something', 'dennis', 5); }); await sleep(400);
  const fs = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#caption .bub')).fontSize)); ok(fs >= 18, 'Large captions are large: ' + fs + 'px');
  await h.ctx.close();
});

test('audio is optional: works with sound off and with no AudioContext at all', async () => {
  const h = await fresh({ init: () => { delete window.AudioContext; delete window.webkitAudioContext; } });
  await h.page.tap('#t-play'); await sleep(300); await h.page.evaluate(() => __fathom.skipTo(8, true)); await sleep(700);
  ok((await L.state(h.page)).mode === 'play', 'game plays with no Web Audio'); noErrors(h, 'no-audio'); await h.ctx.close();
  const g = await fresh(); await g.page.tap('#t-play'); await sleep(500);
  const st = await g.page.evaluate(() => __fathom.audio.state); ok(['running', 'suspended'].includes(st), 'audio context created on the first touch: ' + st);
  await g.page.evaluate(() => { for (const c of ['ui', 'back', 'toggle', 'levelup', 'pick', 'clear', 'dead', 'ember', 'pulse', 'hurt']) __fathom.audio.cue(c); __fathom.audio.setMusic(false); __fathom.audio.setSfx(false); __fathom.audio.setMusic(true); __fathom.audio.setSfx(true); });
  await sleep(300); noErrors(g, 'audio'); await g.ctx.close();
});

test('rendering sanity at every depth: not black, not blown, no NaN, Plink visible', async () => {
  const h = await fresh(); const { page } = h; const report = [];
  await page.evaluate(() => __fathom.god(true));
  for (let d = 1; d <= 12; d++) {
    await page.evaluate((n) => { __fathom.dive(n); }, d); await page.evaluate(() => __fathom.skipTo(20, true)); await sleep(1700);
    const buf = await shot(h, `d${String(d).padStart(2, '0')}`); const px = await L.pixelStats(page, buf);
    const pos = await page.evaluate(() => { const f = __fathom, p = f.sim.p, q = f.renderer.project(p.px ?? p.x, p.py ?? p.y); return { x: q.x, y: q.y, dpr: devicePixelRatio }; });
    const d2 = pos.dpr; const pl = await L.pixelStats(page, buf, { x: (pos.x - 34) * d2, y: (pos.y - 34) * d2, w: 68 * d2, h: 68 * d2 });
    report.push({ d, mean: +px.mean.toFixed(3), white: +px.white.toFixed(3), black: +px.black.toFixed(3), plinkStd: +pl.std.toFixed(3) });
    ok(px.mean > 0.035, `depth ${d} is nearly black (mean ${px.mean.toFixed(3)})`); ok(px.mean < 0.8, `depth ${d} is washed out (mean ${px.mean.toFixed(2)})`);
    ok(px.nan === 0, `depth ${d} has NaN-magenta pixels`); ok(px.white < 0.1, `depth ${d} clips ${(px.white * 100).toFixed(1)}% to white`); ok(px.black < 0.7, `depth ${d} is ${(px.black * 100).toFixed(0)}% pure black`);
    ok(pl.std > 0.045, `Plink does not stand out at depth ${d} (local contrast ${pl.std.toFixed(3)})`);
  }
  note.render = report; noErrors(h, 'render'); await h.ctx.close();
});

test('quality tiers: low, medium and high all render; budgets hold', async () => {
  const out = [];
  for (const t of ['low', 'medium', 'high']) {
    const h = await fresh({ url: `${URL_BASE}?gfx=${t}` }); await h.page.evaluate(() => { __fathom.god(true); __fathom.dive(6); __fathom.skipTo(40, true); }); await sleep(1500);
    const s = await L.state(h.page); const buf = await shot(h, `tier-${t}`); const px = await L.pixelStats(h.page, buf);
    ok(s.tier === t, 'tier is ' + t); ok(px.mean > 0.04 && px.nan === 0, t + ' renders'); ok(s.calls <= 40, `${t}: ${s.calls} draw calls (budget 40)`); ok(s.tris <= 160000, `${t}: ${s.tris} triangles`);
    const dom = await h.page.evaluate(() => document.querySelectorAll('#ui *').length); ok(dom < 400, 'DOM stays small: ' + dom);
    const cost = await h.page.evaluate(() => { const t0 = performance.now(); const s = __fathom.sim; const t = s.t; __fathom.skipTo(t + 10, true); return (performance.now() - t0) / 300; });
    ok(cost < 5, `${t}: sim + bot cost ${cost.toFixed(2)} ms per step in a crowd (budget 5)`);
    out.push({ tier: t, calls: s.calls, tris: s.tris, stepMs: +cost.toFixed(2) }); noErrors(h, 'tier ' + t); await h.ctx.close();
  }
  note.tiers = out;
});

test('landscape and resize: menus and play stay usable', async () => {
  const h = await fresh(); const { page } = h;
  await page.setViewportSize({ width: 844, height: 390 }); await sleep(500);
  const r = await rect(page, '#t-play'); ok(r.vis && r.b <= r.vh + 1, 'Play stays on screen in landscape'); await shot(h, '12-landscape-title');
  await page.tap('#t-play'); await sleep(600); ok((await L.state(page)).mode === 'play', 'play starts in landscape');
  const pb = await rect(page, '#pausebtn'); ok(pb.r <= pb.vw && pb.b <= pb.vh, 'pause on screen'); await shot(h, '13-landscape-play');
  await page.setViewportSize({ width: 390, height: 664 }); await sleep(500); ok((await L.state(page)).mode === 'play', 'rotating back keeps the dive');
  noErrors(h, 'landscape'); await h.ctx.close();
});

test('reduced motion: honoured from the OS on a fresh profile', async () => {
  const h = await fresh({ context: { reducedMotion: 'reduce' } });
  ok(await page_eval(h, () => __fathom.save.settings.reduced === true && document.body.classList.contains('reduced')), 'prefers-reduced-motion turns the setting on');
  await h.ctx.close();
});
const page_eval = (h, fn) => h.page.evaluate(fn);

test('REAL PLAY by touch: depths 1–3, upgrade taps, clear screens (assist off)', async () => {
  const h = await fresh({ query: '&tscale=3' }); const { page } = h;
  await page.tap('#t-play');
  const info = await playBot(h, { maxMs: 240000, until: (st, i) => i.cleared.length >= 3 });
  note.bot13 = { cleared: info.cleared, cards: info.cards, deaths: info.deaths, sec: Math.round(info.ms / 1000) };
  ok(info.cleared.length >= 3, `bot cleared ${info.cleared.length}/3 depths by touch (deaths ${info.deaths}, cards ${info.cards})`); ok(info.cards >= 3, 'upgrade cards were tapped');
  noErrors(h, 'real play'); await h.ctx.close();
}, true);

test('REAL PLAY by touch: boss depths and the finale with Calm Seas, then the ending', async () => {
  const h = await fresh({ query: '&tscale=4' }); const { page } = h;
  await page.tap('#t-set'); await sleep(250); await page.tap('.seg[data-k="assist"] button[data-v="chill"]'); await sleep(150); await page.tap('#s-back'); await sleep(200);
  const out = {};
  for (const d of [4, 8, 12]) {
    await page.evaluate((n) => { const f = __fathom; f.dive(n, { build: { spread: 2, rate: 3, power: 2, pierce: 1, orbit: 1, swim: 2, glow: 1, pulse: 2, magnet: 1 }, level: 12, xp: 0 }); }, d);
    const info = await playBot(h, { maxMs: 210000, until: (st, i) => st.mode === 'clear' || st.mode === 'ending' || i.cleared.length > 0 });
    const s = await L.state(page); out['d' + d] = { result: s.mode, deaths: info.deaths, sec: Math.round(info.ms / 1000) };
    if (d !== 12) { ok(s.mode === 'clear' || info.cleared.length > 0, `depth ${d} cleared by touch (${JSON.stringify(out['d' + d])})`); await shot(h, `boss-d${d}-clear`); }
    else { ok(s.mode === 'ending' || s.mode === 'clear', `the finale cleared by touch (${JSON.stringify(out.d12)})`); }
  }
  note.bossBot = out;
  await sleep(600); const s = await L.state(page); ok(s.mode === 'ending' && s.ui === 'ending', 'clearing the finale starts the ending');
  await shot(h, '14-ending-1'); const t1 = await page.textContent('#endtext'); ok(t1.length > 20, 'ending line 1: ' + t1);
  await page.tap('#e-next'); await sleep(700); const t2 = await page.textContent('#endtext'); ok(t2 !== t1 && t2.length > 20, 'ending line 2'); await shot(h, '15-ending-2');
  await page.tap('#e-next'); await sleep(700); await page.tap('#e-next'); await sleep(3500); await shot(h, '16-credits');
  ok((await rect(page, '#e-title')).vis, 'credits offer Title / Dive again'); ok(await page.evaluate(() => __fathom.save.ending === true), 'the ending is saved');
  await page.tap('#e-title'); await sleep(600); ok((await L.state(page)).mode === 'title', 'back to the title');
  noErrors(h, 'boss + finale'); await h.ctx.close();
}, true);

// ───────────────────────── runner ─────────────────────────
(async () => {
  if (!fs.existsSync(path.join(ROOT, 'dist/index.html'))) { console.log('building…'); const r = spawnSync('npx', ['vite', 'build'], { cwd: ROOT, stdio: 'inherit' }); if (r.status) process.exit(1); }
  // freeze the build: serve a private copy, so rebuilding dist/ mid-run cannot change what is being tested
  const frozen = fs.mkdtempSync(path.join(require('os').tmpdir(), 'fathom-dist-')); fs.cpSync(path.join(ROOT, 'dist'), frozen, { recursive: true });
  const s = await L.serve(frozen); srv = s.srv; URL_BASE = s.url; browser = await L.launch();
  console.log(`\nFathom e2e on ${DEVICE}  (${URL_BASE})`);
  let failed = 0;
  for (const t of tests) {
    if (ONLY && !t.name.toLowerCase().includes(ONLY.toLowerCase())) continue;
    if (QUICK && t.long) { console.log(`  skip  ${t.name}`); continue; }
    const t0 = Date.now();
    try { await t.fn(); console.log(`  PASS  ${t.name}  (${((Date.now() - t0) / 1000).toFixed(1)}s)`); results.push({ name: t.name, pass: true }); }
    catch (e) { failed++; console.log(`  FAIL  ${t.name}\n        ${String(e.message).split('\n')[0]}`); results.push({ name: t.name, pass: false, error: e.message }); }
  }
  fs.writeFileSync(path.join(__dirname, `report-${DEVICE.replace(/\W+/g, '-').toLowerCase()}.json`), JSON.stringify({ device: DEVICE, results, note }, null, 2));
  console.log(`\n${results.length - failed}/${results.length} passed on ${DEVICE}`); console.log(JSON.stringify(note));
  await browser.close(); srv.close(); fs.rmSync(frozen, { recursive: true, force: true }); process.exit(failed ? 1 : 0);
})();
