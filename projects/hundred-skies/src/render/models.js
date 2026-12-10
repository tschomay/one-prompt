// Every model is built here from primitives, coloured per vertex, merged into one geometry per figure, and drawn
// with one shared paper shader. The camera looks down the -z axis, so "the front" of a figure is +z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hex } from './palettes.js';

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();

function colored(geo, col) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const [r, gg, b] = Array.isArray(col) ? col : hex(col);
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = r; c[i * 3 + 1] = gg; c[i * 3 + 2] = b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

// A tiny builder: b.add(geometry, colour, {p:[x,y,z], r:[rx,ry,rz], s:[sx,sy,sz]})
export function builder() {
  const parts = [];
  const api = {
    add(geo, col, t = {}) {
      const g = colored(geo, col);
      tmpE.set(...(t.r || [0, 0, 0]));
      tmpQ.setFromEuler(tmpE);
      const s = t.s === undefined ? [1, 1, 1] : typeof t.s === 'number' ? [t.s, t.s, t.s] : t.s;
      tmpM.compose(new THREE.Vector3(...(t.p || [0, 0, 0])), tmpQ, new THREE.Vector3(...s));
      g.applyMatrix4(tmpM);
      parts.push(g);
      return api;
    },
    sphere(r, col, t = {}, seg = 12) { return api.add(new THREE.SphereGeometry(r, seg, Math.max(6, seg >> 1)), col, t); },
    box(w, h, d, col, t = {}) { return api.add(new THREE.BoxGeometry(w, h, d), col, t); },
    cyl(r1, r2, h, col, t = {}, seg = 10) { return api.add(new THREE.CylinderGeometry(r1, r2, h, seg), col, t); },
    cone(r, h, col, t = {}, seg = 10) { return api.add(new THREE.ConeGeometry(r, h, seg), col, t); },
    torus(r, tube, col, t = {}, seg = 16) { return api.add(new THREE.TorusGeometry(r, tube, 6, seg), col, t); },
    flat(pts, col, t = {}, depth = 1.2) {
      const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
      return api.add(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false }), col, t);
    },
    eyes(x, y, z, size = 3, gap = 6, look = [0, -0.6]) {
      for (const sx of [-1, 1]) {
        api.sphere(size, '#ffffff', { p: [x + sx * gap, y, z], s: [1, 1, 0.6] }, 10);
        api.sphere(size * 0.55, '#1b1530', { p: [x + sx * gap + look[0] * size * 0.4, y + look[1] * size * 0.4, z + size * 0.45], s: [1, 1, 0.5] }, 8);
      }
      return api;
    },
    build() {
      const g = mergeGeometries(parts, false);
      g.computeBoundingSphere();
      return g;
    },
  };
  return api;
}

// ---------- the paper shader ----------
const PAPER_VS = /* glsl */`
  attribute vec3 color;
  varying vec3 vCol; varying vec3 vN; varying vec3 vW; varying vec3 vV;
  void main() {
    vCol = color;
    vN = normalize(normalMatrix * normal);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vec4 mv = viewMatrix * w;
    vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;
const PAPER_FS = /* glsl */`
  uniform vec3 uLight; uniform vec3 uShade; uniform vec3 uRim; uniform float uFlash; uniform float uAlpha; uniform float uBack;
  varying vec3 vCol; varying vec3 vN; varying vec3 vW; varying vec3 vV;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  void main() {
    vec3 n = normalize(vN);
    float lv = length(vV); vec3 v = lv > 1e-4 ? vV / lv : vec3(0.0, 0.0, 1.0);
    float l = dot(n, normalize(vec3(-0.45, 0.55, 0.75)));
    // three-step paper ramp: shade, mid, lit
    float t = 0.5 + 0.28 * smoothstep(-0.25, -0.05, l) + 0.22 * smoothstep(0.35, 0.5, l);
    vec3 c = vCol * mix(uShade, uLight, t);
    // fibres: two scales of value noise in world space
    float fib = vnoise(vW.xy * 0.9) * 0.6 + vnoise(vW.xy * 3.1 + 7.0) * 0.4;
    c *= 0.92 + 0.12 * fib;
    float rim = 1.0 - max(dot(n, v), 0.0);
    c += uRim * rim * rim * 0.35;
    c += vCol * uBack * 0.25;
    c = mix(c, vec3(1.0, 0.98, 0.92), clamp(uFlash, 0.0, 1.0));
    gl_FragColor = vec4(clamp(c, 0.0, 1.0), uAlpha);
  }`;

export function paperMaterial(pal, opts = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: PAPER_VS, fragmentShader: PAPER_FS,
    uniforms: {
      uLight: { value: new THREE.Color(pal.light) }, uShade: { value: new THREE.Color(opts.shade || '#7a6f8f') },
      uRim: { value: new THREE.Color(pal.light) }, uFlash: { value: 0 }, uAlpha: { value: 1 }, uBack: { value: opts.back || 0 },
    },
    transparent: !!opts.transparent, depthWrite: !opts.transparent,
  });
}

// ---------- the kite ----------
export function kiteGeometry(pal) {
  const b = builder();
  const H = 22, Wd = 15, top = 9;
  // dark outline diamond behind
  b.flat([[0, H + 2.4], [Wd + 2.4, top], [0, -H - 2.4], [-Wd - 2.4, top]], '#141026', { p: [0, 0, -1.6] }, 1);
  // four panels: two colours, and the patched corner
  b.flat([[0, H], [Wd, top], [0, top]], pal.kiteA);
  b.flat([[0, H], [0, top], [-Wd, top]], pal.kiteB);
  b.flat([[0, top], [Wd, top], [0, -H]], pal.kiteB);
  b.flat([[0, top], [0, -H], [-Wd, top]], pal.kiteA);
  // the patch: a mended square on the lower left panel
  b.flat([[-7, 2], [-3, 2], [-3, -3], [-7, -3]], pal.patch, { p: [0, 0, 1.3] }, 0.4);
  // spars
  b.box(1.4, 2 * H, 1, '#5a3b22', { p: [0, 0, 1.6] });
  b.box(2 * Wd, 1.4, 1, '#5a3b22', { p: [0, top, 1.6] });
  // the knot: the only part that can be hit
  b.sphere(2.6, '#ffd23f', { p: [0, 0, 2.6] }, 10);
  return b.build();
}

// ---------- enemies ----------
const DARK = '#1b1530';
const M = {};

M.pinwheel = () => {
  const b = builder();
  const cols = ['#ff4f8b', '#ffd23f', '#27d3ff', '#9be22e'];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    b.flat([[0, 0], [15, 2], [11, 11]], cols[i], { r: [0, 0, a] });
  }
  b.cyl(2.2, 2.2, 3, '#f5efe0', { r: [Math.PI / 2, 0, 0], p: [0, 0, 1.5] });
  return b.build();
};
M.plane = () => {
  const b = builder();
  b.flat([[16, 0], [-12, 9], [-7, 0]], '#f7f2e6');
  b.flat([[16, 0], [-7, 0], [-12, -9]], '#e6dcc6');
  b.box(22, 1, 1.4, '#c9b99a', { p: [2, 0, 1.2] });
  return b.build();
};
M.puff = () => {
  const b = builder();
  b.sphere(10, '#eef8ff', { p: [0, 0, 0] }).sphere(7, '#ffffff', { p: [-8, -2, 1] }).sphere(7, '#e3f1ff', { p: [8, -2, 1] }).sphere(6, '#ffffff', { p: [3, 6, 2] });
  b.eyes(0, 0, 9, 2.4, 4.5, [0, -0.7]);
  return b.build();
};
M.umbrella = () => {
  const b = builder();
  const cols = ['#e94f37', '#fff3d6'];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, a2 = ((i + 1) / 8) * Math.PI * 2;
    b.flat([[0, 0], [Math.cos(a) * 18, Math.sin(a) * 18], [Math.cos(a2) * 18, Math.sin(a2) * 18]], cols[i % 2], {}, 1.5);
  }
  b.sphere(2.5, '#5a3b22', { p: [0, 0, 2] });
  return b.build();
};
M.balloon = () => {
  const b = builder();
  b.sphere(12, '#ff4f8b', { s: [1, 1.15, 1] }, 14).sphere(3, '#ffd0e0', { p: [-4, 5, 9] }).cone(3, 4, '#d43a72', { p: [0, -14, 0], r: [Math.PI, 0, 0] });
  b.eyes(0, 1, 11, 2.2, 4.2, [0, -0.5]);
  return b.build();
};
M.cloudlet = () => {
  const b = builder();
  b.sphere(13, '#b8c6d8').sphere(10, '#c9d5e4', { p: [-13, -2, 0] }).sphere(10, '#a9b8cc', { p: [13, -3, 0] }).sphere(8, '#d5e0ee', { p: [4, 8, 2] });
  b.eyes(0, -1, 12, 2.4, 5, [0, -0.8]);
  return b.build();
};
M.leaf = () => {
  const b = builder();
  b.flat([[0, 14], [7, 6], [8, -4], [0, -12], [-8, -4], [-7, 6]], '#9bc53d');
  b.box(1, 24, 1, '#5e7d22', { p: [0, 1, 1.2] });
  return b.build();
};
M.hailcloud = () => {
  const b = builder();
  b.sphere(14, '#8d90b8').sphere(10, '#7a7da8', { p: [-13, -3, 0] }).sphere(10, '#9a9dc4', { p: [13, -2, 0] }).sphere(4, '#e6f6ff', { p: [-6, -12, 3] }).sphere(3.5, '#e6f6ff', { p: [7, -13, 3] });
  b.eyes(0, 0, 13, 2.6, 5.4, [0, -0.8]);
  b.box(10, 2, 1, DARK, { p: [0, 7, 13], r: [0, 0, 0.2] });
  return b.build();
};
M.icicle = () => builder().cone(6, 26, '#c9f2ff', { r: [Math.PI, 0, 0] }, 6).build();
M.rod = () => {
  const b = builder();
  b.cyl(1.4, 1.4, 26, '#9a8f7a', { p: [0, -4, 0] }).sphere(5, '#ffd84a', { p: [0, 10, 0] }).cone(4, 7, '#c9a227', { p: [0, 16, 0] });
  return b.build();
};
M.stormeye = () => {
  const b = builder();
  b.sphere(14, '#3d3a6e').sphere(7, '#ffffff', { p: [0, 0, 10], s: [1, 1, 0.5] }).sphere(4, '#b072ff', { p: [0, -1, 13], s: [1, 1, 0.5] }).sphere(2, DARK, { p: [0, -1.5, 15] });
  return b.build();
};
M.rocket = () => {
  const b = builder();
  b.cyl(3.4, 3.4, 16, '#e63946').cone(3.4, 7, '#ffd84a', { p: [0, 11.5, 0] }).flat([[-3, -8], [-8, -12], [-3, -4]], '#ffd84a').flat([[3, -8], [8, -12], [3, -4]], '#ffd84a');
  return b.build();
};
M.catwheel = () => {
  const b = builder();
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.cyl(2.2, 2.2, 12, i % 2 ? '#ffd84a' : '#ff4f8b', { p: [Math.cos(a) * 9, Math.sin(a) * 9, 0], r: [0, 0, a] }); }
  b.torus(9, 1.4, '#5a3b22').sphere(3, '#f5efe0');
  return b.build();
};
M.rival = () => {
  const b = builder();
  b.flat([[0, 19], [13, 6], [0, -17], [-13, 6]], '#141026', { p: [0, 0, -1.2] }, 1);
  b.flat([[0, 17], [11, 6], [0, -15], [-11, 6]], '#d62839');
  b.flat([[0, 17], [11, 6], [0, 6]], '#1b1530', { p: [0, 0, 0.3] }, 1);
  b.box(1.2, 32, 1, '#5a3b22', { p: [0, 1, 1.4] }).box(22, 1.2, 1, '#5a3b22', { p: [0, 6, 1.4] });
  b.eyes(0, 2, 3, 2.2, 4.2, [0, -0.6]);
  return b.build();
};
M.boxkite = () => {
  const b = builder();
  for (const y of [-10, 10]) b.box(26, 8, 14, '#fb8500', { p: [0, y, 0] });
  for (const x of [-13, 13]) b.box(1.5, 30, 1.5, '#5a3b22', { p: [x, 0, 8] });
  b.eyes(0, 10, 8, 2.6, 6, [0, -0.6]);
  return b.build();
};
M.contrail = () => {
  const b = builder();
  b.flat([[18, 0], [-10, 11], [-5, 0]], '#e9eef6').flat([[18, 0], [-5, 0], [-10, -11]], '#c8d0dc');
  b.box(24, 1.2, 1.4, '#8fa0b8', { p: [3, 0, 1.2] });
  return b.build();
};
M.windsock = () => {
  const b = builder();
  for (let i = 0; i < 4; i++) b.cyl(9 - i * 1.6, 9 - (i + 1) * 1.6, 7, i % 2 ? '#ffffff' : '#ff5a36', { p: [0, 10 - i * 7, 0] }, 12);
  b.torus(9, 1.2, '#5a3b22', { p: [0, 13.5, 0], r: [Math.PI / 2, 0, 0] });
  return b.build();
};
M.wisp = () => {
  const b = builder();
  b.sphere(10, '#4dffb5').sphere(6, '#d9fff0', { p: [0, 2, 5] });
  b.eyes(0, 1, 9, 2, 3.6, [0, -0.6]);
  return b.build();
};
M.curtain = () => {
  const b = builder();
  for (let i = 0; i < 5; i++) b.box(5, 26 - Math.abs(i - 2) * 4, 1.5, i % 2 ? '#b072ff' : '#4dffb5', { p: [(i - 2) * 6, 0, 0] });
  b.sphere(5, '#e8fff6', { p: [0, 14, 2] });
  return b.build();
};
M.stormcell = () => {
  const b = builder();
  b.sphere(16, '#4f5a68').sphere(11, '#5d6a78', { p: [-15, -3, 0] }).sphere(11, '#3f4a58', { p: [15, -2, 0] }).sphere(9, '#6b7886', { p: [5, 10, 2] });
  b.eyes(0, 0, 15, 3, 6, [0, -0.8]);
  b.box(12, 2, 1, DARK, { p: [0, 8, 16], r: [0, 0, -0.25] });
  return b.build();
};

// ---------- bosses ----------
M.weathervane = () => {
  const b = builder();
  b.box(3, 44, 3, '#3c3a44').box(40, 2.4, 2.4, '#3c3a44', { p: [0, -6, 0] });
  b.flat([[-4, 0], [14, 6], [20, 18], [6, 16], [-6, 8]], '#c9a227', { p: [0, 12, 0] }, 2);   // the cockerel's tail
  b.sphere(6, '#d9b23a', { p: [-6, 16, 0] }).cone(2.5, 6, '#e94f37', { p: [-12, 16, 0], r: [0, 0, Math.PI / 2] });
  b.eyes(-6, 17, 5, 1.8, 2.6, [-0.4, 0]);
  for (const [l, x, y] of [[0, 0, 26], [1, 22, -6], [2, 0, -26], [3, -22, -6]]) b.sphere(3, ['#e94f37', '#27d3ff', '#9be22e', '#ffd23f'][l], { p: [x, y, 0] });
  return b.build();
};
M.laundry = () => {
  const b = builder();
  b.box(300, 1.2, 1.2, '#6b5a48', { p: [0, 10, 0] });
  for (const x of [-150, 150]) b.cyl(2.5, 2.5, 40, '#5a3b22', { p: [x, 0, 0] });
  const cols = ['#7fc6ff', '#ff8fab', '#ffd166', '#9be22e', '#b072ff'];
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 60;
    b.flat([[-12, 8], [12, 8], [16, 2], [10, 0], [10, -16], [-10, -16], [-10, 0], [-16, 2]], cols[i], { p: [x, 0, 0] }, 1.6);
    b.box(2, 6, 2, '#c9a227', { p: [x - 6, 10, 1] }).box(2, 6, 2, '#c9a227', { p: [x + 6, 10, 1] });
    b.eyes(x, -3, 2.2, 1.8, 3.4, [0, -0.6]);
  }
  return b.build();
};
M.hotair = () => {
  const b = builder();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.sphere(22, i % 2 ? '#e94f37' : '#ffd166', { p: [0, 8, 0], s: [0.38, 1.05, 1], r: [0, a, 0] }, 12); }
  b.box(12, 9, 9, '#8a5a32', { p: [0, -26, 0] }).box(1, 12, 1, '#5a3b22', { p: [-5, -18, 3] }).box(1, 12, 1, '#5a3b22', { p: [5, -18, 3] });
  b.eyes(0, 10, 21, 3, 7, [0, -0.6]);
  return b.build();
};
M.ferris = () => {
  const b = builder();
  b.torus(92, 2.2, '#f5efe0', {}, 40).torus(60, 1.2, '#e6dcc6', {}, 32);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.box(92, 1.4, 1.4, '#e6dcc6', { p: [Math.cos(a) * 46, Math.sin(a) * 46, 0], r: [0, 0, a] }); }
  b.sphere(14, '#ffd23f').eyes(0, 1, 12, 3, 6, [0, -0.6]);
  return b.build();
};
M.ferrisCar = () => builder().box(14, 11, 8, '#e94f37').box(14, 2, 9, '#ffd23f', { p: [0, 6, 0] }).build();
M.wballoon = () => {
  const b = builder();
  b.sphere(20, '#f7f7f2', {}, 16).sphere(5, '#ffffff', { p: [-7, 8, 15] }).box(1, 26, 1, '#888', { p: [0, -32, 0] }).box(12, 7, 7, '#ff8f3c', { p: [0, -46, 0] });
  b.eyes(0, 2, 19, 3, 6.5, [0, -0.6]);
  return b.build();
};
M.cumulo = () => {
  const b = builder();
  b.sphere(30, '#ffffff', {}, 16).sphere(22, '#f2f6ff', { p: [-34, -6, 0] }).sphere(22, '#e6eefb', { p: [34, -6, 0] }).sphere(18, '#ffffff', { p: [-16, 18, 4] }).sphere(17, '#f8fbff', { p: [18, 16, 4] });
  b.eyes(0, 2, 28, 4.5, 10, [0, -0.7]);
  b.sphere(3.5, '#ff9fb0', { p: [-18, -4, 26], s: [1.4, 0.8, 0.4] }).sphere(3.5, '#ff9fb0', { p: [18, -4, 26], s: [1.4, 0.8, 0.4] });
  return b.build();
};
M.snowflake = () => {
  const b = builder();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.box(4, 40, 2, '#e6f6ff', { r: [0, 0, a], p: [Math.cos(a + Math.PI / 2) * 0, 0, 0] });
    for (const d of [10, 16]) for (const s of [-1, 1]) b.box(2.4, 9, 1.6, '#c9f2ff', { p: [Math.cos(a + Math.PI / 2) * d, Math.sin(a + Math.PI / 2) * d, 0], r: [0, 0, a + s * 0.8] });
  }
  b.sphere(7, '#ffffff').eyes(0, 0, 6, 1.8, 3, [0, -0.5]);
  return b.build();
};
M.hailwife = () => {
  const b = builder();
  b.sphere(24, '#7a7da8', {}, 16).sphere(18, '#8d90b8', { p: [-26, 2, 0] }).sphere(18, '#6d6f98', { p: [26, 2, 0] });
  b.flat([[-22, 16], [0, 34], [22, 16]], '#c9f2ff', { p: [0, 0, 2] }, 3);   // a bonnet of ice
  b.eyes(0, 2, 23, 3.4, 8, [0, -0.8]);
  b.box(14, 2.4, 1, DARK, { p: [0, -9, 23], r: [0, 0, 0.1] });
  for (let i = 0; i < 6; i++) b.cone(3, 12, '#c9f2ff', { p: [-25 + i * 10, -24, 4], r: [Math.PI, 0, 0] }, 6);
  return b.build();
};
M.balllightning = () => {
  const b = builder();
  b.sphere(14, '#ffe88a', {}, 14).sphere(9, '#ffffff', { p: [0, 0, 6] });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.flat([[0, 0], [6, 2], [3, 6], [10, 12], [1, 5], [4, 2]], '#ffd84a', { r: [0, 0, a], p: [Math.cos(a) * 12, Math.sin(a) * 12, 0] }, 1); }
  b.eyes(0, 1, 14, 2.4, 4.6, [0, -0.6]);
  return b.build();
};
M.twin = () => {
  const b = builder();
  b.sphere(22, '#3d3a6e', {}, 14).sphere(15, '#4b4a86', { p: [-18, 8, 2] }).sphere(15, '#2e2b58', { p: [18, 6, 0] });
  b.eyes(0, 0, 21, 3.4, 7, [0, -0.6]);
  b.box(12, 2, 1, '#ffd84a', { p: [0, -9, 21], r: [0, 0, 0.3] });
  return b.build();
};
M.catherine = () => {
  const b = builder();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; b.cyl(2.6, 2.6, 16, i % 2 ? '#ffd84a' : '#ff4f8b', { p: [Math.cos(a) * 15, Math.sin(a) * 15, 0], r: [0, 0, a] }); }
  b.torus(14, 2, '#5a3b22').sphere(7, '#f5efe0').eyes(0, 1, 6, 1.8, 3.2, [0, -0.5]);
  return b.build();
};
M.grandfinale = () => {
  const b = builder();
  b.box(110, 14, 16, '#5a3b22', { p: [0, -10, 0] }).box(118, 4, 18, '#8a5a32', { p: [0, -2, 0] });
  for (let i = 0; i < 7; i++) b.cyl(4, 4, 20, ['#e63946', '#ffd84a', '#219ebc'][i % 3], { p: [-48 + i * 16, 10, 0] });
  b.sphere(12, '#ffd84a', { p: [0, 18, 4] }).eyes(0, 19, 14, 2.6, 5, [0, -0.6]);
  return b.build();
};
M.centipede = () => {
  const b = builder();
  b.sphere(14, '#d62839', {}, 14).sphere(8, '#ffd23f', { p: [0, 10, 4] }).eyes(0, 2, 13, 2.8, 5.4, [0, -0.6]);
  for (const s of [-1, 1]) b.box(2, 14, 1, '#ffd23f', { p: [s * 12, 12, 0], r: [0, 0, s * 0.5] });
  return b.build();
};
M.centSeg = () => builder().sphere(8, '#d62839', {}, 10).box(26, 1.4, 1, '#5a3b22', { p: [0, 0, 2] }).sphere(2, '#ffd23f', { p: [-13, 0, 2] }).sphere(2, '#ffd23f', { p: [13, 0, 2] }).build();
M.razorline = () => {
  const b = builder();
  b.flat([[0, 26], [17, 7], [0, -22], [-17, 7]], '#141026', { p: [0, 0, -1.2] }, 1);
  b.flat([[0, 24], [15, 7], [0, -20], [-15, 7]], '#141026');
  b.flat([[0, 24], [15, 7], [0, 7]], '#d62839', { p: [0, 0, 0.3] }, 1).flat([[0, 7], [-15, 7], [0, -20]], '#d62839', { p: [0, 0, 0.3] }, 1);
  b.box(1.4, 44, 1, '#c9a227', { p: [0, 2, 1.4] }).box(30, 1.4, 1, '#c9a227', { p: [0, 7, 1.4] });
  b.eyes(0, 12, 2.4, 2.4, 5, [0, -0.7]);
  b.box(8, 1.6, 1, '#ffffff', { p: [-5, 16, 3], r: [0, 0, -0.4] }).box(8, 1.6, 1, '#ffffff', { p: [5, 16, 3], r: [0, 0, 0.4] });
  return b.build();
};
M.glider = () => {
  const b = builder();
  b.box(70, 4, 2, '#f4f8ff').box(6, 26, 3, '#e0e8f4', { p: [0, -6, 0] }).box(20, 3, 2, '#cfd9e8', { p: [0, -18, 0] });
  b.sphere(5, '#7fb0ff', { p: [0, 6, 2] }).eyes(0, 6, 6, 1.6, 2.6, [0, -0.5]);
  return b.build();
};
M.longwind = () => {
  const b = builder();
  b.sphere(14, '#e9f2ff', {}, 14).cone(5, 14, '#c8d8ee', { p: [-10, 12, 0], r: [0, 0, 0.6] }).cone(5, 14, '#c8d8ee', { p: [10, 12, 0], r: [0, 0, -0.6] });
  b.eyes(0, 1, 13, 3, 5.6, [0, -0.7]);
  return b.build();
};
M.windSeg = () => builder().sphere(10, '#dbe7fb', { s: [1, 0.8, 0.7] }, 10).box(18, 2, 1, '#7fb0ff', { p: [0, 0, 6] }).build();
M.meteor = () => {
  const b = builder();
  b.sphere(14, '#ffd84a', {}, 12).sphere(9, '#fff3c4', { p: [3, 3, 6] });
  for (let i = 0; i < 5; i++) b.cone(4, 22, '#ffb21f', { p: [Math.cos(i) * 4, 22 + i * 3, -2], r: [0, 0, (i - 2) * 0.12] }, 6);
  b.eyes(0, 0, 13, 2.4, 4.8, [0, -0.7]);
  return b.build();
};
M.aurora = () => {
  const b = builder();
  for (let i = 0; i < 9; i++) b.box(10, 44 - Math.abs(i - 4) * 6, 2, i % 2 ? '#b072ff' : '#4dffb5', { p: [(i - 4) * 11, 0, 0] });
  b.sphere(12, '#e8fff6', { p: [0, 22, 4] }).eyes(0, 22, 13, 2.6, 5, [0, -0.6]);
  return b.build();
};
M.greykites = () => {
  const b = builder();
  for (const [x, y] of [[-70, 0], [0, 20], [70, 0]]) {
    b.flat([[0, 17], [12, 5], [0, -16], [-12, 5]], '#141026', { p: [x, y, -1.2] }, 1);
    b.flat([[0, 15], [10, 5], [0, -14], [-10, 5]], '#8a96a8', { p: [x, y, 0] });
    b.eyes(x, y + 3, 2.4, 2, 3.8, [0, -0.6]);
  }
  return b.build();
};
M.monsoon = () => {
  const b = builder();
  b.sphere(40, '#5d6a76', {}, 18).sphere(28, '#4f5a68', { p: [-44, -4, 0] }).sphere(28, '#6b7886', { p: [44, -6, 0] }).sphere(22, '#7c8a96', { p: [-20, 26, 6] }).sphere(22, '#47525e', { p: [22, 24, 4] });
  b.eyes(0, 4, 38, 5.5, 13, [0, -0.7]);
  b.sphere(6, '#e9f2ff', { p: [-50, -10, 26] }).sphere(5, '#e9f2ff', { p: [52, -14, 24] });
  b.box(26, 3, 1, DARK, { p: [0, -14, 38], r: [0, 0, 0.04] });
  return b.build();
};
M.twins = M.twin;
M.pimstring = () => {
  const b = builder();
  b.flat([[0, 0], [-10, 6], [-10, -6]], '#e2453b').flat([[0, 0], [10, 6], [10, -6]], '#e2453b').sphere(2.4, '#ffd23f', { p: [0, 0, 1.5] });
  return b.build();
};

const CACHE = {};
export function enemyGeometry(kind) {
  if (!CACHE[kind]) CACHE[kind] = (M[kind] || M.puff)();
  return CACHE[kind];
}
