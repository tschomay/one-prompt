// Command-replay playtest harness (for the fresh-eyes playtester).
//   node tests/e2e/playtest.cjs <level> [command …]
// Commands (replayed from a fresh load every run, through real touch input):
//   look                 list the pieces and places on screen (names you can use below)
//   move <piece> <place> drag a piece (e.g. "move tare P7") — place ids come from `look`
//   tap <piece>          tap a piece (selects it; shows where it can go)
//   hint                 press the hint button (again for tier 2, again for tier 3)
//   undo | restart       press those buttons
//   story                read the puzzle's intro (captions) before playing
// After the last command it prints everything a player would have seen (captions, refusal toasts,
// LEVEL stamps, hint text, solved banner) and saves a screenshot: tests/e2e/out/playtest.png
const { launch, tap, drag, snapshot, nodePoint, waitIdle } = require('./lib.cjs');

(async () => {
  const [level = '1-1', ...cmds] = process.argv.slice(2);
  const base = process.env.BASE || 'http://localhost:5173/';
  const withStory = cmds.includes('story');
  const { browser, page, cdp, errors } = await launch('iPhone 13', { base, query: `?level=${level}${withStory ? '' : '&story=0'}`, reduced: true });
  await page.waitForTimeout(2500);
  const seen = [];
  await page.exposeFunction('__seen', (t) => seen.push(t));
  await page.evaluate(() => {
    const obs = new MutationObserver((ms) => {
      for (const m of ms) for (const n of m.addedNodes) {
        if (!(n instanceof HTMLElement)) continue;
        if (n.classList.contains('toast')) window.__seen('TOAST: ' + n.textContent);
        if (n.classList.contains('stamp')) window.__seen('STAMP: ' + n.textContent);
        if (n.classList.contains('banner')) window.__seen('BANNER: ' + n.textContent);
        if (n.classList.contains('hint-panel')) window.__seen('HINT: ' + n.querySelector('p').textContent);
      }
    });
    obs.observe(document.getElementById('ui'), { childList: true, subtree: true });
    let last = '';
    setInterval(() => {
      const c = document.querySelector('#captions.on');
      if (!c) return;
      const t = c.querySelector('.cap-who').textContent + ': ' + c.querySelector('.cap-text').textContent;
      if (t !== last && !window.__mw.story.active?.typing) { last = t; window.__seen('CAPTION ' + t); }
    }, 50);
  });
  // read through any intro
  const readStory = async () => {
    for (let k = 0; k < 80; k++) {
      const on = await page.evaluate(() => !!document.querySelector('.chapter-card') || document.querySelector('#captions')?.classList.contains('on'));
      if (!on) { const m = await page.evaluate(() => window.__mw.mode); if (m === 'play') return; }
      await tap(page, cdp, 195, 780);
      await page.waitForTimeout(120);
    }
  };
  await readStory();
  const placeName = (P, n) => {
    const nd = P.lv.board.nodes[n];
    if (nd.kind === 'pan') return `${nd.side < 0 ? 'left' : 'right'} pan of scale ${String.fromCharCode(65 + nd.scale)}`;
    if (nd.kind === 'spot') return nd.role === 'place' ? `${nd.spot} (story place)` : nd.role;
    return `terrace on level ${nd.y}, columns ${nd.x0}–${nd.x1}`;
  };
  const describe = async () => page.evaluate(() => {
    const P = window.__mw.puzzle;
    const { destinations } = window.__mwRules;
    const nodes = P.lv.board.nodes;
    const name = (n) => { const nd = nodes[n]; if (nd.kind === 'pan') return `${nd.side < 0 ? 'left' : 'right'} pan of scale ${String.fromCharCode(65 + nd.scale)}`; if (nd.kind === 'spot') return nd.role === 'place' ? `${nd.spot}` : `${nd.role} (on level ${nd.y})`; return `terrace on level ${nd.y}, columns ${nd.x0}-${nd.x1}`; };
    const lines = [];
    lines.push(`GOAL: ${document.querySelector('.hud-goal').textContent}`);
    P.lv.board.scales.forEach((sc, i) => { const p = P.state.pos[i]; lines.push(`scale ${String.fromCharCode(65 + i)}: ${p === -1 ? 'left pan down, right pan up' : p === 1 ? 'right pan down, left pan up' : 'level'}`); });
    lines.push('PLACES:');
    nodes.forEach((nd, n) => lines.push(`  P${n}: ${name(n)}`));
    lines.push('PIECES:');
    P.lv.ents.forEach((E, e) => {
      const ds = destinations(P.lv, P.state, e).filter((d) => d.ok).map((d) => 'P' + d.to);
      lines.push(`  ${E.id} (weighs ${E.w + (E.kind === 'jug' && P.state.water[e] ? E.cap : 0)}${E.kind !== 'creature' ? ', ' + E.kind : ''}${E.side ? ', ' + E.side : ''}) at P${P.state.at[e]} — can go to: ${ds.join(' ') || 'nowhere'}`);
    });
    return lines.join('\n');
  });
  let out = '';
  for (const c of cmds) {
    const [verb, a, b] = c.split(/\s+/);
    if (verb === 'story') continue;
    if (verb === 'look') { out = await describe(); continue; }
    const s = await snapshot(page);
    if (verb === 'move') {
      const e = s.figs.findIndex((f) => f.id === a);
      const n = +String(b).replace(/^P/, '');
      if (e < 0 || !(n >= 0)) { seen.push(`(bad command: ${c})`); continue; }
      const f = s.figs[e];
      const t = nodePoint(s, n);
      await drag(page, cdp, f.x, f.y, t.x, t.y, 8);
      await waitIdle(page);
      await page.waitForTimeout(500);
    } else if (verb === 'tap') {
      const e = s.figs.findIndex((f) => f.id === a);
      if (e >= 0) await tap(page, cdp, s.figs[e].x, s.figs[e].y);
      await page.waitForTimeout(300);
    } else if (['hint', 'undo', 'restart'].includes(verb)) {
      await page.click(`.hud-btn[data-a=${verb}]`);
      await page.waitForTimeout(400);
    }
    const solved = await page.evaluate(() => window.__mw.puzzle.solved);
    if (solved) { seen.push('(puzzle solved)'); await page.waitForTimeout(1500); await readStory(); }
  }
  await page.screenshot({ path: 'tests/e2e/out/playtest.png' });
  const st = await snapshot(page);
  console.log(seen.join('\n'));
  if (out) console.log(out);
  console.log(`moves: ${st.moves ?? '-'}  solved: ${!!st.solved}  (screenshot: tests/e2e/out/playtest.png)`);
  if (errors.length) console.log('CONSOLE ERRORS:\n' + errors.join('\n'));
  await browser.close();
})();
