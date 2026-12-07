// Shared Playwright helpers: they drive the game through the same taps a player makes.
// Cell positions are read from the board's projection, so a tap lands on the plot's real screen spot.
const { devices } = require('playwright');

const PHONES = {
  iphone: 'iPhone 13',
  pixel: 'Pixel 7',
};

async function newPhone(browser, which = 'iphone') {
  const ctx = await browser.newContext({ ...devices[PHONES[which]] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push('console: ' + m.text());
  });
  return { ctx, page, errors };
}

async function openGame(page, { fresh = true } = {}) {
  await page.goto(process.env.BIS_URL || 'http://127.0.0.1:4173/', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__bis, null, { timeout: 15000 });
  await page.waitForTimeout(400);
  if (fresh) {
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__bis, null, { timeout: 15000 });
  }
}

async function begin(page) {
  await page.click('[data-act="begin"]');
  await page.waitForTimeout(200);
}

// Taps through every caption line until the caption box is gone (or the cap is hit).
async function finishCaptions(page, cap = 40) {
  for (let i = 0; i < cap; i++) {
    const vis = await page.$eval('#caption', (c) => !c.classList.contains('hidden')).catch(() => false);
    if (!vis) return i;
    await page.click('#caption .next');
    await page.waitForTimeout(90);
  }
  return cap;
}

// Waits for a season card or ribbon overlay to take the tap; taps it to continue.
async function skipOverlays(page, cap = 6) {
  for (let i = 0; i < cap; i++) {
    const open = await page.$eval('#overlay', (o) => !o.classList.contains('hidden')).catch(() => false);
    if (!open) return i;
    const card = await page.$('#overlay .overlay-card');
    if (!card) return i;
    await card.click({ position: { x: 10, y: 10 } }).catch(() => {});
    await page.waitForTimeout(120);
  }
  return cap;
}

async function cellScreen(page, cell) {
  return page.evaluate((c) => {
    const { board } = window.__bis;
    const p = board.cellPos(c).clone();
    p.y = 0.07;
    const v = p.project(board.camera);
    const r = board.canvas.getBoundingClientRect();
    return { x: ((v.x + 1) / 2) * r.width + r.left, y: ((1 - v.y) / 2) * r.height + r.top };
  }, cell);
}

async function tapCell(page, cell) {
  const q = await cellScreen(page, cell);
  await page.mouse.click(q.x, q.y);
  await page.waitForTimeout(120);
}

async function pickSeed(page, kind) {
  await page.click(`[data-kind="${kind}"]`);
  await page.waitForTimeout(80);
}

async function endDay(page) {
  await page.click('#end');
  await page.waitForTimeout(120);
}

async function state(page) {
  return page.evaluate(() => {
    const { game } = window.__bis;
    const s = game.state;
    return { day: s.day, actions: s.actions, packets: s.packets, shown: s.shown, lost: s.lost, cells: s.cells, chapter: game.chapterIndex };
  });
}

module.exports = { newPhone, openGame, begin, finishCaptions, skipOverlays, cellScreen, tapCell, pickSeed, endDay, state, PHONES };
