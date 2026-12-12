// Every model is built here from primitives, coloured per vertex, merged into one geometry per figure, and drawn
// with one shared brass shader (a toon ramp, a hard specular glint and a warm rim). The camera looks down the -z axis, so "the front" of a figure is +z.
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

// ---------- the brass shader ----------
const BRASS_VS = /* glsl */`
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
const BRASS_FS = /* glsl */`
  uniform vec3 uLight; uniform vec3 uShade; uniform vec3 uRim; uniform float uFlash; uniform float uAlpha; uniform float uBack;
  varying vec3 vCol; varying vec3 vN; varying vec3 vW; varying vec3 vV;
  void main() {
    vec3 n = normalize(vN);
    float lv = length(vV); vec3 v = lv > 1e-4 ? vV / lv : vec3(0.0, 0.0, 1.0);
    vec3 L = normalize(vec3(-0.45, 0.55, 0.75));
    float l = dot(n, L);
    // three-step ramp: shade, mid, lit
    float t = 0.45 + 0.3 * smoothstep(-0.25, -0.05, l) + 0.25 * smoothstep(0.35, 0.5, l);
    vec3 c = vCol * mix(uShade, uLight, t);
    // metal: bright colours (brass, copper, steel) take a hard glint; dark paint and canvas barely do
    float metal = smoothstep(0.25, 0.6, max(vCol.r, max(vCol.g, vCol.b)) - min(vCol.r, min(vCol.g, vCol.b)) * 0.6);
    float spec = pow(max(dot(reflect(-L, n), v), 0.0), 22.0);
    c += step(0.55, spec) * mix(vec3(0.18), vCol * 0.9 + 0.25, metal) * (0.35 + 0.65 * metal);
    float rim = 1.0 - max(dot(n, v), 0.0);
    c += uRim * rim * rim * 0.3;
    c += vCol * uBack * 0.25;
    c = mix(c, vec3(1.0, 0.95, 0.85), clamp(uFlash, 0.0, 1.0));
    gl_FragColor = vec4(clamp(c, 0.0, 1.0), uAlpha);
  }`;

export function brassMaterial(pal, opts = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: BRASS_VS, fragmentShader: BRASS_FS,
    uniforms: {
      uLight: { value: new THREE.Color(pal.light) }, uShade: { value: new THREE.Color(opts.shade || '#6f6378') },
      uRim: { value: new THREE.Color(pal.light) }, uFlash: { value: 0 }, uAlpha: { value: 1 }, uBack: { value: opts.back || 0 },
    },
    transparent: !!opts.transparent, depthWrite: !opts.transparent,
  });
}

// ---------- the shared colours ----------
const DARK = '#1b1530';
const BRASS = '#d8a640', BRASS2 = '#a8792c', COPPER = '#c8693a', IRON = '#4b505a', STEEL = '#97a2b0', SOOT = '#38363e';
const LACQUER = '#b8322a', CANVAS = '#efe4c8', GLOW = '#ffd66b', TEAL = '#2f8f8a';
const FACE = [Math.PI / 2, 0, 0];   // a cylinder turned to face the camera

// a cog lying flat to the camera, centred at x, y, z
function gear(b, x, y, z, r, teeth, col, th = 3, hub = DARK) {
  b.cyl(r, r, th, col, { r: FACE, p: [x, y, z] }, Math.max(10, teeth * 2));
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    b.box(r * 0.32, r * 0.3, th, col, { p: [x + Math.cos(a) * r, y + Math.sin(a) * r, z], r: [0, 0, a] });
  }
  b.cyl(r * 0.32, r * 0.32, th + 0.8, hub, { r: FACE, p: [x, y, z + 0.4] }, 10);
  return b;
}
// a goggle eye: a brass ring round a glowing lens
function goggle(b, x, y, z, r = 3.4, lens = GLOW) {
  b.torus(r, r * 0.3, BRASS, { p: [x, y, z] }, 14);
  b.sphere(r * 0.85, lens, { p: [x, y, z], s: [1, 1, 0.45] }, 10);
  b.sphere(r * 0.3, DARK, { p: [x, y - r * 0.2, z + r * 0.4], s: [1, 1, 0.4] }, 8);
  return b;
}
function goggles(b, x, y, z, r = 3, gap = 6, lens = GLOW) { goggle(b, x - gap, y, z, r, lens); return goggle(b, x + gap, y, z, r, lens); }
// a little propeller seen from above
function prop(b, x, y, z, r, col = STEEL) {
  b.box(r * 2, r * 0.32, 0.8, col, { p: [x, y, z], r: [0, 0, 0.4] });
  b.box(r * 2, r * 0.32, 0.8, col, { p: [x, y, z], r: [0, 0, 0.4 + Math.PI / 2] });
  b.sphere(r * 0.25, BRASS, { p: [x, y, z + 0.6] }, 8);
  return b;
}

// ---------- the Kettle: Wren's one-seat airship, nose up (+y) ----------
export function kettleGeometry(pal) {
  const b = builder();
  // the envelope: a fat cigar of canvas, with brass hoops round it
  b.sphere(11, DARK, { s: [1.08, 2.08, 0.9], p: [0, 2, -2] }, 16);   // outline
  b.sphere(10, pal.kiteB || CANVAS, { s: [1, 2, 0.85], p: [0, 2, 0] }, 16);
  for (const y of [-9, 2, 13]) b.torus(9.4 - Math.abs(y - 2) * 0.12, 0.9, BRASS, { r: FACE, p: [0, y, 0], s: [1, 1, 0.9] }, 18);
  // a stripe of the Kettle's own colour down the spine
  b.box(4.2, 34, 2, pal.kiteA || TEAL, { p: [0, 2, 8.2] });
  // tail fins, brass
  b.flat([[0, 0], [9, -5], [8, 2]], BRASS2, { p: [3, -14, 0] }, 1.4);
  b.flat([[0, 0], [-8, 2], [-9, -5]], BRASS2, { p: [-3, -14, 0] }, 1.4);
  b.box(1.6, 10, 5, BRASS2, { p: [0, -20, 4] });
  // side screws on outriggers
  for (const s of [-1, 1]) {
    b.box(9, 1.6, 1.6, IRON, { p: [s * 13, -3, 3] });
    b.torus(4.4, 0.8, BRASS, { p: [s * 17.5, -3, 3] }, 14);
    prop(b, s * 17.5, -3, 3.6, 3.8);
  }
  // the nose gun and its boiler
  b.cyl(1.7, 2.2, 9, COPPER, { p: [0, 24, 2] }).cyl(2.6, 2.6, 2, BRASS, { p: [0, 20, 2] });
  // the core: the one spot that can be hit, glowing
  b.sphere(3.2, '#ffffff', { p: [0, 0, 10] }, 12).sphere(4.2, pal.patch || '#e2453b', { p: [0, 0, 9.2], s: [1, 1, 0.5] }, 12);
  return b.build();
}

// an orbiting cog, a loot cog and the mooring mast's flag use small shared shapes
export function cogGeometry() { return gear(builder(), 0, 0, 0, 5.5, 8, BRASS, 2.4, BRASS2).build(); }

// ---------- enemies: the Monsoon Engine's clockwork fleet ----------
const M = {};

M.pinwheel = () => {   // Spinner: a toothed cog that flings rivets as it turns
  const b = builder();
  gear(b, 0, 0, 0, 12, 10, BRASS, 3.2);
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; b.box(2, 12, 3.6, BRASS2, { p: [Math.cos(a) * 5, Math.sin(a) * 5, 0.4], r: [0, 0, a + Math.PI / 2] }); }
  goggle(b, 0, 0, 2.6, 3.2);
  return b.build();
};
M.plane = () => {   // Dart: a clockwork ornithopter, nose along +x
  const b = builder();
  b.cyl(2.6, 1.6, 22, COPPER, { r: [0, 0, -Math.PI / 2], p: [2, 0, 0] }).cone(2.6, 5, BRASS, { r: [0, 0, -Math.PI / 2], p: [15, 0, 0] });
  b.flat([[4, 0], [-8, 12], [-4, 0]], CANVAS, { p: [0, 0, 1] }, 1).flat([[4, 0], [-4, 0], [-8, -12]], CANVAS, { p: [0, 0, 1] }, 1);
  b.box(10, 1, 1.2, BRASS2, { p: [-3, 6, 2], r: [0, 0, -1] }).box(10, 1, 1.2, BRASS2, { p: [-3, -6, 2], r: [0, 0, 1] });
  return b.build();
};
M.puff = () => {   // Kettle-Imp: a round copper boiler with one goggle and a whistle
  const b = builder();
  b.sphere(10, COPPER, {}, 14).torus(10, 1, BRASS, { r: FACE }, 18);
  b.cyl(1.6, 2.2, 6, BRASS, { p: [0, 12, 0] }).sphere(3, '#f4f1ea', { p: [0, 16, 1] }).sphere(2.2, '#ffffff', { p: [2, 18, 1] });
  goggle(b, 0, -1, 8.6, 4.2);
  return b.build();
};
M.umbrella = () => {   // Rotor: a lacquered rotor canopy that spins
  const b = builder();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, a2 = ((i + 1) / 8) * Math.PI * 2;
    b.flat([[0, 0], [Math.cos(a) * 18, Math.sin(a) * 18], [Math.cos(a2) * 18, Math.sin(a2) * 18]], i % 2 ? LACQUER : BRASS, {}, 1.5);
  }
  b.torus(18, 0.9, BRASS2, {}, 24).cyl(3.2, 3.2, 3, IRON, { r: FACE, p: [0, 0, 1.5] }).sphere(1.6, GLOW, { p: [0, 0, 3.4] });
  return b.build();
};
M.balloon = () => {   // Blimplet: a little red dirigible, nose down
  const b = builder();
  b.sphere(10, LACQUER, { s: [1, 1.4, 0.9] }, 14);
  for (const y of [-6, 6]) b.torus(9.2 - Math.abs(y) * 0.2, 0.8, BRASS, { r: FACE, p: [0, y, 0] }, 16);
  b.box(6, 7, 3, BRASS2, { p: [0, 0, 8] }).cone(3.2, 5, BRASS, { p: [0, 16, 0] });
  goggles(b, 0, -5, 7.6, 2.2, 4.2);
  return b.build();
};
M.cloudlet = () => {   // Smog: a sooty cloud with a stovepipe and glowing goggles
  const b = builder();
  b.sphere(13, '#6a6870').sphere(10, '#5a5860', { p: [-13, -2, 0] }).sphere(10, '#75737b', { p: [13, -3, 0] }).sphere(8, '#807e86', { p: [4, 8, 2] });
  b.cyl(2.4, 2.4, 9, IRON, { p: [-6, 12, 2] }).torus(2.6, 0.7, BRASS, { r: [Math.PI / 2, 0, 0], p: [-6, 16.5, 2] }, 10);
  goggles(b, 0, -1, 12, 2.8, 5.4, '#ff9f4a');
  return b.build();
};
M.leaf = () => {   // Moth: a brass clockwork moth with canvas wings
  const b = builder();
  b.flat([[0, 2], [11, 12], [12, -2], [3, -4]], CANVAS).flat([[0, 2], [-3, -4], [-12, -2], [-11, 12]], CANVAS);
  b.cyl(2.4, 1.4, 20, BRASS, { p: [0, 1, 1.6] });
  b.box(1, 18, 1, BRASS2, { p: [6, 4, 1.4], r: [0, 0, 0.8] }).box(1, 18, 1, BRASS2, { p: [-6, 4, 1.4], r: [0, 0, -0.8] });
  b.sphere(1.6, GLOW, { p: [-1.4, 10, 2.4] }).sphere(1.6, GLOW, { p: [1.4, 10, 2.4] });
  return b.build();
};
M.hailcloud = () => {   // Frost Boiler: a frosted iron drum that sneezes hail
  const b = builder();
  b.cyl(13, 13, 10, '#7f8aa0', { r: FACE }, 18).torus(13, 1.4, STEEL, {}, 20).torus(8, 1, STEEL, { p: [0, 0, 5] }, 16);
  for (let i = 0; i < 4; i++) b.cone(2.6, 9, '#d9f4ff', { p: [-9 + i * 6, -14, 3], r: [Math.PI, 0, 0] }, 6);
  goggles(b, 0, 2, 6, 3, 5.6, '#bfeaff');
  b.box(10, 2, 1, DARK, { p: [0, 9, 6], r: [0, 0, 0.2] });
  return b.build();
};
M.icicle = () => {   // Spike: a falling iron spike with brass fletching
  const b = builder();
  b.cone(5, 22, '#cfeeff', { r: [Math.PI, 0, 0], p: [0, -2, 0] }, 6).cyl(5, 5, 4, STEEL, { p: [0, 10, 0] }, 6);
  return b.build();
};
M.rod = () => {   // Coil: a tesla coil on a strut
  const b = builder();
  b.cyl(1.6, 2.4, 24, IRON, { p: [0, -4, 0] });
  for (const y of [-8, -3, 2]) b.torus(3.6, 1.1, COPPER, { r: [Math.PI / 2, 0, 0], p: [0, y, 0] }, 12);
  b.sphere(5, GLOW, { p: [0, 11, 0] }).torus(5.6, 0.8, BRASS, { p: [0, 11, 0] }, 14);
  return b.build();
};
M.stormeye = () => {   // Lens: a great glass eye in a brass bezel
  const b = builder();
  b.cyl(14, 14, 6, IRON, { r: FACE }, 20).torus(13, 2, BRASS, { p: [0, 0, 3] }, 24);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.sphere(1.2, BRASS2, { p: [Math.cos(a) * 13, Math.sin(a) * 13, 5] }, 6); }
  b.sphere(9, '#d7c6ff', { p: [0, 0, 4], s: [1, 1, 0.5] }).sphere(4.4, '#b072ff', { p: [0, -1, 7], s: [1, 1, 0.5] }).sphere(2, DARK, { p: [0, -1.5, 9] });
  return b.build();
};
M.rocket = () => {   // Rocket: a copper firework rocket with brass fins
  const b = builder();
  b.cyl(3.4, 3.4, 16, COPPER).cone(3.4, 7, BRASS, { p: [0, 11.5, 0] });
  b.torus(3.5, 0.7, BRASS, { r: [Math.PI / 2, 0, 0], p: [0, 4, 0] }, 12);
  b.flat([[-3, -8], [-8, -12], [-3, -4]], BRASS2).flat([[3, -8], [8, -12], [3, -4]], BRASS2);
  return b.build();
};
M.catwheel = () => {   // Pinwheel Engine: six copper jets on a spinning hub
  const b = builder();
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.cyl(2.2, 2.6, 12, i % 2 ? BRASS : COPPER, { p: [Math.cos(a) * 9, Math.sin(a) * 9, 0], r: [0, 0, a] }); }
  b.torus(9, 1.4, IRON).sphere(3.4, BRASS);
  return b.build();
};
M.rival = () => {   // Corsair Skiff: a small black-and-red airship, nose down
  const b = builder();
  b.sphere(10, DARK, { s: [1.05, 1.9, 0.9], p: [0, 1, -1.4] }, 14);
  b.sphere(9, LACQUER, { s: [1, 1.8, 0.85], p: [0, 1, 0] }, 14);
  b.box(3, 30, 2, DARK, { p: [0, 1, 7.4] });
  b.flat([[0, 0], [7, 5], [6, -1]], DARK, { p: [2, 13, 0] }, 1.2).flat([[0, 0], [-6, -1], [-7, 5]], DARK, { p: [-2, 13, 0] }, 1.2);
  b.cyl(1.4, 1.8, 7, IRON, { p: [0, -17, 2] });
  goggles(b, 0, -6, 7.8, 2.2, 4);
  return b.build();
};
M.boxkite = () => {   // Crate Lifter: a cargo crate under two rotors
  const b = builder();
  b.box(24, 18, 12, '#8a5a32').box(25, 3, 13, BRASS2, { p: [0, 6, 0] }).box(25, 3, 13, BRASS2, { p: [0, -6, 0] });
  for (const x of [-13, 13]) { b.box(1.6, 1.6, 8, IRON, { p: [x, 0, 8] }); prop(b, x, 0, 12, 8); }
  goggles(b, 0, 2, 6.6, 2.6, 5.4);
  return b.build();
};
M.contrail = () => {   // Jet Dart: a steel dart trailing steam, nose along +x
  const b = builder();
  b.flat([[18, 0], [-10, 11], [-5, 0]], STEEL).flat([[18, 0], [-5, 0], [-10, -11]], '#7d8896');
  b.cyl(2, 2, 20, BRASS, { r: [0, 0, -Math.PI / 2], p: [3, 0, 1.6] });
  return b.build();
};
M.windsock = () => {   // Horn: a brass gramophone horn that blows gusts
  const b = builder();
  for (let i = 0; i < 4; i++) b.cyl(10 - i * 2, 10 - (i + 1) * 2, 7, i % 2 ? BRASS2 : BRASS, { p: [0, 10 - i * 7, 0] }, 14);
  b.torus(10, 1.2, COPPER, { p: [0, 13.5, 0], r: [Math.PI / 2, 0, 0] }, 18);
  b.sphere(3, IRON, { p: [0, -16, 0] });
  return b.build();
};
M.wisp = () => {   // Lantern: an aurora-glass lamp in a brass cage
  const b = builder();
  b.sphere(9, '#4dffb5', {}, 14).sphere(5, '#e6fff4', { p: [0, 1, 5] });
  for (let i = 0; i < 4; i++) b.box(1.2, 20, 1.2, BRASS, { p: [Math.cos(i * 1.57) * 8.5, 0, Math.sin(i * 1.57) * 8.5] });
  b.cyl(5, 6, 3, BRASS2, { p: [0, 10, 0] }).cyl(6, 5, 3, BRASS2, { p: [0, -10, 0] });
  return b.build();
};
M.curtain = () => {   // Organ: a row of singing brass pipes
  const b = builder();
  for (let i = 0; i < 5; i++) { const h = 26 - Math.abs(i - 2) * 4; b.cyl(2.6, 2.6, h, i % 2 ? BRASS2 : BRASS, { p: [(i - 2) * 6, 0, 0] }, 10).sphere(1.8, i % 2 ? '#b072ff' : '#4dffb5', { p: [(i - 2) * 6, h / 2 - 3, 2.6] }, 8); }
  b.box(32, 4, 4, IRON, { p: [0, -12, 1] });
  return b.build();
};
M.stormcell = () => {   // Storm Boiler: a sooty storm cloud with a riveted iron face plate
  const b = builder();
  b.sphere(16, '#4f5a68').sphere(11, '#5d6a78', { p: [-15, -3, 0] }).sphere(11, '#3f4a58', { p: [15, -2, 0] }).sphere(9, '#6b7886', { p: [5, 10, 2] });
  b.cyl(9, 9, 2, IRON, { r: FACE, p: [0, 0, 15] }, 16);
  goggles(b, 0, 1, 16.4, 2.8, 4.8, '#ffe066');
  b.box(10, 1.8, 1, DARK, { p: [0, -5, 17], r: [0, 0, -0.15] });
  return b.build();
};

// ---------- bosses ----------
M.weathervane = () => {   // the Brass Cockerel: a weathervane come loose
  const b = builder();
  b.box(3, 44, 3, IRON).box(40, 2.4, 2.4, IRON, { p: [0, -6, 0] });
  b.flat([[-4, 0], [14, 6], [20, 18], [6, 16], [-6, 8]], BRASS, { p: [0, 12, 0] }, 2);
  b.sphere(6, BRASS, { p: [-6, 16, 0] }).cone(2.5, 6, COPPER, { p: [-12, 16, 0], r: [0, 0, Math.PI / 2] });
  goggle(b, -6, 17, 5, 2.2);
  for (const [l, x, y] of [[0, 0, 26], [1, 22, -6], [2, 0, -26], [3, -22, -6]]) b.sphere(3.2, [LACQUER, TEAL, '#7aa83a', GLOW][l], { p: [x, y, 0] });
  return b.build();
};
M.laundry = () => {   // the Signal Line: a cable of riveted pennants between two masts
  const b = builder();
  b.box(300, 1.4, 1.4, IRON, { p: [0, 10, 0] });
  for (const x of [-150, 150]) b.cyl(2.8, 2.8, 40, BRASS2, { p: [x, 0, 0] }).sphere(3.4, BRASS, { p: [x, 20, 0] });
  const cols = [TEAL, LACQUER, BRASS, '#5b6ee1', COPPER];
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 60;
    b.flat([[-12, 8], [12, 8], [12, -6], [0, -18], [-12, -6]], cols[i], { p: [x, 0, 0] }, 1.6);
    b.box(2, 6, 2, BRASS, { p: [x - 8, 10, 1] }).box(2, 6, 2, BRASS, { p: [x + 8, 10, 1] });
    goggle(b, x, -2, 2.2, 3);
  }
  return b.build();
};
M.hotair = () => {   // the Furnace Balloon: a striped envelope over a roaring brass burner
  const b = builder();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.sphere(22, i % 2 ? LACQUER : CANVAS, { p: [0, 8, 0], s: [0.38, 1.05, 1], r: [0, a, 0] }, 12); }
  b.torus(17, 1.4, BRASS, { r: FACE, p: [0, -6, 0] }, 24);
  b.box(14, 9, 9, BRASS2, { p: [0, -26, 0] }).cyl(3, 4, 5, COPPER, { p: [0, -18, 0] }).sphere(2.6, GLOW, { p: [0, -15, 0] });
  goggles(b, 0, 10, 21, 3.4, 7);
  return b.build();
};
M.ferris = () => {   // the Great Wheel: a brass gear with gondolas
  const b = builder();
  b.torus(92, 2.6, BRASS, {}, 48).torus(60, 1.4, BRASS2, {}, 36);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; b.box(5, 5, 3, BRASS, { p: [Math.cos(a) * 94, Math.sin(a) * 94, 0], r: [0, 0, a] }); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.box(92, 1.6, 1.6, IRON, { p: [Math.cos(a) * 46, Math.sin(a) * 46, 0], r: [0, 0, a] }); }
  gear(b, 0, 0, 0, 13, 10, BRASS, 4);
  goggles(b, 0, 1, 4, 3, 5.6);
  return b.build();
};
M.ferrisCar = () => builder().box(14, 11, 8, LACQUER).box(15, 2.4, 9, BRASS, { p: [0, 6, 0] }).sphere(1.6, GLOW, { p: [0, 0, 4.4] }).build();
M.wballoon = () => {   // the Sounding Balloon: a pale balloon hauling an instrument box
  const b = builder();
  b.sphere(20, '#f0ece2', {}, 16).torus(19.6, 1, BRASS, { r: FACE }, 24).sphere(5, '#ffffff', { p: [-7, 8, 15] });
  b.box(1, 26, 1, IRON, { p: [0, -32, 0] }).box(14, 8, 8, BRASS2, { p: [0, -46, 0] }).sphere(2.4, GLOW, { p: [0, -46, 4.4] });
  goggles(b, 0, 2, 18.4, 3.2, 6.6);
  return b.build();
};
M.cumulo = () => {   // the Cloud Foundry: a vast white cloud with smokestacks
  const b = builder();
  b.sphere(30, '#ffffff', {}, 16).sphere(22, '#f2f2f6', { p: [-34, -6, 0] }).sphere(22, '#e6e8ee', { p: [34, -6, 0] }).sphere(18, '#ffffff', { p: [-16, 18, 4] }).sphere(17, '#f8f8fb', { p: [18, 16, 4] });
  for (const x of [-26, 26]) b.cyl(4, 4, 18, IRON, { p: [x, 30, 0] }).torus(4.4, 1, BRASS, { r: [Math.PI / 2, 0, 0], p: [x, 39, 0] }, 12);
  goggles(b, 0, 2, 28, 5, 10);
  return b.build();
};
M.snowflake = () => {   // the Frost Governor: a six-armed frosted regulator
  const b = builder();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.box(4, 40, 2, STEEL, { r: [0, 0, a] });
    for (const d of [10, 16]) for (const s of [-1, 1]) b.box(2.4, 9, 1.6, '#d9f4ff', { p: [Math.cos(a + Math.PI / 2) * d, Math.sin(a + Math.PI / 2) * d, 0], r: [0, 0, a + s * 0.8] });
    b.sphere(2.4, BRASS, { p: [Math.cos(a + Math.PI / 2) * 20, Math.sin(a + Math.PI / 2) * 20, 1] }, 8);
  }
  gear(b, 0, 0, 1, 7, 8, BRASS, 3);
  goggle(b, 0, 0, 3.4, 2.6, '#bfeaff');
  return b.build();
};
M.hailwife = () => {   // the Ice Matron: a frost-boiler queen in an ice bonnet
  const b = builder();
  b.cyl(24, 24, 14, '#7f8aa0', { r: FACE }, 24).torus(24, 2, STEEL, {}, 28).cyl(16, 16, 4, '#97a6be', { r: FACE, p: [0, 0, 8] }, 20);
  b.flat([[-22, 16], [0, 36], [22, 16]], '#d9f4ff', { p: [0, 0, 4] }, 3);
  goggles(b, 0, 3, 10.4, 4, 8, '#bfeaff');
  b.box(14, 2.4, 1, DARK, { p: [0, -8, 10.6], r: [0, 0, 0.1] });
  for (let i = 0; i < 6; i++) b.cone(3, 12, '#d9f4ff', { p: [-25 + i * 10, -26, 4], r: [Math.PI, 0, 0] }, 6);
  return b.build();
};
M.balllightning = () => {   // the Tesla Ball: a glass sphere crackling inside copper rings
  const b = builder();
  b.sphere(14, '#ffe88a', {}, 14).sphere(9, '#ffffff', { p: [0, 0, 6] });
  b.torus(16, 1.4, COPPER, { r: [0.6, 0, 0] }, 24).torus(16, 1.4, COPPER, { r: [-0.6, 0.6, 0] }, 24);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.sphere(2.2, BRASS, { p: [Math.cos(a) * 18, Math.sin(a) * 18, 0] }, 8); }
  goggles(b, 0, 1, 13, 2.6, 4.8);
  return b.build();
};
M.twin = () => {   // a Thunder Twin: one half of a pair of storm boilers
  const b = builder();
  b.sphere(22, '#3d3a6e', {}, 14).sphere(15, '#4b4a86', { p: [-18, 8, 2] }).sphere(15, '#2e2b58', { p: [18, 6, 0] });
  b.cyl(12, 12, 2, IRON, { r: FACE, p: [0, 0, 21] }, 18);
  goggles(b, 0, 1, 22.4, 3.4, 6.4, '#ffe066');
  b.box(12, 2, 1, GLOW, { p: [0, -7, 22.6], r: [0, 0, 0.3] });
  return b.build();
};
M.catherine = () => {   // the Grand Pinwheel: ten rockets on a brass hub
  const b = builder();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; b.cyl(2.6, 2.6, 16, i % 2 ? BRASS : COPPER, { p: [Math.cos(a) * 15, Math.sin(a) * 15, 0], r: [0, 0, a] }); }
  b.torus(14, 2, IRON);
  gear(b, 0, 0, 1, 7, 8, BRASS, 3);
  goggle(b, 0, 0, 3.4, 2.4);
  return b.build();
};
M.grandfinale = () => {   // the Mortar Barge: a gun deck of fireworks mortars
  const b = builder();
  b.box(110, 14, 16, '#5a3b22', { p: [0, -10, 0] }).box(118, 4, 18, BRASS2, { p: [0, -2, 0] });
  for (let i = 0; i < 7; i++) b.cyl(4, 5, 20, [COPPER, BRASS, IRON][i % 3], { p: [-48 + i * 16, 10, 0] });
  b.sphere(12, BRASS, { p: [0, 18, 4] });
  goggles(b, 0, 19, 15, 2.8, 5.2);
  return b.build();
};
M.centipede = () => {   // the Sky Train: a locomotive with carriages behind
  const b = builder();
  b.cyl(11, 11, 22, IRON, { p: [0, 2, 0] }, 16).cyl(11.6, 11.6, 3, BRASS, { p: [0, -6, 0] }, 16);
  b.cyl(3.4, 4.4, 9, SOOT, { p: [0, 2, 12], r: FACE }).cone(11, 6, LACQUER, { p: [0, -12, 0], r: [Math.PI, 0, 0] }, 16);
  goggle(b, 0, -2, 11.2, 4);
  return b.build();
};
M.centSeg = () => builder().box(18, 16, 10, '#7a4a2a').box(19, 3, 11, BRASS, { p: [0, 7, 0] }).box(26, 1.4, 1, IRON, { p: [0, 0, 6] }).sphere(2, GLOW, { p: [-6, 0, 5.4] }).sphere(2, GLOW, { p: [6, 0, 5.4] }).build();
M.razorline = () => {   // the Corsair Captain's flagship: black envelope, red stripes, a cutting cable
  const b = builder();
  b.sphere(17, DARK, { s: [1.06, 1.9, 0.9], p: [0, 2, -1.4] }, 18);
  b.sphere(16, '#2a2436', { s: [1, 1.8, 0.85], p: [0, 2, 0] }, 18);
  for (const x of [-6, 6]) b.box(3, 52, 2, LACQUER, { p: [x, 2, 12.6] });
  b.flat([[0, 0], [12, 8], [10, -2]], DARK, { p: [4, 24, 0] }, 1.4).flat([[0, 0], [-10, -2], [-12, 8]], DARK, { p: [-4, 24, 0] }, 1.4);
  for (const s of [-1, 1]) { b.box(10, 2, 2, IRON, { p: [s * 20, -4, 3] }); prop(b, s * 25, -4, 4, 6); }
  goggles(b, 0, -14, 12, 3, 6, '#ff5a4d');
  return b.build();
};
M.glider = () => {   // the Albatross: a long-winged ornithopter
  const b = builder();
  b.box(70, 5, 2, CANVAS).box(70, 1.4, 2.4, BRASS2, { p: [0, 2, 0.4] }).cyl(3, 2, 26, COPPER, { p: [0, -6, 1] }).box(20, 3, 2, BRASS2, { p: [0, -18, 0] });
  goggle(b, 0, 6, 4, 2.4);
  return b.build();
};
M.longwind = () => {   // the Steam Serpent: a brass dragon head trailing segments
  const b = builder();
  b.sphere(14, BRASS, {}, 14).cone(5, 14, COPPER, { p: [-10, 12, 0], r: [0, 0, 0.6] }).cone(5, 14, COPPER, { p: [10, 12, 0], r: [0, 0, -0.6] });
  b.box(16, 6, 6, BRASS2, { p: [0, -12, 2] });
  goggles(b, 0, 1, 12.4, 3, 5.6, '#ff9f4a');
  return b.build();
};
M.windSeg = () => builder().sphere(10, BRASS2, { s: [1, 0.8, 0.7] }, 10).torus(9, 1.2, COPPER, { r: [Math.PI / 2, 0, 0] }, 14).sphere(2, '#f4f1ea', { p: [0, 0, 7] }).build();
M.meteor = () => {   // the Comet Furnace: a blazing furnace ball
  const b = builder();
  b.sphere(14, COPPER, {}, 12).cyl(9, 9, 2, IRON, { r: FACE, p: [0, 0, 13] }, 14).sphere(6, GLOW, { p: [0, 0, 13.6], s: [1, 1, 0.4] });
  for (let i = 0; i < 5; i++) b.cone(4, 22, '#ffb21f', { p: [Math.cos(i) * 4, 22 + i * 3, -2], r: [0, 0, (i - 2) * 0.12] }, 6);
  return b.build();
};
M.aurora = () => {   // the Aurora Organ: a great bank of singing pipes
  const b = builder();
  for (let i = 0; i < 9; i++) { const h = 44 - Math.abs(i - 4) * 6; b.cyl(4.4, 4.4, h, i % 2 ? BRASS2 : BRASS, { p: [(i - 4) * 11, 0, 0] }, 12).sphere(2.6, i % 2 ? '#b072ff' : '#4dffb5', { p: [(i - 4) * 11, h / 2 - 4, 4] }, 8); }
  b.box(104, 6, 8, IRON, { p: [0, -22, 0] });
  gear(b, 0, 26, 3, 9, 10, BRASS, 3);
  goggle(b, 0, 26, 5.4, 3);
  return b.build();
};
M.greykites = () => {   // the Grey Squadron: three iron zeppelins
  const b = builder();
  for (const [x, y] of [[-70, 0], [0, 20], [70, 0]]) {
    b.sphere(10, DARK, { s: [1.06, 1.8, 0.9], p: [x, y, -1.4] }, 12);
    b.sphere(9, '#8a96a8', { s: [1, 1.7, 0.85], p: [x, y, 0] }, 12);
    b.box(2.4, 26, 2, IRON, { p: [x, y, 7.6] });
    goggle(b, x, y - 6, 8, 2.4, '#ff5a4d');
  }
  return b.build();
};
M.monsoon = () => {   // the Monsoon Engine: a cloud-bound boiler the size of a town
  const b = builder();
  b.sphere(40, '#5d6a76', {}, 18).sphere(28, '#4f5a68', { p: [-44, -4, 0] }).sphere(28, '#6b7886', { p: [44, -6, 0] });
  b.cyl(30, 30, 12, IRON, { r: FACE, p: [0, 0, 34] }, 28).torus(30, 2.4, BRASS, { p: [0, 0, 40] }, 32);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.sphere(1.8, BRASS, { p: [Math.cos(a) * 26, Math.sin(a) * 26, 41] }, 6); }
  for (const x of [-34, -12, 12, 34]) b.cyl(4.6, 5.4, 26, SOOT, { p: [x, 44, 6] }).torus(5, 1.2, BRASS, { r: [Math.PI / 2, 0, 0], p: [x, 57, 6] }, 12);
  goggles(b, 0, 6, 42, 6, 13, '#ffcf4a');
  gear(b, 0, -14, 41, 8, 10, BRASS, 3);
  return b.build();
};
M.twins = M.twin;
M.mooring = () => {   // the mooring mast's pennant: where the Kettle ties up at home
  const b = builder();
  b.cyl(1.2, 1.2, 22, IRON, { p: [0, -6, 0] }).sphere(2.6, BRASS, { p: [0, 6, 1] });
  b.flat([[0, 6], [14, 2], [0, -2]], LACQUER, { p: [1, 0, 0] }, 1).torus(9, 0.9, GLOW, { p: [0, -6, 0] }, 20);
  return b.build();
};

const CACHE = {};
export function enemyGeometry(kind) {
  if (!CACHE[kind]) CACHE[kind] = (M[kind] || M.puff)();
  return CACHE[kind];
}
