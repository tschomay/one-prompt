// End-to-end suite for Leather Hard. It drives the built game on an emulated phone. Taps and drags go in through the
// game's own gesture code; each room is replayed from its stored solution through the live sim (the ?test hook).
// Serve the frozen build first: npm run build, then npm run preview (port 4174). Usage: node tests/e2e/suite.cjs "iPhone 13"

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { chromium, devices } = require('playwright');

const device = process.argv[2] || 'iPhone 13';
const tag = device.replace(/\s+/g, '');
const URL = process.env.LH_URL || 'http://localhost:4174/?test';
const SHOTS = path.join(__dirname, 'shots', tag);
const RESULTS = path.join(__dirname, `results-${tag}.json`);
const DIST = path.join(__dirname, '..', '..', 'dist');
const SRC = path.join(__dirname, '..', '..', 'src');
const solutions = require('../../src/logic/solutions.json');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];
const checks = [];
let firstFrame = 0;

function expect(ok, msg) {
  if (!ok) throw new Error(msg);
}

async function check(name, fn) {
  const t0 = Date.now();
  try {
    const detail = (await fn()) || '';
    checks.push({ name, ok: true, detail, ms: Date.now() - t0 });
    console.log(`PASS  ${name}${detail ? ` — ${detail}` : ''}`);
  } catch (e) {
    checks.push({ name, ok: false, detail: e.message, ms: Date.now() - t0 });
    console.log(`FAIL  ${name} — ${e.message}`);
  }
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

async function until(fn, { timeout = 5000, every = 100 } = {}) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const v = await fn();
    if (v) return v;
    await sleep(every);
  }
  return null;
}

const snap = (page) => page.evaluate(() => window.__lh.snap());

// How close an enemy comes to the straight route from a to b (a slump that touches Wedge knocks it off the walk).
function segmentGap(a, b, e) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((e.x - a.x) * dx + (e.z - a.z) * dz) / l2));
  return Math.hypot(a.x + t * dx - e.x, a.z + t * dz - e.z);
}

async function ready(page) {
  await page.waitForFunction(() => window.__lh && window.__lh.snap().mode === 'title', null, { timeout: 30000 });
}

// A fresh phone for each check: its own storage, its own page, the device's own pixel ratio.
async function open(browser, init) {
  const ctx = await browser.newContext({ ...devices[device] });
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error' && !/GPU stall/.test(m.text())) errors.push(`${tag}: ${m.text()}`);
  });
  page.on('pageerror', (e) => errors.push(`${tag} pageerror: ${e.message}`));
  if (init) await page.addInitScript(init);
  const t0 = Date.now();
  await page.goto(URL, { waitUntil: 'load' });
  await ready(page);
  return { ctx, page, ready: Date.now() - t0 };
}

// A real tap on a visible control, at its centre.
async function tap(page, sel) {
  const el = await page.waitForSelector(sel, { state: 'visible', timeout: 5000 });
  const b = await el.boundingBox();
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
}

async function screenOf(page, x, z) {
  return page.evaluate(([x, z]) => window.__lh.screenOf(x, z), [x, z]);
}

// Start a run and skip the opening lines, so Wedge is ready to play.
async function startRoom(page) {
  await tap(page, '#btn-start');
  const inRoom = await until(async () => (await snap(page)).mode === 'room', { timeout: 8000 });
  expect(inRoom, 'no room after Start');
  await page.evaluate(() => window.__lh.skip());
  await sleep(250);
}

async function main() {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const started = Date.now();
  fs.mkdirSync(SHOTS, { recursive: true });

  await check('title: loads to the title; Start and Settings show; no Continue without a saved run', async () => {
    const { ctx, page, ready: ms } = await open(browser);
    firstFrame = ms;
    expect((await snap(page)).mode === 'title', 'not on the title');
    expect(await page.isVisible('#btn-start'), 'Start is hidden');
    expect(await page.isVisible('#btn-settings'), 'Settings is hidden');
    expect(!(await page.isVisible('#btn-continue')), 'Continue shows with no saved run');
    await sleep(900);
    await page.screenshot({ path: path.join(SHOTS, '01-title.png') });
    await ctx.close();
    return `ready in ${ms} ms`;
  });

  await check('start: Start opens room 1-1, and its opening lines are captioned', async () => {
    const { ctx, page } = await open(browser);
    await tap(page, '#btn-start');
    const inRoom = await until(async () => (await snap(page)).mode === 'room', { timeout: 8000 });
    expect(inRoom, 'no room after Start');
    const captioned = await until(
      () => page.evaluate(() => (document.getElementById('dialog-text')?.textContent || '').trim().length > 0),
      { timeout: 4000 },
    );
    expect(captioned, 'no caption on the opening lines');
    await sleep(500);
    await page.screenshot({ path: path.join(SHOTS, '02-room-1-1-opening.png') });
    await ctx.close();
    return 'caption shown';
  });

  await check('tap precision: every floor tile of all 16 rooms maps back to itself under a tap', async () => {
    const { ctx, page } = await open(browser);
    const rooms = Object.keys(solutions.rooms);
    const result = await page.evaluate((ids) => {
      let tiles = 0;
      let worst = 0;
      const miss = [];
      for (const id of ids) {
        window.__lh.goto(id, false, 1);
        for (const f of window.__lh.floors()) {
          tiles++;
          const p = window.__lh.screenOf(f.x, f.z);
          const g = window.__lh.groundAtScreen(p.x, p.y);
          const d = g ? Math.hypot(g.x - f.x, g.z - f.z) : Infinity;
          worst = Math.max(worst, d);
          if (d > 0.5) miss.push(`${id} ${f.x},${f.z}`);
        }
      }
      return { tiles, worst, miss };
    }, rooms);
    await ctx.close();
    expect(result.miss.length === 0, `${result.miss.length} tiles miss, e.g. ${result.miss.slice(0, 4).join('; ')}`);
    return `${result.tiles} tiles in ${rooms.length} rooms; worst miss ${result.worst.toFixed(3)} tiles`;
  });

  await check('tap to walk: five real taps walk Wedge onto the tile under each finger', async () => {
    const { ctx, page } = await open(browser);
    await startRoom(page);
    const floors = await page.evaluate(() => window.__lh.floors());
    const trials = [];
    const used = [];
    const at = (p) => (p ? `${p.x.toFixed(2)},${p.z.toFixed(2)}` : 'nothing');
    for (let i = 0; i < 5; i++) {
      // Each target is chosen from the live state, because the slumps wander. An enemy within 0.9 tiles of a tap takes
      // the tap as an attack (tap priority), so none may sit within 1.3 tiles of the target. A slump that touches Wedge
      // knocks it off the walk, so of the tiles that pass, the one whose route keeps the most room from the slumps wins.
      const s = await snap(page);
      let f = null;
      let roomiest = -1;
      for (const t of floors) {
        const d = Math.hypot(t.x - s.player.x, t.z - s.player.z);
        if (d <= 1.2 || d >= 4.5) continue;
        if (!used.every((u) => Math.hypot(u.x - t.x, u.z - t.z) > 0.5)) continue;
        if (!s.foes.every((e) => !e.alive || Math.hypot(e.x - t.x, e.z - t.z) > 1.3)) continue;
        const room = Math.min(9, ...s.foes.filter((e) => e.alive).map((e) => segmentGap(s.player, t, e)));
        if (room > roomiest) {
          roomiest = room;
          f = t;
        }
      }
      expect(f, `no clear tile near Wedge for tap ${i + 1}`);
      used.push(f);
      const p = await screenOf(page, f.x, f.z);
      const ground = await page.evaluate(([x, y]) => window.__lh.groundAtScreen(x, y), [p.x, p.y]);
      await page.touchscreen.tap(p.x, p.y);
      const hit = await until(
        async () => {
          const now = await snap(page);
          return Math.hypot(now.player.x - f.x, now.player.z - f.z) < 0.3;
        },
        { timeout: 5000 },
      );
      const after = await snap(page);
      trials.push({ ok: !!hit, target: `${f.x},${f.z}`, ground: at(ground), from: at(s.player), end: at(after.player), lost: s.lumps - after.lumps });
      await sleep(150);
    }
    await ctx.close();
    const missed = trials.filter((t) => !t.ok);
    expect(
      missed.length === 0,
      `reached ${trials.length - missed.length} of 5; ${missed.map((t) => `target ${t.target}: tap hit ground ${t.ground}, Wedge went from ${t.from} and stopped at ${t.end} after losing ${t.lost} lump(s)`).join('; ')}`,
    );
    return '5 of 5 tiles reached';
  });

  await check('tap priority: a tap on a squishable enemy attacks it instead of walking', async () => {
    const { ctx, page } = await open(browser);
    await startRoom(page);
    const s0 = await snap(page);
    const foe = s0.foes.find((e) => e.alive && (e.kind === 'slump' || e.kind === 'bisque'));
    expect(foe, 'no slump or bisque alive at the start of 1-1');
    const p = await screenOf(page, foe.x, foe.z);
    await page.touchscreen.tap(p.x, p.y);
    const gone = await until(
      async () => {
        const s = await snap(page);
        return s.foes.some((e) => e.id === foe.id && !e.alive);
      },
      { timeout: 8000 },
    );
    await ctx.close();
    expect(gone, `the ${foe.kind} was not squished by one tap`);
    return `${foe.kind} squished by one tap`;
  });

  await check('swipe: a flick (down, move, up) rolls Wedge toward it', async () => {
    const { ctx, page } = await open(browser);
    await startRoom(page);
    const s0 = await snap(page);
    const floors = await page.evaluate(() => window.__lh.floors());
    const cx = floors.reduce((a, f) => a + f.x, 0) / floors.length;
    const cz = floors.reduce((a, f) => a + f.z, 0) / floors.length;
    let dx = cx - s0.player.x;
    let dz = cz - s0.player.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    const a = await screenOf(page, s0.player.x, s0.player.z);
    const b = await screenOf(page, s0.player.x + dx * 1.5, s0.player.z + dz * 1.5);
    // The flick is one finger, down, a move and up, sent from the page in one step. Sent one input call at a time, the
    // emulator's round trips alone take 200-300 ms, the whole swipe window, so the harness would time the flick instead
    // of the finger. The game's gesture code still reads these events: the flick is far under 300 ms, so it is a swipe.
    await page.evaluate(
      ([a, b]) => {
        const stage = document.getElementById('stage');
        const init = (x, y) => ({ pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1, clientX: x, clientY: y, bubbles: true, cancelable: true });
        stage.dispatchEvent(new PointerEvent('pointerdown', init(a.x, a.y)));
        for (let i = 1; i <= 3; i++) {
          window.dispatchEvent(new PointerEvent('pointermove', init(a.x + ((b.x - a.x) * i) / 3, a.y + ((b.y - a.y) * i) / 3)));
        }
        window.dispatchEvent(new PointerEvent('pointerup', init(b.x, b.y)));
      },
      [a, b],
    );
    await sleep(500);
    const s1 = await snap(page);
    await ctx.close();
    const along = (s1.player.x - s0.player.x) * dx + (s1.player.z - s0.player.z) * dz;
    expect(along > 0.5, `Wedge moved ${along.toFixed(2)} tiles toward the flick`);
    return `Wedge moved ${along.toFixed(2)} tiles along the flick`;
  });

  await check('pull and release: pulling back and letting go slings a slip', async () => {
    const { ctx, page } = await open(browser);
    await startRoom(page);
    const s0 = await snap(page);
    const a = await screenOf(page, s0.player.x, s0.player.z);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(a.x, a.y + 45, { steps: 3 });
    await page.mouse.move(a.x, a.y + 95, { steps: 4 });
    await sleep(420);
    await page.mouse.up();
    const after = await until(
      async () => {
        const s = await snap(page);
        return s.slip < s0.slip ? s : null;
      },
      { timeout: 1500 },
    );
    await ctx.close();
    expect(after, `slips stayed at ${s0.slip}`);
    return `slips ${s0.slip} -> ${after.slip}`;
  });

  await check('hints: three tiers in turn, and asking for a hint never changes the room', async () => {
    const { ctx, page } = await open(browser);
    await startRoom(page);
    const before = await snap(page);
    const tiers = [];
    for (let i = 0; i < 3; i++) {
      await tap(page, '#hint');
      await sleep(200);
      tiers.push(await page.textContent('#hint-tier'));
    }
    const text3 = await page.textContent('#hint-text');
    await page.screenshot({ path: path.join(SHOTS, '03-hint-tier-3.png') });
    const after = await snap(page);
    await ctx.close();
    expect(tiers[0].includes('1 of 3') && tiers[1].includes('2 of 3') && tiers[2].includes('3 of 3'), `tiers read ${tiers.join(' / ')}`);
    expect(text3.startsWith('Next:'), `tier 3 reads "${text3}"`);
    expect(after.mode === 'room' && after.room === before.room && after.status === 'play', 'a hint changed the room');
    return `three tiers; tier 3 reads "${text3.slice(0, 48)}"`;
  });

  await check('pause: opens over the room, resumes, and quits to the title', async () => {
    const { ctx, page } = await open(browser);
    await startRoom(page);
    await tap(page, '#pause-btn');
    const opened = (await snap(page)).pause;
    await tap(page, '#pause-resume');
    const resumed = !(await snap(page)).pause;
    await tap(page, '#pause-btn');
    await tap(page, '#pause-title');
    const titled = (await snap(page)).mode === 'title';
    await ctx.close();
    expect(opened && resumed && titled, `opened ${opened}, resumed ${resumed}, quit to title ${titled}`);
    return 'open, resume, quit to title';
  });

  await check('settings: every changed setting survives a reload and shows its saved value', async () => {
    const { ctx, page } = await open(browser);
    await tap(page, '#btn-settings');
    await tap(page, '#set-calm');
    await tap(page, '#set-lefty');
    await page.selectOption('#set-captions', 'largest');
    await page.selectOption('#set-graphics', 'soft');
    await page.screenshot({ path: path.join(SHOTS, '04-settings.png') });
    await tap(page, '#set-close');
    await page.reload({ waitUntil: 'load' });
    await ready(page);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('leather-hard.settings.v1')));
    const body = await page.evaluate(() => ({
      captions: document.body.dataset.captions,
      lefty: document.body.classList.contains('lefty'),
    }));
    await tap(page, '#btn-settings');
    const shown = await page.evaluate(() => ({
      calm: document.getElementById('set-calm').checked,
      lefty: document.getElementById('set-lefty').checked,
      captions: document.getElementById('set-captions').value,
      graphics: document.getElementById('set-graphics').value,
    }));
    await ctx.close();
    expect(saved.calm === true && saved.lefty === true && saved.captions === 'largest' && saved.graphics === 'soft', `saved ${JSON.stringify(saved)}`);
    expect(body.captions === 'largest' && body.lefty, `body ${JSON.stringify(body)}`);
    expect(shown.calm && shown.lefty && shown.captions === 'largest' && shown.graphics === 'soft', `sheet ${JSON.stringify(shown)}`);
    return 'reduce motion, left hand, largest captions, soft graphics: all kept';
  });

  await check('captions: largest captions render at 1.45 times the standard size', async () => {
    const { ctx, page } = await open(browser);
    await startRoom(page);
    const sizes = await page.evaluate(() => {
      const el = document.getElementById('dialog-text');
      document.body.dataset.captions = 'standard';
      const std = parseFloat(getComputedStyle(el).fontSize);
      document.body.dataset.captions = 'largest';
      const big = parseFloat(getComputedStyle(el).fontSize);
      document.body.dataset.captions = 'standard';
      return { std, big };
    });
    await ctx.close();
    expect(Math.abs(sizes.big / sizes.std - 1.45) < 0.01, `standard ${sizes.std}px, largest ${sizes.big}px`);
    return `${sizes.std.toFixed(1)} px -> ${sizes.big.toFixed(1)} px`;
  });

  await check('left-hand layout: the bottom row of the room HUD mirrors', async () => {
    const { ctx, page } = await open(browser);
    await startRoom(page);
    const dir = () => page.evaluate(() => getComputedStyle(document.getElementById('hud-bottom')).flexDirection);
    const before = await dir();
    await tap(page, '#pause-btn');
    await tap(page, '#pause-settings');
    await tap(page, '#set-lefty');
    await tap(page, '#set-close');
    await tap(page, '#pause-resume');
    const after = await dir();
    await ctx.close();
    expect(before === 'row' && after === 'row-reverse', `flex direction ${before} -> ${after}`);
    return `${before} -> ${after}`;
  });

  await check('crack: a hit cracks Wedge, which returns to the last checkpoint with full lumps', async () => {
    const { ctx, page } = await open(browser);
    await startRoom(page);
    await page.evaluate(() => window.__lh.hurt());
    const shown = await until(() => page.evaluate(() => !document.getElementById('crack').hidden), { timeout: 1500 });
    const back = await until(
      async () => {
        const s = await snap(page);
        return s.status === 'play' && s.lumps === 3;
      },
      { timeout: 4000 },
    );
    await ctx.close();
    expect(shown, 'no crack shown');
    expect(back, 'Wedge did not return to the checkpoint with full lumps');
    return 'crack shown; back at the checkpoint with 3 lumps';
  });

  await check('solutions: every room is won by its stored solution through the live sim', async () => {
    const { ctx, page } = await open(browser);
    const order = [...Object.keys(solutions.rooms).filter((id) => id !== '4-K'), '4-K'];
    const results = await page.evaluate(
      (list) =>
        list.map(([id, sol]) => {
          window.__lh.goto(id, !!sol.assist, sol.seed);
          const s = window.__lh.runSolution(sol);
          return { id, ok: s.status === 'won' || (id === '4-K' && s.ending === 'intro'), status: s.status, ending: s.ending };
        }),
      order.map((id) => [id, solutions.rooms[id]]),
    );
    await ctx.close();
    const failed = results.filter((r) => !r.ok);
    expect(failed.length === 0, `not won: ${failed.map((r) => `${r.id} (${r.status}, ${r.ending})`).join(', ')}`);
    return `${results.length} rooms won (4-K counts as won once its finale opens)`;
  });

  await check('card: a won room shows its card', async () => {
    const { ctx, page } = await open(browser);
    const sol = solutions.rooms['1-1'];
    await page.evaluate(
      ([sol]) => {
        window.__lh.goto('1-1', false, sol.seed);
        window.__lh.runSolution(sol);
      },
      [sol],
    );
    const card = await until(async () => (await snap(page)).card, { timeout: 3000 });
    await sleep(500);
    await page.screenshot({ path: path.join(SHOTS, '05-card-1-1.png') });
    await ctx.close();
    expect(card, 'no card after 1-1 was won');
    return 'card shown after 1-1';
  });

  await check('finale: the countdown runs, a drag shapes the figure, the door shuts, and credits return to a clean title', async () => {
    const { ctx, page } = await open(browser);
    const sol = solutions.rooms['4-K'];
    await page.evaluate(
      ([sol]) => {
        window.__lh.goto('4-K', false, sol.seed);
        window.__lh.runSolution(sol);
      },
      [sol],
    );
    const intro = await until(async () => (await snap(page)).ending === 'intro', { timeout: 4000 });
    expect(intro, 'the finale did not open');
    await page.evaluate(() => window.__lh.skip());
    const counting = await until(async () => (await snap(page)).ending === 'count', { timeout: 6000 });
    expect(counting, 'the countdown did not start');
    const vp = page.viewportSize();
    await page.mouse.move(vp.width / 2, vp.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(vp.width / 2 + 70, vp.height * 0.5 - 25, { steps: 8 });
    await page.mouse.up();
    await sleep(300);
    const pulled = (await snap(page)).pulled;
    await page.screenshot({ path: path.join(SHOTS, '06-finale-drag.png') });
    const door = await until(async () => (await snap(page)).ending === 'door', { timeout: 45000, every: 200 });
    expect(door, 'the countdown did not end in the door');
    const outro = await until(async () => (await snap(page)).ending === 'outro', { timeout: 6000 });
    expect(outro, 'the door did not shut into the outro');
    await page.evaluate(() => window.__lh.skip());
    const credits = await until(async () => (await snap(page)).mode === 'credits', { timeout: 4000 });
    expect(credits, 'no credits after the outro');
    await sleep(500);
    await page.screenshot({ path: path.join(SHOTS, '07-credits.png') });
    await tap(page, '#credits-again');
    const titled = await until(async () => (await snap(page)).mode === 'title', { timeout: 4000 });
    const noContinue = !(await page.isVisible('#btn-continue'));
    await ctx.close();
    expect(pulled > 0, `the drag did not shape the figure (pulled ${pulled})`);
    expect(titled && noContinue, `credits did not return to a clean title (title ${titled}, no Continue ${noContinue})`);
    return `drag pulled ${pulled.toFixed(2)}; door; credits; title with no saved run`;
  });

  await check('reduce motion: a room runs to its stored solution with reduce motion on', async () => {
    const { ctx, page } = await open(browser, "localStorage.setItem('leather-hard.settings.v1', JSON.stringify({ calm: true }))");
    const sol = solutions.rooms['1-2'];
    const s = await page.evaluate(
      ([sol]) => {
        window.__lh.goto('1-2', false, sol.seed);
        return window.__lh.runSolution(sol);
      },
      [sol],
    );
    await ctx.close();
    expect(s.status === 'won', `status ${s.status}`);
    return 'won 1-2 with reduce motion on';
  });

  await check('sound off: a room plays through, and no audio context is made, even on a tap', async () => {
    const init = [
      "localStorage.setItem('leather-hard.settings.v1', JSON.stringify({ sound: false }));",
      'window.__audio = 0;',
      'const AC = window.AudioContext || window.webkitAudioContext;',
      'if (AC) { const Counted = function (...a) { window.__audio++; return new AC(...a); }; Counted.prototype = AC.prototype; window.AudioContext = Counted; window.webkitAudioContext = Counted; }',
    ].join(' ');
    const { ctx, page } = await open(browser, init);
    await tap(page, '#btn-start');
    await sleep(300);
    const sol = solutions.rooms['1-1'];
    const s = await page.evaluate(
      ([sol]) => {
        window.__lh.goto('1-1', false, sol.seed);
        return window.__lh.runSolution(sol);
      },
      [sol],
    );
    const made = await page.evaluate(() => window.__audio);
    await ctx.close();
    expect(s.status === 'won', `status ${s.status}`);
    expect(made === 0, `${made} audio context(s) made with sound off`);
    return 'won 1-1 with no audio context';
  });

  await check('HDR sanity: no float or HDR render targets and no tone mapping in the source', async () => {
    const files = walk(SRC).filter((f) => f.endsWith('.js'));
    const hits = [];
    for (const f of files) {
      const m = fs.readFileSync(f, 'utf8').match(/HalfFloatType|FloatType|RGBA16F|RGBA32F|ACESFilmicToneMapping|AgXToneMapping|ReinhardToneMapping|CineonToneMapping|LinearToneMapping/);
      if (m) hits.push(`${path.relative(SRC, f)}: ${m[0]}`);
    }
    expect(hits.length === 0, hits.join('; '));
    return `${files.length} source files scanned; no float targets or tone mapping`;
  });

  await check('budget: the built payload is under 15 MB, and the first frame came in under 5 s', async () => {
    const files = walk(DIST);
    const bytes = files.reduce((n, f) => n + fs.statSync(f).size, 0);
    const gzip = files
      .filter((f) => /\.(js|css|html)$/.test(f))
      .reduce((n, f) => n + zlib.gzipSync(fs.readFileSync(f)).length, 0);
    expect(bytes < 15 * 1024 * 1024, `payload ${bytes} bytes`);
    expect(firstFrame > 0 && firstFrame < 5000, `first frame at ${firstFrame} ms`);
    return `payload ${(bytes / 1024).toFixed(0)} KB, ${(gzip / 1024).toFixed(0)} KB gzip; first frame ${firstFrame} ms, unthrottled`;
  });

  await check('frame rate: frames keep coming in a room (software GL here, so reported, not judged)', async () => {
    const { ctx, page } = await open(browser);
    await startRoom(page);
    const fps = await page.evaluate(
      () =>
        new Promise((resolve) => {
          let n = 0;
          const t0 = performance.now();
          const tick = () => {
            n++;
            const dt = performance.now() - t0;
            if (dt < 3000) requestAnimationFrame(tick);
            else resolve(n / (dt / 1000));
          };
          requestAnimationFrame(tick);
        }),
    );
    await ctx.close();
    expect(fps > 5, `only ${fps.toFixed(1)} frames a second`);
    return `${fps.toFixed(0)} fps on software GL (a phone is the real test)`;
  });

  await browser.close();
  const summary = {
    device,
    url: URL,
    started: new Date(started).toISOString(),
    seconds: (Date.now() - started) / 1000,
    passed: checks.filter((c) => c.ok).length,
    total: checks.length,
    errors: errors.slice(0, 30),
    checks,
  };
  fs.writeFileSync(RESULTS, JSON.stringify(summary, null, 2) + '\n');
  console.log(`\n${summary.passed} of ${summary.total} checks passed on ${device}; ${errors.length} console or page error(s); ${summary.seconds.toFixed(0)} s`);
  process.exitCode = summary.passed === summary.total && errors.length === 0 ? 0 : 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
