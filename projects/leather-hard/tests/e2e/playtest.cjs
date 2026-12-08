// Self-run playtest for Leather Hard. It plays room 1-1 with real taps (the dialogue, the slumps, the exit), a real touch
// pull held for its aim preview, and a page-dispatched flick for the dodge; then it captures the key screens into
// tests/e2e/playtest/. Serve the frozen build first (npm run build, then npm run preview). Usage: node tests/e2e/playtest.cjs
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = path.join(__dirname, 'playtest');
const f2 = (n) => n.toFixed(2);
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/GPU stall/.test(m.text())) errors.push('console ' + m.text()); });
  const shot = (name) => page.screenshot({ path: path.join(OUT, name) });
  const snap = () => page.evaluate(() => window.__lh.snap());
  const center = async (sel) => { const b = await (await page.waitForSelector(sel, { state: 'visible', timeout: 5000 })).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const tapEl = async (sel) => { const c = await center(sel); await page.touchscreen.tap(c.x, c.y); };
  const screenOf = (x, z) => page.evaluate(([x, z]) => window.__lh.screenOf(x, z), [x, z]);

  await page.goto('http://localhost:4174/?test', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__lh && window.__lh.snap().mode === 'title', null, { timeout: 30000 });
  await sleep(900);
  await shot('pt-01-title.png');
  console.log('title ok');

  // Start, then read the opening lines by tapping the dialogue box (a player's tap advances it)
  await tapEl('#btn-start');
  await page.waitForFunction(() => window.__lh.snap().mode === 'room', null, { timeout: 8000 });
  await sleep(700);
  await shot('pt-02-opening-line1.png');
  let lines = 0;
  while (await page.evaluate(() => !document.getElementById('dialog').hidden) && lines < 10) {
    await tapEl('#dialog');
    lines++;
    await sleep(250);
  }
  console.log('opening lines advanced by tapping:', lines);
  await sleep(400);

  // Squish the three slumps by tapping each one on screen (real taps)
  for (let round = 0; round < 6; round++) {
    const s = await snap();
    const alive = s.foes.filter((e) => e.alive);
    if (!alive.length) break;
    const e = alive[0];
    const p = await screenOf(e.x, e.z);
    await page.touchscreen.tap(p.x, p.y);
    if (round === 0) { await sleep(120); await shot('pt-03-tap-slump.png'); }
    await page.waitForFunction((id) => !window.__lh.snap().foes.find((x) => x.id === id)?.alive, e.id, { timeout: 9000 }).catch(() => {});
    console.log('squish round', round, e.kind, e.id, 'alive now', (await snap()).foes.filter((x) => x.alive).length);
  }

  // Dodge: a quick flick across the floor (page-dispatched pointer events; the emulator is too slow for a real flick)
  {
    const s = await snap();
    const a = await screenOf(s.player.x, s.player.z);
    const b = await screenOf(s.player.x + 1.5, s.player.z);
    await page.evaluate(([a, b]) => {
      const stage = document.getElementById('stage');
      const init = (x, y) => ({ pointerId: 9, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1, clientX: x, clientY: y, bubbles: true, cancelable: true });
      stage.dispatchEvent(new PointerEvent('pointerdown', init(a.x, a.y)));
      for (let i = 1; i <= 3; i++) window.dispatchEvent(new PointerEvent('pointermove', init(a.x + ((b.x - a.x) * i) / 3, a.y + ((b.y - a.y) * i) / 3)));
      window.dispatchEvent(new PointerEvent('pointerup', init(b.x, b.y)));
    }, [a, b]);
    await sleep(120);
    await shot('pt-04-dodge.png');
    console.log('dodge sent; player now', f2((await snap()).player.x), f2((await snap()).player.z));
  }
  await sleep(700);

  // Sling: a real touch pull, held on screen for the aim preview, then released
  {
    const s = await snap();
    const a = await screenOf(s.player.x, s.player.z);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y }] });
    await sleep(350);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + 10, y: a.y + 70 }] });
    await sleep(300);
    await shot('pt-05-pull-aim.png');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(300);
    console.log('slip after pull', (await snap()).slip);
  }

  // Win 1-1: the exit opens once the slumps are dead; walk onto it with a tap
  const won = await (async () => {
    for (let i = 0; i < 4; i++) {
      const s = await snap();
      if (s.card) return true;
      if (s.foes.some((e) => e.alive && e.kind === 'slump')) {
        const e = s.foes.find((x) => x.alive && x.kind === 'slump');
        const p = await screenOf(e.x, e.z);
        await page.touchscreen.tap(p.x, p.y);
        await sleep(2500);
      } else {
        const p = await screenOf(5.5, 8.5);
        await page.touchscreen.tap(p.x, p.y);
        await sleep(3500);
      }
    }
    return (await snap()).card;
  })();
  console.log('1-1 won by real taps:', won);
  await sleep(600);
  await shot('pt-06-card-1-1.png');
  const cardText = await page.evaluate(() => ['card-kicker', 'card-title', 'card-sub'].map((id) => document.getElementById(id).textContent));
  console.log('card text', JSON.stringify(cardText));

  // Next room
  if (won) {
    await tapEl('#card-go');
    await page.waitForFunction(() => window.__lh.snap().room !== '1-1', null, { timeout: 8000 }).catch(() => {});
    await sleep(800);
    const sn = await snap();
    console.log('after card, room', sn.room, 'mode', sn.mode, 'dialog', sn.dialog);
    while (await page.evaluate(() => !document.getElementById('dialog').hidden)) { await tapEl('#dialog'); await sleep(250); }
    await sleep(500);
    await shot('pt-07-room-next.png');
  }

  // Hint tier 3 in the current room
  await tapEl('#hint');
  await sleep(150);
  await tapEl('#hint');
  await sleep(150);
  await tapEl('#hint');
  await sleep(300);
  await shot('pt-08-hint-tier3.png');
  await tapEl('#hint');
  await sleep(200);

  // Pause, then settings
  await tapEl('#pause-btn');
  await sleep(400);
  await shot('pt-09-pause.png');
  await tapEl('#pause-settings');
  await sleep(400);
  await shot('pt-10-settings.png');
  await tapEl('#set-close');
  await sleep(300);
  await tapEl('#pause-resume');
  await sleep(300);

  // Boss room 1-B at its start (real screen, nothing played)
  await page.evaluate(() => window.__lh.goto('1-B', false, 1));
  await sleep(300);
  await tapEl('#dialog').catch(() => {});
  await page.evaluate(() => window.__lh.skip());
  await sleep(500);
  await shot('pt-11-boss-1B.png');

  // Shelf 2 boss room 2-B (Vera Vase) at its start
  await page.evaluate(() => window.__lh.goto('2-B', false, 1));
  await sleep(300);
  await page.evaluate(() => window.__lh.skip());
  await sleep(500);
  await shot('pt-12-boss-2B.png');

  console.log('page errors:', errors.length, errors.slice(0, 5).join(' | '));
  await browser.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
