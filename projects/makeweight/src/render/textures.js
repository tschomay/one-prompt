// Every texture in the game is painted here on a canvas at runtime: glaze matcaps, azulejo tiles,
// limestone, painted figurine patterns, the sky. No image files.
import * as THREE from 'three';

export const PAL = {
  porcelain: '#f6f3ec',
  porcelainShade: '#e4e2dc',
  cobalt: '#1f4fa0',
  cobaltDeep: '#14306e',
  cobaltSoft: '#6d8fc9',
  sky: '#dbe8f3',
  skyTop: '#a9c6e6',
  sea: '#2b6aa8',
  seaDeep: '#103a6b',
  terracotta: '#c9694b',
  terracottaDark: '#9e4d36',
  lemon: '#f3cd4e',
  leaf: '#5d8c4c',
  brass: '#c9a24a',
  limestone: '#efe7d8',
  limestoneShade: '#d9ccb5',
  ink: '#1b2440',
};

const cache = new Map();
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
function tex(c, { repeat = false, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
function memo(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// Additive glaze highlight matcap: a soft studio window up-left, a small kicker down-right,
// a faint sky wash along the top. Black = no highlight.
export function glazeMatcap() {
  return memo('matcap-glaze', () => {
    const S = 256;
    const c = canvas(S, S);
    const g = c.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, S, S);
    // sky wash over the upper half
    let gr = g.createRadialGradient(S * 0.5, S * 0.05, 0, S * 0.5, S * 0.1, S * 0.55);
    gr.addColorStop(0, 'rgba(170,200,240,0.35)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
    // main window highlight (rounded rect, soft)
    g.save();
    g.translate(S * 0.33, S * 0.3);
    g.rotate(-0.5);
    gr = g.createRadialGradient(0, 0, 0, 0, 0, S * 0.13);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.45, 'rgba(255,255,250,0.85)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.scale(1.6, 0.8);
    g.beginPath();
    g.arc(0, 0, S * 0.13, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // pinpoint
    gr = g.createRadialGradient(S * 0.3, S * 0.27, 0, S * 0.3, S * 0.27, S * 0.04);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
    // kicker bottom-right (sea bounce, slightly blue)
    gr = g.createRadialGradient(S * 0.74, S * 0.76, 0, S * 0.74, S * 0.76, S * 0.12);
    gr.addColorStop(0, 'rgba(150,190,255,0.45)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
    return tex(c);
  });
}

// Brass: a full-colour metal matcap (used as the main colour, not just a highlight).
export function brassMatcap() {
  return memo('matcap-brass', () => {
    const S = 256;
    const c = canvas(S, S);
    const g = c.getContext('2d');
    let gr = g.createRadialGradient(S * 0.42, S * 0.38, S * 0.05, S * 0.5, S * 0.5, S * 0.52);
    gr.addColorStop(0, '#fff3c4');
    gr.addColorStop(0.25, '#e8c46a');
    gr.addColorStop(0.6, '#a9802f');
    gr.addColorStop(0.85, '#6b4a17');
    gr.addColorStop(1, '#3a2a10');
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
    gr = g.createRadialGradient(S * 0.33, S * 0.3, 0, S * 0.33, S * 0.3, S * 0.09);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
    return tex(c);
  });
}

// Azulejo tiles: a 2×2 repeat of a hand-painted cobalt motif on glazed white, with grout lines.
const MOTIFS = ['rosette', 'quatrefoil', 'wave', 'star', 'leaf'];
export function azulejo(kind = 'rosette', { tint = PAL.cobalt, ground = PAL.porcelain } = {}) {
  return memo(`azulejo-${kind}-${tint}-${ground}`, () => {
    const S = 256;
    const c = canvas(S, S);
    const g = c.getContext('2d');
    const r = rng(MOTIFS.indexOf(kind) * 97 + 13);
    g.fillStyle = ground;
    g.fillRect(0, 0, S, S);
    const T = S / 2;
    for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
      g.save();
      g.translate(tx * T + T / 2, ty * T + T / 2);
      // slight glaze variation per tile
      g.fillStyle = `rgba(${200 + r() * 40},${210 + r() * 30},${235},${0.08 + r() * 0.06})`;
      g.fillRect(-T / 2, -T / 2, T, T);
      g.strokeStyle = tint;
      g.fillStyle = tint;
      g.lineCap = 'round';
      g.lineWidth = T * 0.045;
      paintMotif(g, kind, T, r);
      g.restore();
    }
    // grout
    g.strokeStyle = 'rgba(120,130,150,0.55)';
    g.lineWidth = 3;
    for (let i = 0; i <= 2; i++) {
      g.beginPath(); g.moveTo(i * T, 0); g.lineTo(i * T, S); g.stroke();
      g.beginPath(); g.moveTo(0, i * T); g.lineTo(S, i * T); g.stroke();
    }
    return tex(c, { repeat: true });
  });
}

function brushDot(g, x, y, rad) {
  g.beginPath();
  g.ellipse(x, y, rad, rad * 0.85, 0.3, 0, Math.PI * 2);
  g.fill();
}

function paintMotif(g, kind, T, r) {
  const h = T / 2;
  if (kind === 'rosette') {
    g.globalAlpha = 0.9;
    for (let k = 0; k < 8; k++) {
      g.save();
      g.rotate((k * Math.PI) / 4);
      g.beginPath();
      g.ellipse(0, -h * 0.42, h * 0.13, h * 0.3, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#f6f3ec';
    brushDot(g, 0, 0, h * 0.14);
    g.fillStyle = PAL.cobaltDeep;
    brushDot(g, 0, 0, h * 0.07);
    // corner quarter-circles make a pattern across tiles
    g.fillStyle = PAL.cobalt;
    for (const [cx, cy] of [[-h, -h], [h, -h], [-h, h], [h, h]]) { g.beginPath(); g.arc(cx, cy, h * 0.28, 0, Math.PI * 2); g.fill(); }
  } else if (kind === 'quatrefoil') {
    for (let k = 0; k < 4; k++) {
      g.save();
      g.rotate((k * Math.PI) / 2);
      g.beginPath();
      g.arc(0, -h * 0.38, h * 0.3, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
    brushDot(g, 0, 0, h * 0.12);
    g.beginPath();
    g.moveTo(-h, 0); g.lineTo(-h * 0.8, 0);
    g.moveTo(h, 0); g.lineTo(h * 0.8, 0);
    g.moveTo(0, -h); g.lineTo(0, -h * 0.8);
    g.moveTo(0, h); g.lineTo(0, h * 0.8);
    g.stroke();
  } else if (kind === 'wave') {
    for (let k = -2; k <= 2; k++) {
      g.beginPath();
      for (let x = -h; x <= h; x += 2) {
        const y = k * h * 0.4 + Math.sin((x / h) * Math.PI * 2) * h * 0.12;
        if (x === -h) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
  } else if (kind === 'star') {
    g.beginPath();
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8;
      const rr = k % 2 ? h * 0.25 : h * 0.62;
      g.lineTo(Math.sin(a) * rr, -Math.cos(a) * rr);
    }
    g.closePath();
    g.globalAlpha = 0.85;
    g.fill();
    g.globalAlpha = 1;
    g.fillStyle = '#f6f3ec';
    brushDot(g, 0, 0, h * 0.12);
  } else if (kind === 'leaf') {
    g.beginPath();
    g.moveTo(-h * 0.7, h * 0.7);
    g.quadraticCurveTo(0, 0, h * 0.7, -h * 0.7);
    g.stroke();
    for (let k = 0; k < 5; k++) {
      const t = -0.5 + k * 0.25;
      g.save();
      g.translate(t * h * 1.2, -t * h * 1.2);
      g.rotate(k % 2 ? 0.9 : -0.6);
      g.beginPath();
      g.ellipse(0, -h * 0.15, h * 0.08, h * 0.2, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
}

// Pale limestone with soft horizontal strata and speckle (the cliff the town is built on).
export function limestone() {
  return memo('limestone', () => {
    const W = 512, H = 512;
    const c = canvas(W, H);
    const g = c.getContext('2d');
    const r = rng(7);
    g.fillStyle = PAL.limestone;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) {
      const y = r() * H;
      const th = 4 + r() * 22;
      g.fillStyle = `rgba(${170 + r() * 30},${150 + r() * 30},${120 + r() * 25},${0.06 + r() * 0.1})`;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= W; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 6 + (r() - 0.5) * 4);
      g.lineTo(W, y + th);
      for (let x = W; x >= 0; x -= 32) g.lineTo(x, y + th + Math.sin(x * 0.017 + i) * 5);
      g.closePath();
      g.fill();
    }
    g.fillStyle = 'rgba(120,100,80,0.07)';
    for (let i = 0; i < 1600; i++) g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2);
    return tex(c, { repeat: true });
  });
}

// Terracotta roof tiles (barrel rows) — unglazed.
export function roofTiles() {
  return memo('roof', () => {
    const S = 128;
    const c = canvas(S, S);
    const g = c.getContext('2d');
    g.fillStyle = PAL.terracotta;
    g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 16) {
      for (let x = (y / 16) % 2 ? 8 : 0; x < S + 16; x += 16) {
        const gr = g.createLinearGradient(x - 8, 0, x + 8, 0);
        gr.addColorStop(0, 'rgba(90,40,25,0.45)');
        gr.addColorStop(0.5, 'rgba(255,190,150,0.25)');
        gr.addColorStop(1, 'rgba(90,40,25,0.45)');
        g.fillStyle = gr;
        g.fillRect(x - 8, y, 16, 16);
      }
      g.fillStyle = 'rgba(70,30,20,0.35)';
      g.fillRect(0, y + 14, S, 2);
    }
    return tex(c, { repeat: true });
  });
}

// Sky: pale gradient with soft painted clouds, wide enough to sit behind everything.
export function skyTexture() {
  return memo('sky', () => {
    const W = 512, H = 1024;
    const c = canvas(W, H);
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#8fb3df');
    gr.addColorStop(0.45, '#c9dcf0');
    gr.addColorStop(0.8, '#eef3f6');
    gr.addColorStop(1, '#f6efe2');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    const r = rng(3);
    for (let i = 0; i < 14; i++) {
      const x = r() * W, y = H * (0.1 + r() * 0.55), s = 40 + r() * 90;
      for (let k = 0; k < 6; k++) {
        const rad = s * (0.5 + r() * 0.5);
        const rg = g.createRadialGradient(x + (r() - 0.5) * s, y + (r() - 0.5) * s * 0.3, 0, x, y, rad);
        rg.addColorStop(0, 'rgba(255,255,255,0.35)');
        rg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = rg;
        g.fillRect(x - rad - s, y - rad - s, (rad + s) * 2, (rad + s) * 2); // only the gradient's box
      }
    }
    return tex(c);
  });
}

// A figurine's painted coat: cobalt brushwork over glaze, per character kind.
export function figurePaint(kind) {
  return memo(`paint-${kind}`, () => {
    const S = 256;
    const c = canvas(S, S);
    const g = c.getContext('2d');
    const r = rng(kind.length * 31 + kind.charCodeAt(0));
    g.fillStyle = PAL.porcelain;
    g.fillRect(0, 0, S, S);
    g.strokeStyle = PAL.cobalt;
    g.fillStyle = PAL.cobalt;
    g.lineCap = 'round';
    if (kind === 'wren') {
      g.fillStyle = '#2353a8';
      g.fillRect(0, 0, S, S);
      g.strokeStyle = '#9ec0f0';
      g.lineWidth = 4;
      for (let y = 16; y < S; y += 22) for (let x = (y / 22) % 2 ? 0 : 12; x < S + 20; x += 24) {
        g.globalAlpha = 0.7;
        g.beginPath();
        g.arc(x, y, 9, 0.15 * Math.PI, 0.85 * Math.PI);
        g.stroke();
      }
      g.globalAlpha = 1;
    } else if (kind === 'feathers' || kind === 'gran') {
      // scalloped feather strokes in rows
      g.lineWidth = 5;
      for (let y = 20; y < S; y += 26) for (let x = (y / 26) % 2 ? 0 : 14; x < S + 20; x += 28) {
        g.globalAlpha = kind === 'gran' ? 0.45 : 0.85;
        g.beginPath();
        g.arc(x, y, 11, 0.15 * Math.PI, 0.85 * Math.PI);
        g.stroke();
      }
      g.globalAlpha = 1;
    } else if (kind === 'cat') {
      g.lineWidth = 14;
      for (let i = 0; i < 9; i++) {
        const x = 10 + i * 28 + r() * 6;
        g.beginPath();
        g.moveTo(x, 0);
        g.bezierCurveTo(x + 14, S * 0.3, x - 12, S * 0.6, x + 6, S);
        g.globalAlpha = 0.75;
        g.stroke();
      }
      g.globalAlpha = 1;
    } else if (kind === 'seal') {
      g.fillStyle = '#c9d5e4';
      g.fillRect(0, 0, S, S);
      g.fillStyle = PAL.cobaltSoft;
      for (let i = 0; i < 40; i++) { g.globalAlpha = 0.5 + r() * 0.4; brushDot(g, r() * S, r() * S, 4 + r() * 8); }
      g.globalAlpha = 1;
    } else if (kind === 'goat') {
      g.lineWidth = 5;
      for (let i = 0; i < 46; i++) {
        const x = r() * S, y = r() * S;
        g.globalAlpha = 0.7;
        g.beginPath();
        g.arc(x, y, 7 + r() * 4, 0, Math.PI * 1.5);
        g.stroke();
      }
      g.globalAlpha = 1;
    } else if (kind === 'pig') {
      g.fillStyle = '#f7e3df';
      g.fillRect(0, 0, S, S);
      g.fillStyle = PAL.cobalt;
      for (let i = 0; i < 16; i++) {
        const x = r() * S, y = r() * S;
        for (let k = 0; k < 5; k++) {
          g.save(); g.translate(x, y); g.rotate((k * Math.PI * 2) / 5);
          g.beginPath(); g.ellipse(0, -7, 3.5, 7, 0, 0, Math.PI * 2); g.fill(); g.restore();
        }
        g.fillStyle = PAL.lemon; brushDot(g, x, y, 3); g.fillStyle = PAL.cobalt;
      }
    } else if (kind === 'gull') {
      g.fillStyle = PAL.porcelain;
      g.fillRect(0, 0, S, S);
      g.fillStyle = '#9fb0c8';
      g.fillRect(0, S * 0.45, S, S * 0.55);
      g.strokeStyle = PAL.cobaltDeep;
      g.lineWidth = 4;
      for (let x = 0; x < S; x += 22) { g.beginPath(); g.moveTo(x, S * 0.47); g.lineTo(x + 10, S * 0.6); g.stroke(); }
    } else if (kind === 'crate') {
      g.fillStyle = '#e9dcc0';
      g.fillRect(0, 0, S, S);
      g.strokeStyle = '#a07a4a';
      g.lineWidth = 6;
      for (let y = 0; y <= S; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
      g.strokeStyle = PAL.cobalt;
      g.lineWidth = 10;
      g.strokeRect(14, 14, S - 28, S - 28);
    } else if (kind === 'sack') {
      g.fillStyle = '#cdb184';
      g.fillRect(0, 0, S, S);
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(110,80,40,${r() * 0.22})`; g.fillRect(r() * S, r() * S, 2, 7); }
      g.fillStyle = PAL.cobalt;
      g.fillRect(0, S * 0.42, S, S * 0.16);
      g.fillStyle = '#f7f3ea';
      g.font = 'bold 34px Georgia, serif';
      g.textAlign = 'center';
      g.fillText('POST', S / 2, S * 0.545);
    } else {
      g.lineWidth = 6;
      for (let i = 0; i < 12; i++) { g.globalAlpha = 0.6; g.beginPath(); g.arc(r() * S, r() * S, 10 + r() * 20, 0, Math.PI); g.stroke(); }
      g.globalAlpha = 1;
    }
    return tex(c, { repeat: true });
  });
}

// Round blob shadow (Low tier and contact shadows on every tier).
export function blobTexture() {
  return memo('blob', () => {
    const S = 128;
    const c = canvas(S, S);
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, 'rgba(20,30,60,0.55)');
    gr.addColorStop(0.6, 'rgba(20,30,60,0.22)');
    gr.addColorStop(1, 'rgba(20,30,60,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
    return tex(c, { srgb: false });
  });
}

// Soft glow sprite (goal markers, glints, sparkles).
export function glowTexture() {
  return memo('glow', () => {
    const S = 128;
    const c = canvas(S, S);
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.25, 'rgba(255,250,230,0.6)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
    return tex(c, { srgb: false });
  });
}

// Upright glow for "you can drop here": bright at the floor, fading upward, soft at the sides.
export function pillarTexture() {
  return memo('pillar', () => {
    const W = 64, H = 128;
    const c = canvas(W, H);
    const g = c.getContext('2d');
    const img = g.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const fy = 1 - y / (H - 1); // 1 at the top row of the canvas → we want bright at the bottom
      const v = Math.pow(1 - fy, 2.2) * 0.9 + 0.1 * (1 - fy);
      const ex = Math.min(x, W - 1 - x) / (W * 0.18);
      const a = Math.min(1, ex) * v;
      const i = (y * W + x) * 4;
      img.data[i] = 255; img.data[i + 1] = 255; img.data[i + 2] = 255; img.data[i + 3] = Math.round(a * 255);
    }
    g.putImageData(img, 0, 0);
    return tex(c, { srgb: false });
  });
}
