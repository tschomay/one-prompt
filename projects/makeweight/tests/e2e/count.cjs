const { launch } = require('./lib.cjs');
(async () => {
  const { browser, page } = await launch('iPhone 13', { query: '?level=5-2&story=0&tier=high' });
  await page.waitForTimeout(3500);
  console.log(await page.evaluate(() => {
    const g = window.__mw;
    const P = g.puzzle;
    const count = (o) => { let n = 0, c = 0; o.traverse((x) => { if (x.isMesh && x.visible) { n++; if (x.castShadow) c++; } }); return `${n}m/${c}s`; };
    const out = { world: count(P.world.group), figs: P.figs.map((f) => count(f.group)).join(' '), extras: g.extras.map((x) => count(x.fig.group)).join(' '), rigs: P.world.rigs.map((r) => count(r.root)).join(' '), props: [...P.world.props.values()].map((p) => count(p.obj)).join(' '), shadows: P.figs.length };
    return JSON.stringify(out);
  }));
  await browser.close();
})();
