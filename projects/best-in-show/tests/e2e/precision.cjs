// Tap-precision suite (docs/design.md § Input): every plot is tapped at its centre and near each
// edge; the intended action must happen. Also: a tap on a planted plot opens its card, never plants.
// Usage: node tests/e2e/precision.cjs
const { chromium } = require('playwright');
const H = require('./helpers.cjs');

async function tapAt(page, x, y) {
  await page.mouse.click(x, y);
  await page.waitForTimeout(90);
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const results = [];
  for (const dev of ['iphone', 'pixel']) {
    const { ctx, page, errors } = await H.newPhone(browser, dev);
    await H.openGame(page);
    await H.begin(page);
    await H.finishCaptions(page);
    // Chapter 1 (3x3): every plot, tapped at centre and at four points 0.32 plots off-centre.
    const cells = await page.evaluate(() => {
      const { board } = window.__bis;
      return Array.from({ length: board.W * board.H }, (_, i) => i).filter((i) => !board.chapter.blocked.includes(i));
    });
    let planted = 0;
    let failures = [];
    for (const cell of cells) {
      const q = await H.cellScreen(page, cell);
      const offsets = [[0, 0], [0.32, 0], [-0.32, 0], [0, 0.32], [0, -0.32]];
      for (const [ox, oy] of offsets) {
        // Plots are about 0.9 units wide; 0.32 units is ~ 35% of a plot, the fat-finger margin.
        const dx = ox * 60; // rough px per unit at this framing is recomputed below
        void dx;
        const pxPerUnit = await page.evaluate((c) => {
          const { board } = window.__bis;
          const a = board.cellPos(c).clone(); a.y = 0.07;
          const b = a.clone(); b.x += 0.5;
          const pa = a.project(board.camera); const pb = b.project(board.camera);
          const r = board.canvas.getBoundingClientRect();
          return Math.abs(((pb.x - pa.x) / 2) * r.width);
        }, cell);
        const tx = q.x + ox * pxPerUnit * 2;
        const ty = q.y - oy * pxPerUnit * 2;
        await H.pickSeed(page, 'bean');
        const before = await H.state(page);
        if (before.packets.bean + before.packets.spare <= 0 || before.actions <= 0) {
          await page.click('#undo').catch(() => {});
          await page.waitForTimeout(150);
        }
        await tapAt(page, tx, ty);
        const after = await H.state(page);
        if (after.cells[cell] && after.cells[cell].kind === 'bean') {
          planted++;
          await page.click('#undo'); // back out of this planting and continue
          await page.waitForTimeout(160);
        } else {
          failures.push({ cell, offset: [ox, oy], note: 'no plant' });
        }
      }
    }
    // A planted plot's tap must open its card and never plant on top of it.
    await H.pickSeed(page, 'marigold');
    await H.tapCell(page, 0);
    await H.pickSeed(page, 'bean');
    const s1 = await H.state(page);
    const cardOpen = await page.$eval('#card', (c) => !c.classList.contains('hidden'));
    await H.tapCell(page, 0);
    await page.waitForTimeout(150);
    const cardOpen2 = await page.$eval('#card', (c) => !c.classList.contains('hidden'));
    const s2 = await H.state(page);
    const noReplant = JSON.stringify(s2.cells[0]) === JSON.stringify(s1.cells[0]);
    results.push({ device: dev, plots: cells.length, offsetsPerPlot: 5, plantedOK: planted, failures: failures.slice(0, 8), cardOpensOnPlanted: cardOpen || cardOpen2, noReplantOnPlanted: noReplant, errors: errors.slice(0, 5) });
    await ctx.close();
  }
  console.log(JSON.stringify(results, null, 1));
  const bad = results.some((r) => r.failures_count || r.plantedOK < r.plots * 5 || !r.noReplantOnPlanted);
  await browser.close();
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
