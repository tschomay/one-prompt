import * as THREE from 'three';

const cache = new Map();
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, rep) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (rep) t.repeat.set(rep, rep); return t; }
function rnd(seed) { let a = seed; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }

// Felt fibre texture (greyscale, tinted by material colour).
export function feltTexture(size = 256, seed = 7) {
  const k = 'felt' + size + seed; if (cache.has(k)) return cache.get(k);
  const [c, g] = canvas(size, size); const r = rnd(seed);
  g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, size, size);
  const img = g.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) { const n = 222 + r() * 33; img.data[i] = img.data[i + 1] = img.data[i + 2] = n; }
  g.putImageData(img, 0, 0);
  g.lineCap = 'round';
  for (let i = 0; i < size * 5; i++) {
    const x = r() * size, y = r() * size, a = r() * 6.28, l = 3 + r() * 7;
    g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.10)'; g.lineWidth = 0.7 + r() * 0.8;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  const t = tex(c); cache.set(k, t); return t;
}

// Patch texture: pattern + stitched hem. `pattern`: plain | dots | stripes | gingham | zig
export function patchTexture(pattern = 'plain') {
  const k = 'patch' + pattern; if (cache.has(k)) return cache.get(k);
  const S = 256, [c, g] = canvas(S, S); const r = rnd(pattern.length * 977);
  g.drawImage(feltTexture(256, 3).image, 0, 0);
  g.globalAlpha = 0.5;
  if (pattern === 'dots') { g.fillStyle = '#ffffff'; for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { g.beginPath(); g.arc(30 + x * 50 + (y % 2) * 25, 30 + y * 50, 9, 0, 6.3); g.fill(); } }
  if (pattern === 'stripes') { g.fillStyle = '#ffffff'; for (let i = 0; i < 8; i++) g.fillRect(i * 32 + 6, 0, 12, S); }
  if (pattern === 'gingham') { g.fillStyle = '#ffffff'; for (let i = 0; i < 8; i += 2) { g.fillRect(i * 32, 0, 32, S); g.fillRect(0, i * 32, S, 32); } }
  if (pattern === 'zig') { g.strokeStyle = '#fff'; g.lineWidth = 8; for (let y = 20; y < S; y += 48) { g.beginPath(); for (let x = 0; x <= S; x += 32) g.lineTo(x, y + ((x / 32) % 2 ? 14 : -14)); g.stroke(); } }
  g.globalAlpha = 1;
  // hem + running stitch
  g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 5; g.strokeRect(5, 5, S - 10, S - 10);
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 5; g.setLineDash([14, 10]); g.strokeRect(20, 20, S - 40, S - 40);
  g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2; g.setLineDash([14, 10]); g.lineDashOffset = -1; g.strokeRect(22, 23, S - 40, S - 40);
  const t = tex(c); cache.set(k, t); return t;
}

export function tableTexture() {
  const k = 'table'; if (cache.has(k)) return cache.get(k);
  const [c, g] = canvas(512, 512); g.drawImage(feltTexture(256, 11).image, 0, 0, 512, 512);
  const t = tex(c, 6); cache.set(k, t); return t;
}

const RIM = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
    `float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.6);
     outgoingLight += rim * 0.2 * diffuseColor.rgb + rim * 0.04;
     #include <opaque_fragment>`);
};

export function felt(color, { map = null, emissive = 0, flat = false } = {}) {
  const key = 'felt:' + color + ':' + (map ? map.uuid : '') + ':' + emissive;
  if (cache.has(key)) return cache.get(key);
  const m = new THREE.MeshLambertMaterial({ color, map: map || feltTexture(), flatShading: flat });
  if (emissive) { m.emissive = new THREE.Color(color); m.emissiveIntensity = emissive; }
  m.onBeforeCompile = RIM;
  cache.set(key, m); return m;
}
export function solid(color, opts = {}) { const key = 'solid:' + color + JSON.stringify(opts); if (cache.has(key)) return cache.get(key); const m = new THREE.MeshLambertMaterial({ color, ...opts }); m.onBeforeCompile = RIM; cache.set(key, m); return m; }
export function glossy(color, shine = 40) { const key = 'gl:' + color; if (cache.has(key)) return cache.get(key); const m = new THREE.MeshPhongMaterial({ color, shininess: shine, specular: 0x888888 }); cache.set(key, m); return m; }

export function blobTexture() {
  const k = 'blob'; if (cache.has(k)) return cache.get(k);
  const [c, g] = canvas(64, 64); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); cache.set(k, t); return t;
}
export function puffTexture() {
  const k = 'puff'; if (cache.has(k)) return cache.get(k);
  const [c, g] = canvas(64, 64); const gr = g.createRadialGradient(32, 32, 4, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); cache.set(k, t); return t;
}
export function wingTexture(kind) {
  const k = 'wing' + kind; if (cache.has(k)) return cache.get(k);
  const W = 256, H = 256, [c, g] = canvas(W, H);
  const base = { moth: ['#c9b08a', '#8a6f4d'], dusty: ['#cfcfd2', '#9a9aa4'], duchess: ['#bfe3b0', '#6aa778'] }[kind];
  g.beginPath(); g.moveTo(0, 120);
  g.bezierCurveTo(40, 0, 200, 0, 256, 60); g.bezierCurveTo(250, 140, 180, 240, 60, 230); g.bezierCurveTo(20, 200, 0, 160, 0, 120);
  const gr = g.createLinearGradient(0, 0, 256, 256); gr.addColorStop(0, base[0]); gr.addColorStop(1, base[1]);
  g.fillStyle = gr; g.fill(); g.clip();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(0, 120); g.quadraticCurveTo(100, 40 + i * 28, 250, 20 + i * 36); g.stroke(); }
  g.fillStyle = kind === 'duchess' ? '#f4e6a0' : '#f2e2c0'; g.beginPath(); g.arc(170, 105, 34, 0, 6.3); g.fill();
  g.fillStyle = kind === 'duchess' ? '#4e6fa8' : '#5a4630'; g.beginPath(); g.arc(170, 105, 21, 0, 6.3); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(163, 98, 7, 0, 6.3); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; cache.set(k, t); return t;
}
export function textTexture(txt, color = '#fff') { const [c, g] = canvas(128, 64); g.font = '700 44px system-ui'; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 64, 34); const t = new THREE.CanvasTexture(c); return t; }

export function tapeTexture() {
  const k = 'tape'; if (cache.has(k)) return cache.get(k);
  const [c, g] = canvas(1024, 64); g.fillStyle = '#f3e8c8'; g.fillRect(0, 0, 1024, 64);
  g.fillStyle = '#6b4a2a'; for (let i = 0; i < 100; i++) { g.fillRect(i * 10.24, 0, 2, i % 5 ? 16 : 30); }
  g.font = '700 16px system-ui'; for (let i = 0; i < 20; i++) g.fillText(String(i), i * 51.2 + 6, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; cache.set(k, t); return t;
}
