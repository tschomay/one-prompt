// HDR sanity: every board, every tier, rendered to a float target — fail on NaN/Inf or extreme values.
// Also a flicker probe: 30 consecutive frames diffed for sudden dark blocks around the figures.
const { launch } = require('./lib.cjs');
const LEVELS = ['1-1', '1-2', '1-3', '1-4', '2-1', '2-2', '2-3', '2-4', '3-1', '3-2', '3-3', '3-4', '4-1', '4-2', '4-3', '4-4', '5-1', '5-2', '5-3'];
(async () => {
  const base = process.env.BASE || 'http://localhost:5173/';
  let fail = 0;
  const rows = [];
  for (const tier of ['high', 'medium', 'low']) {
    const { browser, page, errors } = await launch('Pixel 7', { base, query: `?level=1-1&story=0&tier=${tier}` });
    await page.waitForTimeout(3000);
    for (const id of LEVELS) {
      const r = await page.evaluate(async (id) => {
        const g = window.__mw;
        g.loadBoard(id);
        g.mode = 'play';
        await new Promise((res) => setTimeout(res, 250));
        const out = g.hdrCheck();
        // flicker probe: luminance of 30 frames in the area around the figures
        const c = document.getElementById('scene');
        const P = g.puzzle;
        const pts = P.figs.map((f, e) => P.figScreen(e));
        const off = document.createElement('canvas');
        off.width = c.width; off.height = c.height;
        const ctx = off.getContext('2d', { willReadFrequently: true });
        let worst = 0;
        let prev = null;
        for (let k = 0; k < 30; k++) {
          await new Promise((res) => requestAnimationFrame(() => res()));
          ctx.drawImage(c, 0, 0);
          const dpr = c.width / window.innerWidth;
          const lums = pts.map((p) => {
            const x = Math.max(0, Math.round(p.x * dpr) - 20), y = Math.max(0, Math.round(p.y * dpr) - 20);
            const d = ctx.getImageData(x, y, 40, 40).data;
            let dark = 0;
            for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 30) dark++;
            return dark / (d.length / 4);
          });
          if (prev) for (let i = 0; i < lums.length; i++) worst = Math.max(worst, lums[i] - prev[i]);
          prev = lums;
        }
        return { ...out, flicker: worst };
      }, id);
      const bad = r.nan || r.inf || r.over || r.flicker > 0.25;
      if (bad) fail++;
      rows.push(`| ${tier} | ${id} | ${r.nan} | ${r.inf} | ${r.max.toFixed(2)} | ${(r.flicker * 100).toFixed(1)}% | ${bad ? '❌' : '✅'} |`);
    }
    if (errors.length) { console.log(errors.join('\n')); fail++; }
    await browser.close();
  }
  console.log('| Tier | Board | NaN px | Inf px | Max value | Worst dark-block jump | OK |\n|---|---|---|---|---|---|---|\n' + rows.join('\n'));
  console.log(fail ? `${fail} failures` : 'HDR sanity: all clean');
  process.exit(fail ? 1 : 0);
})();
