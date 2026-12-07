// Playthrough bot: completes the whole game through the same taps a player makes, following each
// chapter's stored reference solution. Records screenshots of every scene and any console error.
// Usage: node tests/e2e/play.cjs [iphone|pixel|both]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const H = require('./helpers.cjs');

const OUT = path.join(__dirname, 'shots');
fs.mkdirSync(OUT, { recursive: true });
let CHAPTERS;
let parseReference;

async function playDevice(browser, which, report) {
  const { ctx, page, errors } = await H.newPhone(browser, which);
  const tag = which;
  await H.openGame(page);
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, `${tag}-title.png`) });
  await H.begin(page);
  await H.finishCaptions(page);
  for (let c = 0; c < CHAPTERS.length; c++) {
    const ch = CHAPTERS[c];
    const moves = parseReference(ch.reference);
    let shotsTaken = 0;
    for (let m = 0; m < moves.length; m++) {
      const mv = moves[m];
      if (mv.type === 'plant') {
        await H.pickSeed(page, mv.kind);
        await H.tapCell(page, mv.cell);
      } else {
        await H.endDay(page);
        await page.waitForTimeout(700);
        await H.finishCaptions(page);
        await H.skipOverlays(page);
        await H.finishCaptions(page);
      }
      if (m === 1 && shotsTaken === 0) {
        await page.screenshot({ path: path.join(OUT, `${tag}-ch${c + 1}-early.png`) });
        shotsTaken++;
      }
    }
    // Ribbon and the rest of the won beats.
    await page.waitForTimeout(700);
    for (let k = 0; k < 14; k++) {
      const cap = await page.$eval('#caption', (x) => !x.classList.contains('hidden')).catch(() => false);
      const ovl = await page.$eval('#overlay', (x) => !x.classList.contains('hidden')).catch(() => false);
      if (!cap && !ovl) break;
      if (ovl) {
        const sel = await page.$('#overlay .overlay-card');
        if (c === 0 && k === 0) await page.screenshot({ path: path.join(OUT, `${tag}-ch${c + 1}-ribbon.png`) });
        if (sel) await sel.click({ position: { x: 12, y: 12 } }).catch(() => {});
      }
      if (cap) await H.finishCaptions(page, 3);
      await page.waitForTimeout(350);
    }
    // Read the chapter index the game is on now; a won chapter has already advanced (season card).
    const idxNow = await page.evaluate(() => window.__bis.game.chapterIndex);
    report.push({ device: tag, chapter: c + 1, advancedTo: idxNow, won: idxNow > c || (await H.state(page)).shown.every(Boolean) });
    if (c < CHAPTERS.length - 1) {
      await page.waitForFunction((n) => window.__bis.game.chapterIndex === n, c + 1, { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(OUT, `${tag}-ch${c + 2}-start.png`) });
      await H.skipOverlays(page, 3);
      await H.finishCaptions(page);
    }
  }
  // Ending and credits
  await page.waitForTimeout(600);
  await H.finishCaptions(page);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, `${tag}-ending.png`) });
  const back = await page.$('[data-act="done"]');
  if (back) await back.click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, `${tag}-title-after.png`) });
  report.push({ device: tag, ending: !!back, errors: errors.slice(0, 20) });
  await ctx.close();
}

(async () => {
  ({ CHAPTERS } = await import('../../src/content/chapters.js'));
  ({ parseReference } = await import('../../src/logic/reference.js'));
  const which = process.argv[2] || 'iphone';
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const report = [];
  const devices = which === 'both' ? ['iphone', 'pixel'] : [which];
  for (const d of devices) await playDevice(browser, d, report);
  console.log(JSON.stringify(report, null, 1));
  await browser.close();
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
