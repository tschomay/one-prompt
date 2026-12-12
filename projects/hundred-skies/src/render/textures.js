// The world far below, painted in code onto canvases that tile vertically (we fly up; it scrolls down).
import { makeRng } from '../logic/rng.js';

const TW = 512, TH = 1024;

function cv(w = TW, h = TH) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
// draw f at y and wrapped copies so the tile repeats seamlessly
function wrap(f, y, h) {
  f(y);
  if (y < h) f(y + TH);
  if (y + h > TH) f(y - TH);
}
function grain(g, rng, n, alpha) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${rng() < 0.5 ? '0,0,0' : '255,255,255'},${alpha * rng()})`;
    g.fillRect(rng() * TW, rng() * TH, 1 + rng() * 2, 1 + rng() * 2);
  }
}
function blob(g, x, y, r, col) {
  const gr = g.createRadialGradient(x, y, r * 0.2, x, y, r);
  gr.addColorStop(0, col);
  gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
  g.fillStyle = gr;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}

const PAINTERS = {
  roofs(g, rng) {
    // a dawn town from above: streets, terracotta and slate roofs of mixed sizes, courtyard trees, washing lines
    g.fillStyle = '#e3c39c'; g.fillRect(0, 0, TW, TH);
    const roofCols = ['#c4603f', '#b5533a', '#d27a55', '#a9573f', '#8a6a5c', '#6f7d92', '#7c8aa0', '#c9a27a', '#9b5f48'];
    const house = (bx, by, bw, bh) => {
      const c = rng.pick(roofCols);
      g.fillStyle = 'rgba(70,40,30,0.28)'; g.fillRect(bx + 3, by + 3, bw, bh);   // a soft shadow to the lower right
      g.fillStyle = c; g.fillRect(bx, by, bw, bh);
      const ridgeH = bw > bh;
      g.fillStyle = 'rgba(255,240,220,0.18)';   // the lit pitch
      if (ridgeH) g.fillRect(bx, by, bw, bh / 2); else g.fillRect(bx, by, bw / 2, bh);
      g.strokeStyle = 'rgba(60,25,15,0.22)'; g.lineWidth = 1;
      if (ridgeH) for (let t = by + 5; t < by + bh; t += 5) { g.beginPath(); g.moveTo(bx, t); g.lineTo(bx + bw, t); g.stroke(); }
      else for (let t = bx + 5; t < bx + bw; t += 5) { g.beginPath(); g.moveTo(t, by); g.lineTo(t, by + bh); g.stroke(); }
      if (rng() < 0.45) { g.fillStyle = '#5e4038'; g.fillRect(bx + 4 + rng() * (bw - 14), by + 4 + rng() * (bh - 14), 7, 7); }   // chimney
    };
    for (let y = 0; y < TH; y += 128) {
      for (let x = 0; x < TW; x += 128) {
        // one block between streets, cut into a few houses around a courtyard
        const x0 = x + 10, y0 = y + 10, S = 108;
        const cut = 36 + rng() * 36;
        const rows = [[y0, cut - 4], [y0 + cut, S - cut]];
        for (const [ry, rh] of rows) {
          let cx = x0;
          while (cx < x0 + S - 8) {
            const w = Math.min(x0 + S - cx, 22 + rng() * 34);
            if (rng() < 0.12 && rh > 30) {   // a courtyard with a tree
              g.fillStyle = '#c9b48a'; g.fillRect(cx, ry, w - 3, rh - 3);
              blob(g, cx + w / 2, ry + rh / 2, Math.min(w, rh) * 0.36, '#6f9a5c');
              blob(g, cx + w / 2 - 3, ry + rh / 2 - 3, Math.min(w, rh) * 0.2, '#8db86f');
            } else house(cx, ry, w - 3, rh - 3);
            cx += w;
          }
        }
      }
    }
    // washing lines strung across the streets
    for (let i = 0; i < 22; i++) {
      const y = rng() * TH, x = Math.floor(rng() * 4) * 128 - 6;
      g.strokeStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 26, y + 3); g.stroke();
      for (let k = 0; k < 3; k++) { g.fillStyle = rng.pick(['#fff', '#cfe3f0', '#f3e2b3']); g.fillRect(x + 3 + k * 8, y + 1, 6, 7); }
    }
    grain(g, rng, 6000, 0.1);
  },
  awnings(g, rng) {
    g.fillStyle = '#d9b48a'; g.fillRect(0, 0, TW, TH);
    const pairs = [['#e94f37', '#fff3d6'], ['#2a9d8f', '#fff3d6'], ['#f4a259', '#fff3d6'], ['#5b6ee1', '#fff3d6'], ['#e9c46a', '#b5442f']];
    for (let y = 0; y < TH; y += 48) {
      let x = (y / 48) % 2 ? -20 : 0;
      while (x < TW) {
        const w = 40 + rng() * 50, [a, b] = rng.pick(pairs);
        for (let s = 0; s < w; s += 8) { g.fillStyle = (s / 8) % 2 ? a : b; g.fillRect(x + s, y + 4, 8, 36); }
        g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x, y + 36, w, 4);
        // scalloped edge
        g.fillStyle = a;
        for (let s = 0; s < w; s += 8) { g.beginPath(); g.arc(x + s + 4, y + 40, 4, 0, Math.PI); g.fill(); }
        x += w + 6 + rng() * 10;
      }
    }
    // baskets of fruit
    for (let i = 0; i < 160; i++) { g.fillStyle = rng.pick(['#ff6b35', '#ffd23f', '#9bc53d', '#e71d36']); g.beginPath(); g.arc(rng() * TW, rng() * TH, 2 + rng() * 2, 0, 7); g.fill(); }
    grain(g, rng, 6000, 0.1);
  },
  cloudsea(g, rng) {
    const gr = g.createLinearGradient(0, 0, 0, TH); gr.addColorStop(0, '#5aa6e6'); gr.addColorStop(1, '#4b95da');
    g.fillStyle = gr; g.fillRect(0, 0, TW, TH);
    for (let i = 0; i < 260; i++) {
      const x = rng() * TW, y = rng() * TH, r = 30 + rng() * 70;
      wrap((yy) => { blob(g, x + 6, yy + 10, r, 'rgba(150,180,220,0.5)'); blob(g, x, yy, r, 'rgba(255,255,255,0.75)'); }, y, r + 12);
    }
    grain(g, rng, 3000, 0.06);
  },
  hailclouds(g, rng) {
    g.fillStyle = '#6d6f98'; g.fillRect(0, 0, TW, TH);
    for (let i = 0; i < 240; i++) {
      const x = rng() * TW, y = rng() * TH, r = 30 + rng() * 60;
      wrap((yy) => { blob(g, x, yy + 8, r, 'rgba(70,70,110,0.55)'); blob(g, x, yy, r * 0.9, 'rgba(200,202,230,0.55)'); }, y, r + 10);
    }
    for (let i = 0; i < 500; i++) { g.fillStyle = 'rgba(235,245,255,0.8)'; g.fillRect(rng() * TW, rng() * TH, 2, 2); }
    grain(g, rng, 3000, 0.08);
  },
  thunder(g, rng) {
    g.fillStyle = '#262350'; g.fillRect(0, 0, TW, TH);
    for (let i = 0; i < 200; i++) {
      const x = rng() * TW, y = rng() * TH, r = 40 + rng() * 70;
      wrap((yy) => { blob(g, x, yy, r, 'rgba(70,66,130,0.6)'); blob(g, x - 10, yy - 10, r * 0.6, 'rgba(110,104,170,0.35)'); }, y, r);
    }
    grain(g, rng, 3000, 0.08);
  },
  festival(g, rng) {
    g.fillStyle = '#16102a'; g.fillRect(0, 0, TW, TH);
    // dark roofs
    for (let y = 0; y < TH; y += 56) for (let x = (y / 56) % 2 * 30; x < TW; x += 70) { g.fillStyle = rng.pick(['#231a3e', '#2c2148', '#1d1534']); g.fillRect(x, y, 56 + rng() * 6, 44); }
    // a river of floating lights
    g.fillStyle = '#0d1a3a'; g.fillRect(200, 0, 110, TH);
    for (let i = 0; i < 260; i++) blob(g, 205 + rng() * 100, rng() * TH, 4 + rng() * 5, 'rgba(255,200,110,0.9)');
    // lantern strings
    for (let i = 0; i < 40; i++) {
      const y = rng() * TH, x = rng() * TW;
      for (let k = 0; k < 8; k++) blob(g, x + k * 9, y + Math.sin(k) * 3, 4, rng() < 0.5 ? 'rgba(255,110,90,0.95)' : 'rgba(255,214,120,0.95)');
    }
    grain(g, rng, 3000, 0.06);
  },
  river(g, rng) {
    g.fillStyle = '#7fae6a'; g.fillRect(0, 0, TW, TH);
    // fields
    for (let i = 0; i < 60; i++) { g.fillStyle = rng.pick(['#8fbf74', '#a6c97f', '#6d9e5c', '#c8d68a']); g.fillRect(rng() * TW, rng() * TH, 60 + rng() * 80, 40 + rng() * 60); }
    // the river winds down the tile (periodic)
    g.fillStyle = '#2f8f9a';
    for (let y = 0; y < TH; y += 2) { const cx = TW / 2 + Math.sin((y / TH) * Math.PI * 2) * 90; g.fillRect(cx - 70, y, 140, 2); }
    g.fillStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i < 300; i++) { const y = rng() * TH, cx = TW / 2 + Math.sin((y / TH) * Math.PI * 2) * 90; g.fillRect(cx - 60 + rng() * 120, y, 6, 1); }
    // bridges, and tiny airships in the air below
    for (let y = 100; y < TH; y += 300) { const cx = TW / 2 + Math.sin((y / TH) * Math.PI * 2) * 90; g.fillStyle = '#b07a4a'; g.fillRect(cx - 80, y, 160, 10); }
    for (let i = 0; i < 70; i++) { const x = rng() * TW, y = rng() * TH; g.fillStyle = rng.pick(['#e63946', '#ffb703', '#219ebc', '#fb8500']); g.beginPath(); g.ellipse(x, y, 3, 6, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#5a3b22'; g.fillRect(x - 1.5, y + 6, 3, 2); }
    grain(g, rng, 5000, 0.1);
  },
  jetstream(g, rng) {
    const gr = g.createLinearGradient(0, 0, TW, 0); gr.addColorStop(0, '#2a57c9'); gr.addColorStop(1, '#3a6ee0');
    g.fillStyle = gr; g.fillRect(0, 0, TW, TH);
    for (let i = 0; i < 140; i++) {
      const y = rng() * TH, x = rng() * TW, l = 120 + rng() * 260;
      g.fillStyle = `rgba(255,255,255,${0.15 + rng() * 0.35})`;
      wrap((yy) => g.fillRect(x - l / 2, yy, l, 3 + rng() * 6), y, 10);
    }
    grain(g, rng, 2000, 0.05);
  },
  aurora(g, rng) {
    g.fillStyle = '#0b1530'; g.fillRect(0, 0, TW, TH);
    for (let i = 0; i < 160; i++) {
      const x = rng() * TW, y = rng() * TH, r = 40 + rng() * 60;
      wrap((yy) => blob(g, x, yy, r, 'rgba(40,60,100,0.5)'), y, r);
    }
    for (let b = 0; b < 5; b++) {
      const x0 = rng() * TW;
      for (let y = 0; y < TH; y += 3) {
        const x = x0 + Math.sin((y / TH) * Math.PI * 2 * (1 + b % 2)) * 60;
        g.fillStyle = b % 2 ? 'rgba(77,255,181,0.07)' : 'rgba(176,114,255,0.06)';
        g.fillRect(x - 30, y, 60, 3);
      }
    }
    for (let i = 0; i < 400; i++) { g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(rng() * TW, rng() * TH, 1.5, 1.5); }
  },
  monsoon(g, rng) {
    g.fillStyle = '#49566a'; g.fillRect(0, 0, TW, TH);
    for (let i = 0; i < 220; i++) {
      const x = rng() * TW, y = rng() * TH, r = 40 + rng() * 70;
      wrap((yy) => { blob(g, x, yy + 10, r, 'rgba(40,48,60,0.5)'); blob(g, x, yy, r * 0.8, 'rgba(150,164,178,0.45)'); }, y, r + 10);
    }
    g.strokeStyle = 'rgba(210,225,240,0.25)';
    for (let i = 0; i < 600; i++) { const x = rng() * TW, y = rng() * TH; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y + 14); g.stroke(); }
  },
  home(g, rng) {
    g.fillStyle = '#9cc36a'; g.fillRect(0, 0, TW, TH);
    for (let i = 0; i < 50; i++) { g.fillStyle = rng.pick(['#a9cd74', '#8db85e', '#c4d97f', '#e3d48a']); g.fillRect(rng() * TW, rng() * TH, 70 + rng() * 90, 40 + rng() * 70); }
    // the festival hill: tiny balloons and airships everywhere
    for (let i = 0; i < 160; i++) { const x = rng() * TW, y = rng() * TH; g.fillStyle = rng.pick(['#e63946', '#ffb703', '#219ebc', '#fb8500', '#8338ec']); g.beginPath(); g.ellipse(x, y, 3, 6, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#5a3b22'; g.fillRect(x - 1.5, y + 6, 3, 2); }
    grain(g, rng, 5000, 0.1);
  },
};

export function groundCanvas(kind, seed = 1) {
  const c = cv();
  const g = c.getContext('2d');
  (PAINTERS[kind] || PAINTERS.cloudsea)(g, makeRng(seed * 131 + kind.length));
  return c;
}

// A soft cloud sprite (alpha in the red channel), shared by every cloud billboard.
export function cloudCanvas() {
  const c = cv(128, 128);
  const g = c.getContext('2d');
  const rng = makeRng(77);
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 14; i++) {
    const a = rng() * Math.PI * 2, d = rng() * 26;
    const x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d * 0.6, r = 18 + rng() * 22;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  return c;
}
