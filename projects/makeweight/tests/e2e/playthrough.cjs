// The playthrough bot: plays the ENTIRE game from the title screen to the credits using only real
// touch input (CDP touch events): taps through captions and chapter cards, drags pieces onto pans and
// terraces. To decide what to do it reads the live state and asks the same BFS the hint uses, so it
// recovers if a drag lands somewhere unexpected. Fails on console errors, refused/ignored drags it
// can't recover from, or a dead-end state.
const { launch, tap, drag, snapshot, nodePoint, waitIdle } = require('./lib.cjs');

(async () => {
  const device = process.argv[2] || 'iPhone 13';
  const fast = process.argv.includes('--reduced');
  const t0 = Date.now();
  const { browser, page, cdp, errors } = await launch(device, { query: '', reduced: fast });
  const W = await page.evaluate(() => window.innerWidth);
  const H = await page.evaluate(() => window.innerHeight);
  await page.waitForTimeout(2500);
  await page.evaluate(() => { try { localStorage.clear(); } catch {} });
  await page.reload();
  await page.waitForTimeout(2500);
  const fromArg = process.argv.find((a) => a.startsWith('--from='));
  if (fromArg) {
    // resume from a puzzle: mark everything before it solved, then Continue
    const from = fromArg.slice(7);
    await page.evaluate((from) => {
      const order = ['1-1', '1-2', '1-3', '1-4', '2-1', '2-2', '2-3', '2-4', '3-1', '3-2', '3-3', '3-4', '4-1', '4-2', '4-3', '4-4', '5-1', '5-2', '5-3'];
      localStorage.setItem('makeweight.v1', JSON.stringify({ solved: order.slice(0, order.indexOf(from)), current: from, seenIntro: [], settings: {} }));
    }, from);
    await page.reload();
    await page.waitForTimeout(2500);
    await page.click('button[data-a=continue]');
  } else {
    // title → Play
    await page.click('button[data-a=new]');
  }
  const solved = [];
  let stalls = 0;
  let lastKey = '';
  let refusals = 0;
  let untilHit = false;
  for (let step = 0; step < 4000; step++) {
    const s = await snapshot(page);
    const ui = await page.evaluate(() => ({ credits: !!document.querySelector('.credits'), card: !!document.querySelector('.chapter-card'), caption: document.querySelector('#captions')?.classList.contains('on'), title: !!document.querySelector('.title-logo') }));
    if (ui.credits) { console.log('reached credits'); break; }
    if (ui.card) { await tap(page, cdp, W / 2, H / 2); await page.waitForTimeout(500); continue; }
    if (ui.caption || s.story) { await tap(page, cdp, W / 2, H - 70); await page.waitForTimeout(fast ? 60 : 140); continue; }
    if (s.mode !== 'play') { await page.waitForTimeout(150); continue; }
    if (s.busy) { await page.waitForTimeout(80); continue; }
    if (s.solved) { await page.waitForTimeout(200); continue; }
    const key = s.id + '|' + s.at.join(',') + '|' + s.pos.join(',');
    if (key === lastKey) { if (++stalls > 25) throw new Error(`stalled on ${s.id} at ${key}`); } else stalls = 0;
    lastKey = key;
    const untilArg = process.argv.find((a) => a.startsWith('--until='));
    if (untilArg && s.id === untilArg.slice(8)) { console.log(`reached ${s.id}: stopping (--until)`); untilHit = true; break; }
    if (!solved.includes(s.id)) { solved.push(s.id); console.log(`  playing ${s.id} (${((Date.now() - t0) / 1000).toFixed(0)}s)`); }
    const h = await page.evaluate(() => window.__mw.puzzle.hint());
    if (h.deadEnd) throw new Error(`dead end on ${s.id}`);
    if (!h.move) { await page.waitForTimeout(150); continue; }
    const f = s.figs[h.move.e];
    const t = nodePoint(s, h.move.to);
    const before = s.moves;
    await drag(page, cdp, f.x, f.y, t.x, t.y, 8);
    await waitIdle(page);
    const after = await page.evaluate(() => window.__mw.puzzle?.moves ?? -1);
    if (after === before && !(await page.evaluate(() => window.__mw.puzzle.solved))) refusals++;
  }
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  const credits = await page.evaluate(() => !!document.querySelector('.credits'));
  console.log(`${device}: ${solved.length} puzzles played, credits ${credits}, ${refusals} drags that didn't land first time, ${secs}s`);
  if (errors.length) { console.log('CONSOLE:\n' + errors.join('\n')); }
  await browser.close();
  process.exit((credits || untilHit) && !errors.length ? 0 : 1);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
