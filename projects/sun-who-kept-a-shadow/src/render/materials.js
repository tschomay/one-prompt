// Shared materials: a soft 4-step toon ramp, per-chapter palettes, and small procedural textures.
import * as THREE from 'three';

let ramp;
export function toonRamp() {
  if (ramp) return ramp;
  const data = new Uint8Array([70, 140, 205, 255]);
  ramp = new THREE.DataTexture(data, 4, 1, THREE.RedFormat);
  ramp.minFilter = THREE.NearestFilter;
  ramp.magFilter = THREE.NearestFilter;
  ramp.generateMipmaps = false;
  ramp.needsUpdate = true;
  return ramp;
}

const cache = new Map();
/** Toon material, cached by colour + options. */
export function toon(color, opts = {}) {
  const key = `${color}|${opts.emissive || ''}|${opts.vertexColors ? 1 : 0}|${opts.transparent ? opts.opacity : ''}|${opts.side || ''}|${opts.map ? opts.map.uuid : ''}`;
  if (cache.has(key)) return cache.get(key);
  const m = new THREE.MeshToonMaterial({
    color: new THREE.Color(color),
    gradientMap: toonRamp(),
    vertexColors: !!opts.vertexColors,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    map: opts.map || null,
  });
  if (opts.emissive) { m.emissive = new THREE.Color(opts.emissive); m.emissiveIntensity = opts.emissiveIntensity ?? 1; }
  cache.set(key, m);
  return m;
}

export function basic(color, opts = {}) {
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: !!opts.transparent, opacity: opts.opacity ?? 1, depthWrite: opts.depthWrite ?? true, side: opts.side ?? THREE.FrontSide, toneMapped: false });
}

// Per-chapter art direction. Digits in level maps ("blocks") render differently per chapter.
export const THEMES = {
  1: { name: 'garden', grass: '#a8dc7c', grass2: '#94cf6c', soil: '#b9805a', soilDark: '#7c4f3a', path: '#efe2c8', block: 'hedge', blockColor: '#4f9a5c', blockColor2: '#3f8650', water: '#7cc7e8', accent: '#ff8fa3', flowers: ['#ff8fa3', '#ffd166', '#c3a6ff', '#ffffff'], tree: '#4f9a5c', trunk: '#8a5a3c' },
  2: { name: 'patch', grass: '#b9d77a', grass2: '#a3c767', soil: '#a8724c', soilDark: '#6e4633', path: '#e9d3a6', block: 'hay', blockColor: '#e8c25c', blockColor2: '#d1a843', water: '#79c3dd', accent: '#ffcf4a', flowers: ['#ffcf4a', '#ff9f5a', '#ffffff'], tree: '#6da656', trunk: '#8a5a3c' },
  3: { name: 'hollow', grass: '#e8eefb', grass2: '#d7e1f6', soil: '#9aa3c4', soilDark: '#6b7398', path: '#c8d4ee', block: 'rock', blockColor: '#8f95b8', blockColor2: '#767ca3', water: '#a9d8f0', accent: '#9fe3ff', flowers: ['#c9b8ff', '#ffffff'], tree: '#3f6f73', trunk: '#6b4f45' },
  4: { name: 'orchard', grass: '#c4d67f', grass2: '#adc26c', soil: '#b07a52', soilDark: '#74503a', path: '#ead2a8', block: 'wall', blockColor: '#c9a27e', blockColor2: '#ad8664', water: '#7fc0d8', accent: '#ff7a6b', flowers: ['#ff7a6b', '#ffd166', '#ffffff'], tree: '#5f9a4e', trunk: '#80553a' },
  5: { name: 'hill', grass: '#a7c48a', grass2: '#93b277', soil: '#8f6c5c', soilDark: '#5f4640', path: '#d8cbb5', block: 'stone', blockColor: '#a39fb8', blockColor2: '#8a85a3', water: '#86b9d8', accent: '#c58bff', flowers: ['#c58bff', '#ff9fd0', '#ffffff'], tree: '#55895a', trunk: '#73503d' },
};

/** A tiny canvas texture helper (dial faces, ice sparkle, etc.). */
export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Deterministic pseudo-random generator so every diorama is built the same way every time. */
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
