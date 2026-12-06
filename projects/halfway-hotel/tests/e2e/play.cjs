// Playthrough bot: plays the whole game through the same input path a player uses — real taps
// on glints, rooms (canvas), the portrait ring, dialogue and buttons. It knows the answer
// (the solver's unique solution) but must enter it by touch.
//   node tests/e2e/play.cjs [--device "iPhone 13"] [--url http://localhost:4173] [--shots dir] [--until N]
const { chromium, devices } = require('playwright');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const DEVICE = arg('device', 'iPhone 13'), URL = arg('url', 'http://localhost:4173'), SHOTS = arg('shots', null), UNTIL = +arg('until', 99);
const fs = require('fs');

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices[DEVICE] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  const t0 = Date.now();
  await page.goto(URL + '/?fast&bot&dpr=' + arg('dpr', '1'), { waitUntil: 'load' });
  await page.waitForFunction(() => window.__hh && window.__hh.ready, null, { timeout: 30000 });
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  let shotN = 0;
  const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${String(++shotN).padStart(2, '0')}-${name}.png` }); };
  const tap = async (x, y) => { await page.touchscreen.tap(x, y); await page.waitForTimeout(60); };
  const st = () => page.evaluate(() => {
    const S = window.__hh.S;
    return { phase: S.phase, caseIdx: S.caseIdx, busy: S.busy, placed: S.placed, truth: S.c && S.c.truth, suspects: S.c && S.c.suspects,
      dlg: !document.querySelector('#dialogue').hidden, screen: !document.querySelector('#screen').hidden,
      screenText: document.querySelector('#screen').innerText.slice(0, 80), ring: !document.querySelector('#ring').hidden,
      accuse: !document.querySelector('#btn-accuse').disabled && !document.querySelector('#ledger').hidden,
      markers: window.__hh.markers() };
  });
  await shot('title');
  console.log('ready'); await page.click('text=Begin the night'); console.log('clicked');
  let solvedCases = 0, steps = 0, lastCase = -1, shotCase = -1;
  while (steps++ < 3000) {
    const s = await st();
    if (process.env.DBG && steps % 20 === 0) console.log(steps, s.phase, s.caseIdx, s.dlg, s.screen, s.busy, s.ring, JSON.stringify(s.placed), s.markers.filter(m=>m.kind.includes('glint')).length);
    if (s.caseIdx !== lastCase && s.phase !== 'title') { lastCase = s.caseIdx; }
    if (s.caseIdx + 1 > UNTIL) break;
    if (s.screen) {
      if (/Credits|Starring/i.test(s.screenText) || await page.$('#screen .credits')) { await shot('credits'); break; }
      const sign = await page.$('[data-sign]');
      if (sign && !s.dlg) { await shot('guestbook'); const bb = await sign.boundingBox(); await tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.waitForTimeout(400); continue; }
      if (!s.dlg) { if (/CLOSED/.test(s.screenText)) { solvedCases++; await shot(`case${s.caseIdx + 1}-closed`); } await tap(195, 300); await page.waitForTimeout(150); continue; }
    }
    if (s.dlg) { await page.locator('#dialogue').tap(); continue; }
    if (s.busy) { await page.waitForTimeout(100); continue; }
    if (s.phase === 'investigate') {
      if (shotCase !== s.caseIdx) { shotCase = s.caseIdx; await page.waitForTimeout(600); await shot(`case${s.caseIdx + 1}-investigate`); }
      const vp = page.viewportSize();
      const g = s.markers.find((m) => m.kind.includes('glint') && m.x > 10 && m.y > 10 && m.x < vp.width - 10 && m.y < vp.height - 60);
      if (g) { await tap(g.x, g.y); await page.waitForTimeout(300); continue; }
      await page.waitForTimeout(200); continue;
    }
    if (s.phase === 'deduce') {
      if (s.ring) { await page.waitForTimeout(100); continue; }
      const wrong = s.suspects.find((g) => s.placed[g] !== s.truth[g]);
      if (!wrong) {
        if (s.accuse) { await page.waitForTimeout(500); await shot(`case${s.caseIdx + 1}-solved-board`); { const bb = await page.locator('#btn-accuse').boundingBox(); await tap(bb.x + bb.width / 2, bb.y + bb.height / 2); } await page.waitForTimeout(300); continue; }
        await page.waitForTimeout(200); continue;
      }
      const room = s.truth[wrong];
      const p = await page.evaluate((r) => window.__hh.roomScreen(r), room);
      await tap(p.x, p.y);
      try { await page.waitForSelector('#ring:not([hidden]) .rb', { timeout: 3000 }); }
      catch (e) {
        const info = await page.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y); return { el: el && (el.id || el.className), S: window.__hh.S.phase, busy: window.__hh.S.busy, pick: window.__hh.pickRoom(x, y), ptr: window.__hh.ptr.slice(-4), dlg: document.querySelector('#dialogue').hidden, scr: document.querySelector('#screen').hidden }; }, [p.x, p.y]);
        console.log('ring did not open at', p, info); await shot('ring-fail'); throw e;
      }
      await page.waitForTimeout(250);
      { const bb = await page.locator(`#ring .rb[data-g="${wrong}"]`).boundingBox(); await tap(bb.x + bb.width / 2, bb.y + bb.height / 2); }
      await page.waitForTimeout(700);
      continue;
    }
    if (s.phase === 'ending') { await page.waitForTimeout(150); continue; }
    await page.waitForTimeout(150);
  }
  const final = await page.evaluate(() => ({ solved: window.__hh.data.solved, finished: window.__hh.data.finished }));
  console.log(JSON.stringify({ device: DEVICE, seconds: Math.round((Date.now() - t0) / 1000), steps, solved: final.solved, finished: final.finished, errors }));
  await browser.close();
  if (errors.length || (UNTIL >= 6 && !final.finished)) process.exit(1);
})();
