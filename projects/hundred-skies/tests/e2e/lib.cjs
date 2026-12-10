// Helpers for the Hundred Skies e2e suite: a static server for the frozen build, a CDP touch driver, pixel statistics.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.ico': 'image/x-icon' };

function serve(root) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(root, p);
      if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('nf'); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
    }).listen(0, '127.0.0.1', () => resolve({ srv, url: `http://127.0.0.1:${srv.address().port}/` }));
  });
}

const GL_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
const launch = () => chromium.launch({ args: GL_ARGS });

/** a fresh page on a device profile, with every console message collected */
async function openPage(browser, deviceName, opts = {}) {
  const ctx = await browser.newContext({ ...devices[deviceName], ...(opts.context || {}) });
  if (opts.init) await ctx.addInitScript(opts.init);
  const page = await ctx.newPage();
  const logs = []; const bytes = { n: 0, files: 0 };
  page.on('console', (m) => { const t = m.text(); if (/GPU stall|GL Driver Message/.test(t)) return; logs.push({ type: m.type(), text: t }); });
  page.on('pageerror', (e) => logs.push({ type: 'pageerror', text: e.message }));
  page.on('requestfailed', (r) => logs.push({ type: 'requestfailed', text: r.url() }));
  page.on('response', async (r) => { try { const b = await r.body(); bytes.n += b.length; bytes.files++; if (r.status() >= 400) logs.push({ type: 'http' + r.status(), text: r.url() }); } catch { /* redirects / aborted */ } });
  const cdp = await ctx.newCDPSession(page);
  return { ctx, page, cdp, logs, bytes, device: deviceName };
}

const state = (page) => page.evaluate(() => window.__hs.testState());

/** a thumb: touchStart at an anchor, moves are offsets from it, touchEnd lifts */
function thumb(cdp, page, anchor) {
  let down = false; let a = anchor;
  const send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  return {
    get down() { return down; },
    async to(vx, vy, px = 50) { if (!down) { await send('touchStart', a.x, a.y); down = true; } await send('touchMove', a.x + vx * px, a.y + vy * px); },
    async up() { if (down) { await send('touchEnd'); down = false; } },
    async at(x, y) { a = { x, y }; },
  };
}

/** luminance / clipping statistics of a PNG buffer, computed in the page so the suite needs no image library */
async function pixelStats(page, buf, region) {
  return page.evaluate(async ([b64, reg]) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const x0 = reg ? Math.max(0, Math.round(reg.x)) : 0, y0 = reg ? Math.max(0, Math.round(reg.y)) : 0, w = reg ? Math.min(img.width - x0, Math.round(reg.w)) : img.width, h = reg ? Math.min(img.height - y0, Math.round(reg.h)) : img.height;
    const d = g.getImageData(x0, y0, w, h).data; let sum = 0, sum2 = 0, white = 0, black = 0, nan = 0; const n = d.length / 4; const seen = new Set();
    for (let i = 0; i < d.length; i += 4) { const r = d[i], gg = d[i + 1], bb = d[i + 2]; const l = (0.2126 * r + 0.7152 * gg + 0.0722 * bb) / 255; sum += l; sum2 += l * l; if (r > 247 && gg > 247 && bb > 247) white++; if (r < 6 && gg < 6 && bb < 6) black++; if (r > 240 && gg < 16 && bb > 240) nan++; if (i % 64 === 0) seen.add((r >> 4) << 8 | (gg >> 4) << 4 | (bb >> 4)); }
    const mean = sum / n; return { mean, std: Math.sqrt(Math.max(0, sum2 / n - mean * mean)), white: white / n, black: black / n, nan: nan / n, colors: seen.size, w: img.width, h: img.height };
  }, [buf.toString('base64'), region || null]);
}

module.exports = { serve, launch, openPage, state, thumb, pixelStats, devices };
