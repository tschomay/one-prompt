// Felt materials, all generated in code. One fibre-noise canvas gives every felt surface its
// texture; Low uses flat Lambert colour with the same silhouettes and stitching (its own look).
import * as THREE from 'three';

let fibreCanvas = null;
let fibreTex = null;

// A seeded RNG so every visit gets the same felt.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Greyscale fibre map: short strokes in random directions over soft noise. Used as a bump map.
export function fibreTexture() {
  if (fibreTex) return fibreTex;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = rng(7);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 2600; i++) {
    const x = r() * size;
    const y = r() * size;
    const a = r() * Math.PI * 2;
    const len = 3 + r() * 7;
    const v = r() > 0.5 ? 255 : 0;
    g.strokeStyle = `rgba(${v},${v},${v},${0.08 + r() * 0.12})`;
    g.lineWidth = 0.6 + r() * 0.8;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  fibreCanvas = c;
  fibreTex = new THREE.CanvasTexture(c);
  fibreTex.wrapS = fibreTex.wrapT = THREE.RepeatWrapping;
  fibreTex.colorSpace = THREE.NoColorSpace;
  fibreTex.anisotropy = 4;
  return fibreTex;
}

// Cache of materials by colour and style. `bumpy` is false on Low.
export class FeltMats {
  constructor({ lit = 'standard' } = {}) {
    this.lit = lit; // 'standard' (Medium/High) | 'lambert' (Low)
    this.cache = new Map();
  }

  get(hex, opts = {}) {
    const key = `${hex}|${opts.emissive || ''}|${opts.opacity ?? 1}|${opts.flat ? 1 : 0}`;
    let m = this.cache.get(key);
    if (m) return m;
    const common = { color: new THREE.Color(hex), transparent: (opts.opacity ?? 1) < 1, opacity: opts.opacity ?? 1 };
    if (this.lit === 'lambert') {
      m = new THREE.MeshLambertMaterial({ ...common });
    } else {
      m = new THREE.MeshStandardMaterial({
        ...common,
        roughness: 0.96,
        metalness: 0,
        bumpMap: fibreTexture(),
        bumpScale: opts.flat ? 0.0 : 0.9,
      });
    }
    if (opts.emissive) {
      m.emissive = new THREE.Color(opts.emissive);
      m.emissiveIntensity = opts.emissiveIntensity ?? 0.35;
    }
    this.cache.set(key, m);
    return m;
  }
}

// Plot palette: oatmeal, sage, moss, a faded rose and a blue-grey, chosen to read as a quilt.
export const QUILT = ['#b9c99f', '#a7bb8a', '#d8c79a', '#c9b3a6', '#a9bcc2', '#cfd6a5'];
export const COL = {
  table: '#6f8a5f',
  stitch: '#e3a93b',
  stitchDark: '#b5791d',
  marigold: '#ef9a2f',
  marigoldCore: '#c96a14',
  leaf: '#5f8f4e',
  leafLight: '#7fae5c',
  bean: '#4f7d46',
  beanPod: '#86b14f',
  marrowBody: '#8fbf6a',
  marrowStripe: '#5e9347',
  marrowTop: '#e8d377',
  clover: '#7cb873',
  cloverFlower: '#fff6e4',
  stone: '#8e8a9a',
  stoneLight: '#b7b2c2',
  pond: '#5d8fa3',
  pondRim: '#89b5c2',
  sprout: '#6fa35a',
  rose: '#e7a9b5',
  clay: '#c2543b',
  plum: '#4b2e3f',
};
