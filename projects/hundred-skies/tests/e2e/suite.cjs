// A Hundred Skies e2e: drives the FROZEN production build (dist/) in real Chromium on a phone profile, with real
// touch events (CDP Input.dispatchTouchEvent → pointer events on the canvas).
//   node tests/e2e/suite.cjs "iPhone 13"      [--only=name] [--quick]
// The long tests turn the skilled bot's wanted Kettle position into a thumb position and drag there, exactly as a
// person's thumb would (the drag is relative, so the suite reads the input's anchor to place the finger). When a
// level-up shows the fitting cards, the suite taps the card the skilled bot would pick.
// Nothing in the page is mocked; test hooks only read state, skip time with the world frozen to rendering, or
// force a result where the test is about the screens after it.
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
const note = {};

let URL_BASE, srv, browser;
const q = (extra = '') => `${URL_BASE}?${extra}`;
const S = (page) => L.state(page);

const open = new Set();   // every page a test opened; closed after the test even if it failed, so none keeps rendering
async function fresh(opts = {}) {
  const h = await L.openPage(browser, DEVICE, opts); open.add(h.ctx);
  h.page.setDefaultTimeout(9000);
  await h.page.goto(opts.url || q(opts.query || ''), { waitUntil: 'load' });
  await h.page.waitForFunction(() => window.__hs && window.__hs.frames > 2, null, { timeout: 15000 });
  return h;
}
const rect = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom, vis: cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0, vw: innerWidth, vh: innerHeight }; }, sel);
const shot = (h, name) => h.page.screenshot({ path: path.join(SHOTS, name + '.png') });
const noErrors = (h, label) => { const bad = h.logs.filter((l) => !['log', 'info', 'debug'].includes(l.type) && !(l.type === 'warning' && /GPU|WebGL.*(performance|ReadPixels)/i.test(l.text))); ok(!bad.length, `${label}: console problems: ${JSON.stringify(bad.slice(0, 3))}`); };
const tap = (page, a, v) => page.tap(v === undefined ? `[data-a="${a}"] >> visible=true` : `[data-a="${a}"][data-v="${v}"] >> visible=true`);
const waitState = (page, st, ms = 8000) => page.waitForFunction((s) => window.__hs.state === s, st, { timeout: ms });
/** fitting cards up? tap one (never Hull Plate unless asked, so plate counts stay predictable) until the sky runs */
async function playOn(page, { plate = false } = {}) {
  for (let i = 0; i < 12; i++) {
    const s = await S(page);
    if (s.state !== 'offer') return s;
    await sleep(420);   // cards ignore taps for their first moments
    const idx = plate ? await page.evaluate(() => window.__hs.botPick()) : Math.max(0, s.offer.findIndex((id) => id !== 'plate'));
    await tap(page, 'fit', idx); await sleep(150);
  }
  return S(page);
}

/** a thumb on the glass: touchStart / touchMove / touchEnd through CDP */
function finger(cdp) {
  let down = false, at = { x: 0, y: 0 };
  const send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  return {
    get down() { return down; }, get at() { return at; },
    async start(x, y) { await send('touchStart', x, y); down = true; at = { x, y }; },
    async move(x, y) { await send('touchMove', x, y); at = { x, y }; },
    async up() { if (down) { await send('touchEnd'); down = false; } },
  };
}

/** the skilled bot flying by touch: read where it wants the Kettle, put the thumb where that is, repeat; tap its cards */
async function flyBot(h, { until, maxMs = 150000 } = {}) {
  const { page, cdp } = h; const vp = page.viewportSize();
  const f = finger(cdp); const t0 = Date.now(); const info = { polls: 0, regrips: 0, cleared: [], lost: 0, ms: 0 };
  try {
    for (;;) {
      if (Date.now() - t0 > maxMs) { info.timeout = true; break; }
      const s = await page.evaluate(() => ({ st: window.__hs.testState(), want: window.__hs.botWant() }));
      info.polls++;
      if (until && until(s.st, info)) break;
      if (s.st.state === 'offer') { await f.up(); await sleep(420); const i = await page.evaluate(() => window.__hs.botPick()); if (i >= 0) { await tap(page, 'fit', i); info.picks = (info.picks || 0) + 1; } await sleep(120); continue; }
      if (s.st.state !== 'play') { await f.up(); await sleep(120); continue; }
      if (!f.down || !s.st.inp) {
        // put the thumb down somewhere with room to move the Kettle anywhere: mirror its place on screen
        const ax = vp.width * (0.15 + 0.7 * (s.st.x / 360)), ay = vp.height * (0.2 + 0.6 * (1 - s.st.y / 640));
        await f.up(); await f.start(ax, ay); info.regrips++; await sleep(20); continue;
      }
      const I = s.st.inp; const M = 24;
      const near = f.at.x < M || f.at.x > vp.width - M || f.at.y < M || f.at.y > vp.height - M;
      if (!s.want) { if (near) { await f.up(); info.regrips++; } await sleep(20); continue; }   // holding still: a safe moment to move the thumb back in
      const fx = I.fx + (s.want.x - I.kx) / I.s, fy = I.fy - (s.want.y - I.ky) / I.s;
      // a thumb at the edge of the glass stays on it and pushes as far as it can, like a person would
      await f.move(Math.min(vp.width - 2, Math.max(2, fx)), Math.min(vp.height - 2, Math.max(2, fy)));
      await sleep(16);
    }
  } finally { await f.up(); }
  info.ms = Date.now() - t0; return info;
}

// ───────────────────────── tests ─────────────────────────

test('boot: first frame, payload, clean console', async () => {
  const h = await L.openPage(browser, DEVICE); open.add(h.ctx); const t0 = Date.now();
  await h.page.goto(q(), { waitUntil: 'load' });
  await h.page.waitForFunction(() => window.__hs && window.__hs.frames > 2, null, { timeout: 15000 });
  const ms = Date.now() - t0; note.firstFrameMs = ms; ok(ms < 5000, `first frame took ${ms} ms (budget 5000)`);
  await sleep(600);
  note.payloadKB = Math.round(h.bytes.n / 1024); ok(h.bytes.n < 3 * 1024 * 1024, `payload ${note.payloadKB} KB over 3 MB`);
  const s = await S(h.page); ok(s.state === 'title', 'boots to the title'); ok(/swiftshader|angle|mali|adreno|apple|nvidia|intel|amd/i.test(s.gpu), 'a GPU renderer is reported: ' + s.gpu);
  ok(await h.page.evaluate(() => !(window.__audioContexts > 0)), 'no AudioContext before the first touch');
  const buf = await shot(h, '01-title'); const px = await L.pixelStats(h.page, buf);
  ok(px.mean > 0.08 && px.mean < 0.9, `title luminance ${px.mean.toFixed(2)}`); ok(px.nan === 0, 'no NaN-magenta pixels'); ok(px.white < 0.15, `title blown out ${px.white.toFixed(2)}`); ok(px.colors > 40, 'title has colour variety');
  const ids = await h.page.evaluate(() => { const seen = {}; for (const e of document.querySelectorAll('[id]')) seen[e.id] = (seen[e.id] || 0) + 1; return Object.entries(seen).filter(([, n]) => n > 1); });
  ok(!ids.length, 'duplicate ids: ' + JSON.stringify(ids));
  noErrors(h, 'boot'); await h.ctx.close();
});

test('title: thumb-sized buttons in the lower half, on screen', async () => {
  const h = await fresh();
  for (const sel of ['[data-a="play"]', '[data-a="map"]', '[data-a="settings"]', '[data-a="credits"]']) {
    const r = await rect(h.page, sel); ok(r && r.vis, sel + ' visible'); ok(r.h >= 56, `${sel} is ${r.h}px tall`); ok(r.y >= r.vh * 0.45, `${sel} top at ${Math.round(r.y / r.vh * 100)}%`); ok(r.b <= r.vh && r.x >= 0 && r.r <= r.vw, sel + ' on screen');
  }
  await h.ctx.close();
});

test('first sky: Pim\'s pigeon note, the sky card, prologue, HUD; a real drag steers the Kettle', async () => {
  const h = await fresh(); const { page, cdp } = h; const vp = page.viewportSize();
  await tap(page, 'play'); await sleep(400);
  ok((await S(page)).state === 'note', 'act 1 opens with Pim\'s note');
  ok(/Wren/.test(await page.textContent('.paper-note')), 'the note names Wren'); ok(!!(await page.$('.pigeon')), 'a pigeon brought it'); await shot(h, '02-note');
  await tap(page, 'note'); await sleep(500);
  let s = await S(page); ok(s.state === 'play' && s.sky === 1, 'Cast off starts sky 1');
  ok(s.hearts === 4, 'four plates on sky 1'); ok(s.level === 0 && Object.keys(s.build).length === 0, 'act 1 starts with no fittings');
  const pb = await rect(page, '.pausebtn'); ok(pb.w >= 56 && pb.h >= 56, `pause button ${pb.w}×${pb.h}`); ok(pb.vw - pb.r <= 24 && pb.y < 90, 'pause sits top-right by default');
  await sleep(1200); ok(/Kettle/.test((await S(page)).caption), 'the prologue caption is showing');
  const f = finger(cdp);
  const x0 = (await S(page)).x; await f.start(vp.width / 2, vp.height * 0.7); await f.move(vp.width / 2 + 60, vp.height * 0.7); await sleep(400);
  const x1 = (await S(page)).x; ok(x1 - x0 > 30, `dragging right moved the Kettle ${(x1 - x0).toFixed(0)} units`);
  const y0 = (await S(page)).y; await f.move(vp.width / 2 + 60, vp.height * 0.7 - 80); await sleep(400); const y1 = (await S(page)).y;
  ok(y1 - y0 > 40, `dragging up moved the Kettle up ${(y1 - y0).toFixed(0)} units`);
  await f.up(); const xa = (await S(page)).x; await sleep(500); ok(Math.abs((await S(page)).x - xa) < 1, 'lifting the thumb leaves the Kettle where it is');
  await page.waitForFunction(() => window.__hs.sim.bolts.length > 0 || window.__hs.sim.kills > 0, null, { timeout: 15000 }); ok(true, 'the gun fires by itself');
  await shot(h, '03-play'); noErrors(h, 'play'); await h.ctx.close();
});

test('tap priority: a drag can start over the HUD; Pause never steers', async () => {
  const h = await fresh({ query: 'sky=3' }); const { page, cdp } = h; const vp = page.viewportSize();
  await sleep(500); await playOn(page); await sleep(300);
  const f = finger(cdp); const x0 = (await S(page)).x;
  await f.start(vp.width * 0.4, 60); await f.move(vp.width * 0.4 - 50, 60); await sleep(300); await f.up();
  ok(x0 - (await S(page)).x > 20, 'a drag begun over the HUD chips still steers');
  const k0 = await S(page); await tap(page, 'pause'); await sleep(300);
  const k1 = await S(page); ok(k1.state === 'paused', 'Pause pauses'); ok(Math.abs(k1.x - k0.x) < 0.5 && Math.abs(k1.y - k0.y) < 0.5, 'tapping Pause did not move the Kettle');
  await h.ctx.close();
});

test('pause, settings round-trip, resume; auto-pause on hide', async () => {
  const h = await fresh({ query: 'sky=2' }); const { page } = h;
  await sleep(600); await playOn(page); await sleep(300); await tap(page, 'pause'); await sleep(300);
  const t0 = (await S(page)).t; await sleep(800); ok(Math.abs((await S(page)).t - t0) < 1e-6, 'the world is frozen while paused');
  for (const a of ['resume', 'restart', 'settings', 'map']) { const r = await rect(page, `[data-a="${a}"]`); ok(r.vis && r.h >= 44, `${a} visible and thumb-sized (${r.h})`); ok(r.y > r.vh * 0.45, a + ' in the lower half'); }
  await shot(h, '04-pause');
  await tap(page, 'settings'); await sleep(250); ok((await S(page)).state === 'settings', 'settings opens from pause');
  await shot(h, '05-settings'); await tap(page, 'back'); await sleep(250); ok((await S(page)).state === 'paused', 'Done returns to pause');
  await tap(page, 'resume'); await sleep(600); const s = await S(page); ok(s.state === 'play' && s.t > t0, 'resume continues the sky');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await sleep(200); ok((await S(page)).state === 'paused', 'hiding the page pauses');
  noErrors(h, 'pause'); await h.ctx.close();
});

test('losing: a tip, then Kind Wind, then Pim\'s spare parts; Try again never moves', async () => {
  const h = await fresh({ query: 'sky=12' }); const { page } = h;
  await sleep(400); await playOn(page);
  const lose = async () => { await playOn(page); await page.evaluate(() => window.__hs.force(false)); await waitState(page, 'result'); await sleep(200); };
  const vis = async (a) => { const r = await rect(page, `[data-a="${a}"]`); return !!(r && r.vis); };
  const retryY = async () => { const r = await rect(page, '[data-a="retry"]'); return Math.round(r.y + r.h / 2); };
  await lose(); ok((await page.textContent('.tipbox')).length > 20, 'a tip after the first loss'); ok(!(await vis('assist')) && !(await vis('boost')), 'no extra help yet');
  const y1 = await retryY(); await shot(h, '06-lost1');
  await tap(page, 'retry'); await sleep(400); await lose();
  ok(await vis('assist'), 'the second loss offers Kind Wind'); ok(!(await vis('boost')), 'not yet the spare parts'); ok(Math.abs((await retryY()) - y1) <= 1, 'Try again stays put when help appears');
  await shot(h, '07-lost2');
  await tap(page, 'assist'); await sleep(400);
  let s = await playOn(page); ok(s.state === 'play' && s.assist === 'kind', 'Kind Wind turns on and the sky restarts'); ok(s.hearts === 6, 'Kind Wind: six plates (' + s.hearts + ')');
  ok(await page.evaluate(() => window.__hs.st.assist === 'kind'), 'and it is saved as a setting');
  await lose(); await tap(page, 'retry'); await sleep(400); await lose();
  ok(await vis('boost'), 'the fourth loss offers Pim\'s spare parts'); ok(Math.abs((await retryY()) - y1) <= 1, 'Try again still in the same place');
  await shot(h, '08-lost4');
  await tap(page, 'boost'); await sleep(400); s = await playOn(page); ok(s.hearts === 8, 'spare parts: +2 more plates for this sky (' + s.hearts + ')');
  await page.evaluate(() => window.__hs.force(true)); await waitState(page, 'result');
  ok(await page.evaluate(() => (window.__hs.save.fails[12] || 0) === 0 && window.__hs.save.stars[12] >= 1), 'clearing resets the losses and saves stars');
  ok(await page.evaluate(() => !!window.__hs.save.kits[13]), 'the kit is saved for the next sky');
  await tap(page, 'next'); await sleep(400); s = await playOn(page); ok(s.sky === 13 && s.hearts === 6, 'the spare parts lasted one sky (' + s.hearts + ')');
  noErrors(h, 'help'); await h.ctx.close();
});

test('winning: stars and reasons, next sky, the map and its locks', async () => {
  const h = await fresh({ query: 'sky=9' }); const { page } = h;
  await sleep(300); await playOn(page); await page.evaluate(() => window.__hs.force(true)); await waitState(page, 'result');
  ok((await page.$$('.stars .star')).length === 3, 'three star slots'); ok((await page.$$('.why')).length === 3, 'each star says why'); await shot(h, '09-won');
  ok(/Sky 10/.test(await page.textContent('[data-a="next"]')), 'Next names the next sky');
  await tap(page, 'map'); await sleep(400);
  ok((await S(page)).state === 'map', 'the map opens'); await shot(h, '10-map');
  const cells = await page.evaluate(() => [...document.querySelectorAll('.grid .sky')].map((c) => ({ lock: c.classList.contains('locked'), h: c.getBoundingClientRect().height, b: c.getBoundingClientRect().bottom, boss: c.classList.contains('boss'), mid: c.classList.contains('mid') })));
  const tabs = await page.evaluate(() => [...document.querySelectorAll('.acts .btn')].map((b) => { const r = b.getBoundingClientRect(); return { l: r.left, r: r.right, h: r.height, vw: innerWidth }; }));
  ok(tabs.length === 10 && tabs.every((t) => t.l >= 0 && t.r <= t.vw && t.h >= 44), 'all ten act tabs are on screen and thumb-sized');
  ok(cells.length === 10, '10 skies per act'); ok(cells.every((c) => c.h >= 44), 'cells are thumb-sized'); ok(cells[4].mid && cells[9].boss, 'the 5th is a mid-boss and the 10th a boss');
  ok(cells.slice(1, 8).every((c) => c.lock) && cells[9].lock, 'skies past the frontier are locked'); ok(!cells[8].lock, 'but a sky already cleared stays open');
  ok(await page.evaluate(() => document.querySelector('.grid .sky.locked').disabled), 'a locked sky cannot be tapped');
  const back = await rect(page, '.map > [data-a="title"]'); ok(back.vis && back.b <= back.vh, 'Back is on screen under the grid');
  await tap(page, 'map', 9); await sleep(200); ok(/Act 10/.test(await page.textContent('.map h2')), 'act tabs switch acts');
  await tap(page, 'map', 0); await sleep(200); await tap(page, 'sky', 1); await sleep(500);
  ok((await S(page)).state === 'note' || (await S(page)).state === 'play', 'a cleared sky can be replayed');
  noErrors(h, 'map'); await h.ctx.close();
});

test('settings persist across reload; left hand mirrors Pause; large captions', async () => {
  const h = await fresh(); const { page } = h;
  await tap(page, 'settings'); await sleep(300);
  const set = async (k, v) => { await page.tap(`[data-a="set"][data-k="${k}"][data-v="${v}"]`); await sleep(100); };
  await set('hand', 'left'); await set('captions', 'l'); await set('reducedMotion', '1'); await set('music', '0'); await set('graphics', 'low'); await set('assist', 'kind'); await set('dragSpeed', '1.5');
  for (const r of await page.$$eval('.seg button', (els) => els.map((e) => e.getBoundingClientRect().height))) ok(r >= 40, 'segment tap target ' + r);
  const done = await rect(page, '[data-a="back"]'); ok(done.vis && done.b <= done.vh + 1, 'Done is on screen');
  await shot(h, '11-settings-changed');
  await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.__hs && window.__hs.frames > 2);
  const st = await page.evaluate(() => window.__hs.st);
  ok(st.hand === 'left' && st.captions === 'l' && st.reducedMotion === true && st.music === false && st.graphics === 'low' && st.assist === 'kind' && st.dragSpeed === 1.5, 'settings survived a reload: ' + JSON.stringify(st));
  ok((await S(page)).tier === 'low', 'the graphics tier is applied');
  await page.evaluate(() => window.__hs.startSky(4)); await sleep(500); await playOn(page);
  const pb = await rect(page, '.pausebtn'); ok(pb.x <= 24, `left hand: Pause on the left (x=${Math.round(pb.x)})`);
  ok((await S(page)).assist === 'kind', 'Kind Wind applies to the sky');
  await page.evaluate(() => window.__hs.caption('A test caption that is long enough to wrap.', 'note')); await sleep(700);
  const fs = await page.evaluate(() => { const c = document.querySelector('.caption'); return c ? parseFloat(getComputedStyle(c).fontSize) : 0; }); ok(fs >= 19, 'large captions are large: ' + fs + 'px');
  noErrors(h, 'settings'); await h.ctx.close();
});

test('sound is optional: plays with no Web Audio; sound off never makes an AudioContext', async () => {
  const h = await fresh({ init: () => { delete window.AudioContext; delete window.webkitAudioContext; } });
  await tap(h.page, 'play'); await sleep(300); await tap(h.page, 'note'); await sleep(400); await h.page.evaluate(() => window.__hs.skip(8)); await sleep(500);
  ok((await S(h.page)).state === 'play', 'plays with no Web Audio'); noErrors(h, 'no-audio'); await h.ctx.close();
  const g = await fresh({ init: `localStorage.setItem('hundred-skies-v2', JSON.stringify({ settings: { sound: false } }))` });
  await tap(g.page, 'play'); await sleep(300); await tap(g.page, 'note'); await sleep(300); await g.page.evaluate(() => window.__hs.skip(5)); await sleep(300);
  ok(await g.page.evaluate(() => !(window.__audioContexts > 0)), 'sound off: no AudioContext was ever created'); await g.ctx.close();
  const a = await fresh(); await tap(a.page, 'play'); await sleep(400);
  ok(await a.page.evaluate(() => window.__audioContexts === 1), 'sound on: exactly one AudioContext, made on the first tap');
  await a.page.evaluate(() => { const au = window.__hs.audio; for (const c of ['fire', 'cog', 'burst', 'levelup', 'pick', 'kill', 'hit', 'phase', 'bossdown', 'won', 'lost', 'beam', 'tap', 'note']) au.sfx(c); for (let i = 0; i < 10; i++) au.setAct(i); au.setMusic(false); au.setSfx(false); au.setMusic(true); au.setSfx(true); });
  await sleep(300); noErrors(a, 'audio'); await a.ctx.close();
});

test('rendering at every act and the ending: not black, not blown, no NaN, the Kettle stands out', async () => {
  const h = await fresh(); const { page } = h; const report = [];
  for (const id of [1, 15, 23, 38, 44, 56, 67, 72, 85, 93, 100]) {
    await page.evaluate((n) => { window.__hs.params = new URLSearchParams('sky=' + n); window.__hs.startSky(n); window.__hs.skip(14); }, id); await sleep(900);
    const st = await S(page); if (st.state !== 'play') continue;
    const buf = await shot(h, `sky-${String(id).padStart(3, '0')}`); const px = await L.pixelStats(page, buf);
    const pos = await page.evaluate(() => { const k = window.__hs.sim.ship; const p = window.__hs.renderer.project(k.x, k.y); return { ...p, dpr: devicePixelRatio }; });
    const d = pos.dpr; const kp = await L.pixelStats(page, buf, { x: (pos.x - 26) * d, y: (pos.y - 26) * d, w: 52 * d, h: 52 * d });
    report.push({ id, mean: +px.mean.toFixed(3), white: +px.white.toFixed(3), black: +px.black.toFixed(3), ship: +kp.std.toFixed(3) });
    ok(px.mean > 0.05, `sky ${id} is nearly black (${px.mean.toFixed(3)})`); ok(px.mean < 0.85, `sky ${id} is washed out (${px.mean.toFixed(2)})`);
    ok(px.nan === 0, `sky ${id} has NaN-magenta pixels`); ok(px.white < 0.12, `sky ${id} clips ${(px.white * 100).toFixed(1)}% to white`); ok(px.black < 0.5, `sky ${id} is ${(px.black * 100).toFixed(0)}% pure black`);
    ok(kp.std > 0.08, `the Kettle does not stand out at sky ${id} (local contrast ${kp.std.toFixed(3)})`);
  }
  ok(report.length >= 10, 'rendered ' + report.length + ' skies');
  await page.evaluate(() => window.__hs.startEnding()); await sleep(3500);
  const eb = await shot(h, 'ending'); const ep = await L.pixelStats(page, eb); ok(ep.mean > 0.08 && ep.nan === 0, 'the ending renders');
  note.render = report; noErrors(h, 'render'); await h.ctx.close();
});

test('quality tiers: low, medium and high render; budgets hold in a crowded sky', async () => {
  const out = [];
  for (const t of ['low', 'medium', 'high']) {
    const h = await fresh({ init: `localStorage.setItem('hundred-skies-v2', JSON.stringify({ settings: { graphics: '${t}' } }))`, query: 'sky=99' });
    await h.page.evaluate(() => window.__hs.skip(30)); await sleep(1200);
    const s = await S(h.page); const buf = await shot(h, `tier-${t}`); const px = await L.pixelStats(h.page, buf);
    ok(s.tier === t, 'tier is ' + t + ' (got ' + s.tier + ')'); ok(px.mean > 0.05 && px.nan === 0, t + ' renders');
    ok(s.calls <= 90, `${t}: ${s.calls} draw calls (budget 90: about 25 fixed + 2 per enemy, 36 at the most crowded sky)`); ok(s.tris <= 200000, `${t}: ${s.tris} triangles`);
    const dom = await h.page.evaluate(() => document.querySelectorAll('#ui *').length); ok(dom < 300, 'DOM stays small: ' + dom);
    const cost = await h.page.evaluate(() => { const t0 = performance.now(); window.__hs.skip(5); return (performance.now() - t0) / 300; });
    ok(cost < 4, `${t}: sim + bot ${cost.toFixed(2)} ms per step (budget 4)`);
    out.push({ tier: t, calls: s.calls, tris: s.tris, bullets: s.bullets, stepMs: +cost.toFixed(2) }); noErrors(h, 'tier ' + t); await h.ctx.close();
  }
  note.tiers = out;
});

test('frame rate on the medium tier in a busy sky (software GL, so a floor, not a target)', async () => {
  const h = await fresh({ query: 'sky=58&bot=skilled', init: `localStorage.setItem('hundred-skies-v2', JSON.stringify({ settings: { graphics: 'medium' } }))` }); const { page } = h;
  await page.evaluate(() => window.__hs.skip(25));
  const fps = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res(n / 3); }; requestAnimationFrame(f); }));
  note.fpsSwiftshader = Math.round(fps); ok(fps > 3, `fps ${fps.toFixed(1)} under software rendering (a floor that proves it animates; phones use the GPU)`);
  noErrors(h, 'fps'); await h.ctx.close();
});

test('fitting cards: a level-up stops the sky; three thumb-sized cards; a pick fits and the sky goes on', async () => {
  const h = await fresh({ query: 'sky=2' }); const { page } = h;
  await sleep(500); await playOn(page);
  await page.evaluate(() => { const s = window.__hs.sim; s.xp = 10 + 5 * s.level; }); await sleep(400);
  let s = await S(page); ok(s.state === 'offer' && s.offer.length === 3, 'a level-up shows three cards');
  const t0 = s.t; await sleep(600); ok((await S(page)).t === t0, 'the sky waits while the cards are up');
  const cards = await page.$$eval('.fitcard', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { h: r.height, b: r.bottom, vh: innerHeight, svg: !!e.querySelector('svg') }; }));
  ok(cards.length === 3 && cards.every((c) => c.h >= 64 && c.b <= c.vh && c.svg), 'cards are thumb-sized, on screen, with icons');
  const sp = await rect(page, '[data-a="surprise"]'); ok(sp.vis && sp.h >= 44, 'Surprise me is there');
  await shot(h, '17-cards');
  await page.evaluate(() => { window.__hs.offerAt = performance.now(); document.querySelector('[data-a="fit"][data-v="0"]').click(); }); await sleep(100);
  ok((await S(page)).state === 'offer', 'a tap in the first moment (a stray drag) does not pick');
  await sleep(450); const want = s.offer[0]; await tap(page, 'fit', 0); await sleep(200);
  s = await S(page);
  while (s.state === 'offer') { await sleep(420); await tap(page, 'surprise'); await sleep(150); s = await S(page); }
  ok(s.state === 'play' && s.build[want] >= 1, 'the pick is fitted and the sky runs again');
  const fit = await page.$$eval('.fit i', (els) => els.length); ok(fit >= 1, 'the HUD shows the fittings');
  noErrors(h, 'cards'); await h.ctx.close();
});

test('landscape and resize: menus and play stay usable', async () => {
  const h = await fresh(); const { page } = h;
  await page.setViewportSize({ width: 844, height: 390 }); await sleep(500);
  const r = await rect(page, '[data-a="play"]'); ok(r.vis && r.b <= r.vh + 1, 'Fly stays on screen in landscape'); await shot(h, '12-landscape-title');
  await page.evaluate(() => window.__hs.startSky(5)); await sleep(600); await playOn(page); ok((await S(page)).state === 'play', 'plays in landscape');
  const pb = await rect(page, '.pausebtn'); ok(pb.r <= pb.vw && pb.b <= pb.vh, 'Pause on screen'); await shot(h, '13-landscape-play');
  await page.setViewportSize({ width: 390, height: 664 }); await sleep(500); ok((await S(page)).state === 'play', 'rotating back keeps the sky');
  noErrors(h, 'landscape'); await h.ctx.close();
});

test('reduced motion: honoured from the OS on a fresh profile', async () => {
  const h = await fresh({ context: { reducedMotion: 'reduce' } });
  ok(await h.page.evaluate(() => window.__hs.st.reducedMotion === true && document.body.classList.contains('rm')), 'prefers-reduced-motion turns the setting on');
  await h.ctx.close();
});

test('REAL PLAY by touch: skies 1–2 from the title, through the note and result screens', async () => {
  // software GL is slow, so the bot flies on the low tier with the world slowed: it still steers only by touch
  const h = await fresh({ init: `localStorage.setItem('hundred-skies-v2', JSON.stringify({ settings: { graphics: 'low' } }))`, query: 'tscale=5' }); const { page } = h;
  await tap(page, 'play'); await sleep(300); await tap(page, 'note'); await sleep(300);
  const cleared = []; let losses = 0, regrips = 0; const t0 = Date.now();
  while (cleared.length < 2 && Date.now() - t0 < 1500000) {
    const info = await flyBot(h, { maxMs: 600000, until: (st) => st.state === 'result' });
    regrips += info.regrips;
    const s = await S(page);
    if (s.state !== 'result') { note.touchStall = { state: s.state, t: s.t, kills: s.kills, timeout: !!info.timeout }; break; }
    if (s.won) { cleared.push(s.sky); if (cleared.length < 2) await tap(page, 'next'); } else { losses++; await tap(page, 'retry'); }
    await sleep(500);
  }
  note.touchPlay = { cleared, losses, regrips, sec: Math.round((Date.now() - t0) / 1000) };
  ok(cleared.length >= 2, `the bot cleared ${cleared.length}/2 skies by touch: ${cleared}`);
  noErrors(h, 'real play'); await h.ctx.close();
}, true);

test('REAL PLAY by touch: an act boss, then sky 100 → the ending tied by touch → credits', async () => {
  const h = await fresh({ init: `localStorage.setItem('hundred-skies-v2', JSON.stringify({ settings: { graphics: 'low' } }))`, query: 'tscale=4&unlock=1' }); const { page } = h;
  await page.evaluate(() => { window.__hs.params = new URLSearchParams('sky=10&tscale=4'); window.__hs.startSky(10); });
  const b = await flyBot(h, { maxMs: 1500000, until: (st) => st.state === 'result' });
  let s = await S(page); note.bossByTouch = { state: s.state, t: s.t, hearts: s.hearts, level: s.level, picks: b.picks || 0, timeout: !!b.timeout, won: s.won, sec: Math.round(b.ms / 1000) };
  ok(s.state === 'result' && s.won, 'the Signal Line was beaten by touch'); await shot(h, '14-boss-won');
  ok(/Pim/.test(await page.textContent('.result')), 'an act\'s end says the fittings go back to Pim');
  await page.evaluate(() => { window.__hs.startSky(100); window.__hs.skip(4); window.__hs.force(true); });
  await page.waitForFunction(() => window.__hs.skyId === 101 && window.__hs.state === 'play', null, { timeout: 15000 });
  await sleep(1500); await shot(h, '15-ending');
  ok(/hill/.test((await S(page)).caption), 'the ending opens over the hill');
  const e = await flyBot(h, { maxMs: 240000, until: (st) => st.state !== 'play' });
  await page.waitForFunction(() => window.__hs.state === 'credits', null, { timeout: 60000 });
  note.endingByTouch = { sec: Math.round(e.ms / 1000) };
  await shot(h, '16-credits');
  ok(await page.evaluate(() => window.__hs.save.ended === true), 'the ending is saved');
  ok(/Claude/.test(await page.textContent('.credits')), 'credits');
  await tap(page, 'title'); await sleep(400); ok((await S(page)).state === 'title', 'back to the title');
  noErrors(h, 'boss + ending'); await h.ctx.close();
}, true);

// ───────────────────────── runner ─────────────────────────
(async () => {
  if (!fs.existsSync(path.join(ROOT, 'dist/index.html'))) { console.log('building…'); const r = spawnSync('npx', ['vite', 'build'], { cwd: ROOT, stdio: 'inherit' }); if (r.status) process.exit(1); }
  // freeze the build: serve a private copy, so rebuilding dist/ mid-run cannot change what is being tested
  const frozen = fs.mkdtempSync(path.join(require('os').tmpdir(), 'skies-dist-')); fs.cpSync(path.join(ROOT, 'dist'), frozen, { recursive: true });
  const s = await L.serve(frozen); srv = s.srv; URL_BASE = s.url; browser = await L.launch();
  console.log(`\nA Hundred Skies e2e on ${DEVICE}  (${URL_BASE})`);
  let failed = 0;
  for (const t of tests) {
    if (ONLY && !t.name.toLowerCase().includes(ONLY.toLowerCase())) continue;
    if (QUICK && t.long) { console.log(`  skip  ${t.name}`); continue; }
    const t0 = Date.now();
    try { await t.fn(); console.log(`  PASS  ${t.name}  (${((Date.now() - t0) / 1000).toFixed(1)}s)`); results.push({ name: t.name, pass: true }); }
    catch (e) { failed++; console.log(`  FAIL  ${t.name}\n        ${String(e.message).split('\n')[0]}`); results.push({ name: t.name, pass: false, error: e.message }); }
    for (const c of open) await c.close().catch(() => {}); open.clear();
  }
  fs.writeFileSync(path.join(__dirname, `report-${DEVICE.replace(/\W+/g, '-').toLowerCase()}.json`), JSON.stringify({ device: DEVICE, results, note }, null, 2));
  console.log(`\n${results.length - failed}/${results.length} passed on ${DEVICE}`); console.log(JSON.stringify(note));
  await browser.close(); srv.close(); fs.rmSync(frozen, { recursive: true, force: true }); process.exit(failed ? 1 : 0);
})();
