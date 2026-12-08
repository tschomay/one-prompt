// Procedural models. Everything the player sees is built here from primitives; no assets are loaded.
// Enemy geometries carry: position, normal, aPart (0 body / 1 tentacle), aT (0 root → 1 tip).
// The creatures swim dome-first along local +Z and trail their tentacles flat behind (-Z), so the top-down
// camera sees a readable silhouette with a heading.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hex, PLINK_COLORS } from './palettes.js';

const TAU = Math.PI * 2;

function prep(g, part = 0, t = 0) {
  let n = g.index ? g.toNonIndexed() : g;
  n.deleteAttribute('uv');
  const c = n.attributes.position.count;
  n.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(c).fill(part), 1));
  if (!n.attributes.aT) n.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(c).fill(t), 1));
  return n;
}

/** A flat ribbon hanging backwards from (x0, y0, z0): the tentacle. aT runs 0 → 1 along it. */
function ribbon(x0, y0, z0, len, w, segs, curl, dirX = 0) {
  const pos = [], nor = [], at = [], part = [];
  for (let s = 0; s < segs; s++) {
    const t0 = s / segs, t1 = (s + 1) / segs;
    const p = (t) => ({ x: x0 + dirX * t * len * 0.35 + Math.sin(t * 3 + curl) * 0.05 * t * len, z: z0 - t * len, w: w * (1 - t * 0.85) });
    const a = p(t0), b = p(t1);
    const v = [[a.x - a.w, y0, a.z, t0], [a.x + a.w, y0, a.z, t0], [b.x + b.w, y0, b.z, t1], [a.x - a.w, y0, a.z, t0], [b.x + b.w, y0, b.z, t1], [b.x - b.w, y0, b.z, t1]];
    for (const q of v) { pos.push(q[0], q[1], q[2]); nor.push(0, 1, 0); at.push(q[3]); part.push(1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(at, 1));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  return g;
}

function dome(r, h, seg = 14, ring = 7) {
  const g = new THREE.SphereGeometry(r, seg, ring, 0, TAU, 0, Math.PI / 2);
  g.scale(1, 1, h / r);   // axis stretch
  g.rotateX(Math.PI / 2); // opening → -Z, apex → +Z
  return prep(g, 0);
}

function merge(list) { return mergeGeometries(list, false); }

/** Bell jellyfish (drifter, glasshell, bloomer, mama). Radius ≈ 0.5. */
export function makeBell({ tents = 7, len = 1.25, width = 0.05, detail = 1 } = {}) {
  const parts = [dome(0.5, 0.42, 10 + 4 * detail, 5 + 2 * detail)];
  const skirt = new THREE.TorusGeometry(0.48, 0.045, 5, 14); skirt.scale(1, 1, 0.5); skirt.rotateY(0);
  parts.push(prep(skirt, 0));
  for (let i = 0; i < tents; i++) {
    const a = ((i + 0.5) / tents - 0.5) * 2.1;
    parts.push(ribbon(a * 0.36, -0.03, -0.1, len * (0.75 + 0.25 * Math.sin(i * 2.3 + 1)), width, 5, i, a * 0.5));
  }
  return merge(parts);
}

/** Darter: a dart-shaped squid. */
export function makeSquid() {
  const body = new THREE.ConeGeometry(0.3, 1.0, 10); body.rotateX(Math.PI / 2); body.translate(0, 0, 0.25);
  const head = new THREE.SphereGeometry(0.3, 10, 6); head.scale(1, 0.8, 1.15); head.translate(0, 0, 0.62);
  const parts = [prep(body, 0), prep(head, 0)];
  for (const s of [-1, 1]) { const f = new THREE.ConeGeometry(0.18, 0.5, 4); f.rotateX(Math.PI / 2); f.rotateY(s * 0.9); f.translate(s * 0.28, 0, -0.1); parts.push(prep(f, 0)); }
  for (let i = 0; i < 4; i++) parts.push(ribbon((i - 1.5) * 0.12, -0.02, -0.25, 0.8, 0.035, 4, i, (i - 1.5) * 0.3));
  return merge(parts);
}

/** Spitter / singer: a bell with a glowing lantern bulb on top. */
export function makeLantern() {
  const parts = [dome(0.46, 0.36, 12, 6)];
  const bulb = new THREE.SphereGeometry(0.2, 10, 8); bulb.translate(0, 0.28, 0.12);
  const stalk = new THREE.CylinderGeometry(0.03, 0.03, 0.3, 5); stalk.translate(0, 0.14, 0.12);
  parts.push(prep(stalk, 0), prep(bulb, 2));
  for (let i = 0; i < 5; i++) parts.push(ribbon(((i + 0.5) / 5 - 0.5) * 0.8, -0.03, -0.1, 0.95, 0.045, 5, i, 0));
  return merge(parts);
}

/** Swarmlet fry: a tiny fish. */
export function makeFry() {
  const b = new THREE.SphereGeometry(0.16, 8, 6); b.scale(0.8, 0.7, 1.5); b.translate(0, 0, 0.04);
  const t = ribbon(0, 0, -0.12, 0.3, 0.1, 2, 0, 0);
  return merge([prep(b, 0), t]);
}

/** Urchin: a ball of spikes. */
export function makeUrchin() {
  const parts = [prep(new THREE.IcosahedronGeometry(0.34, 1), 0)];
  const dirs = new THREE.IcosahedronGeometry(1, 1).attributes.position;
  const seen = new Set();
  for (let i = 0; i < dirs.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(dirs, i).normalize();
    const k = `${v.x.toFixed(1)},${v.y.toFixed(1)},${v.z.toFixed(1)}`; if (seen.has(k)) continue; seen.add(k);
    const c = new THREE.ConeGeometry(0.07, 0.5, 5); c.translate(0, 0.45, 0);
    c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v));
    parts.push(prep(c, 1, 1));
  }
  return merge(parts);
}

// ───────────────────────── Plink and Dennis ─────────────────────────
// attributes: position, normal, aCol (vec3), aMat (x: wag amount 0→1, y: emissive 0→1)
function colored(g, col, wag = 0, emis = 0) {
  let n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv');
  const c = n.attributes.position.count, cols = new Float32Array(c * 3), mat = new Float32Array(c * 2);
  const rgb = hex(col);
  for (let i = 0; i < c; i++) { cols.set(rgb, i * 3); mat[i * 2] = typeof wag === 'function' ? wag(n.attributes.position, i) : wag; mat[i * 2 + 1] = emis; }
  n.setAttribute('aCol', new THREE.BufferAttribute(cols, 3));
  n.setAttribute('aMat', new THREE.BufferAttribute(mat, 2));
  return n;
}
const CP = PLINK_COLORS;

// Plink is a plump coral glowfish seen from above: a round body, a fan tail wide in X (so it reads from the top),
// little side fins, big goggle eyes on the head and a gold lure on a stalk.
function plinkSolids() {
  const body = new THREE.SphereGeometry(0.4, 16, 12); body.scale(0.88, 0.8, 1.08);
  const tailRoot = new THREE.ConeGeometry(0.2, 0.5, 8); tailRoot.rotateX(Math.PI / 2); tailRoot.scale(1, 0.85, 1); tailRoot.translate(0, 0, -0.52);
  const fan = new THREE.ConeGeometry(0.34, 0.46, 10); fan.rotateX(Math.PI / 2); fan.scale(1, 0.16, 1); fan.translate(0, 0, -0.74);
  const dorsal = new THREE.ConeGeometry(0.14, 0.36, 5); dorsal.scale(0.3, 1, 1.5); dorsal.translate(0, 0.34, -0.1);
  const fins = [-1, 1].map((s) => { const f = new THREE.SphereGeometry(0.17, 8, 6); f.scale(1.5, 0.22, 0.8); f.rotateY(s * 0.5); f.translate(s * 0.4, -0.02, 0.06); return f; });
  return { body, tailRoot, fan, dorsal, fins };
}
export function makePlink() {
  const wagZ = (a, i) => Math.max(0, Math.min(1, (0.0 - a.getZ(i)) / 0.8));
  const { body, tailRoot, fan, dorsal, fins } = plinkSolids();
  const parts = [colored(body, CP.body, wagZ), colored(tailRoot, CP.body, wagZ), colored(fan, CP.fin, wagZ, 0.18), colored(dorsal, CP.fin, wagZ, 0.1)];
  for (const f of fins) parts.push(colored(f, CP.fin, 0.5, 0.1));
  const belly = new THREE.SphereGeometry(0.3, 12, 8); belly.scale(0.72, 0.5, 1.0); belly.translate(0, -0.14, 0.04); parts.push(colored(belly, CP.belly, wagZ));
  for (const s of [-1, 1]) {
    const eye = new THREE.SphereGeometry(0.125, 10, 8); eye.translate(s * 0.2, 0.22, 0.27); parts.push(colored(eye, CP.eye, 0, 0.12));
    const pup = new THREE.SphereGeometry(0.068, 8, 6); pup.translate(s * 0.215, 0.26, 0.37); parts.push(colored(pup, CP.pupil, 0));
  }
  const stalk = new THREE.CylinderGeometry(0.02, 0.03, 0.55, 5); stalk.rotateX(1.0); stalk.translate(0, 0.42, 0.62);
  const lure = new THREE.SphereGeometry(0.12, 10, 8); lure.translate(0, 0.58, 0.88);
  parts.push(colored(stalk, CP.fin, 0, 0.2), colored(lure, CP.lure, 0, 1));
  return mergeGeometries(parts, false);
}

/** The silhouette of Plink without eyes, lure or stalk: the shell the outline is drawn from (small parts would swell into blobs). */
export function makePlinkHull() {
  const wagZ = (a, i) => Math.max(0, Math.min(1, (0.0 - a.getZ(i)) / 0.8));
  const { body, tailRoot, fan, dorsal, fins } = plinkSolids();
  const parts = [colored(body, '#000000', wagZ), colored(tailRoot, '#000000', wagZ), colored(fan, '#000000', wagZ)];
  for (const f of fins) parts.push(colored(f, '#000000', 0.5));
  return mergeGeometries(parts, false);
}

/** Dennis: a rough little cone with two eyes (pupils are separate so JS can steer them). */
export function makeDennis() {
  const cone = new THREE.ConeGeometry(0.17, 0.26, 7); cone.translate(0, 0.13, 0);
  const rim = new THREE.TorusGeometry(0.15, 0.04, 5, 8); rim.rotateX(Math.PI / 2); rim.translate(0, 0.03, 0);
  const bump = new THREE.IcosahedronGeometry(0.06, 0); bump.translate(0.1, 0.12, 0.04);
  const bump2 = new THREE.IcosahedronGeometry(0.05, 0); bump2.translate(-0.09, 0.08, -0.07);
  const eyeL = new THREE.SphereGeometry(0.09, 8, 6); eyeL.translate(-0.075, 0.27, 0.05);
  const eyeR = new THREE.SphereGeometry(0.09, 8, 6); eyeR.translate(0.075, 0.27, 0.05);
  return mergeGeometries([colored(cone, '#a9a5b8'), colored(rim, '#d5d1e0'), colored(bump, '#c3bfd2'), colored(bump2, '#8e8aa2'), colored(eyeL, '#ffffff'), colored(eyeR, '#ffffff')], false);
}
export function makePupil() { return colored(new THREE.SphereGeometry(0.036, 6, 5), CP.pupil); }

// ───────────────────────── scenery ─────────────────────────
// scenery attributes: position, normal, aY (0 root → 1 tip, for sway and tip glow)
function scen(g, y = null, scale = 1) {
  let n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv');
  const c = n.attributes.position.count, a = new Float32Array(c);
  let mx = 1e-6; for (let i = 0; i < c; i++) mx = Math.max(mx, n.attributes.position.getY(i));
  for (let i = 0; i < c; i++) a[i] = y === null ? Math.max(0, n.attributes.position.getY(i) / mx) : y;
  n.setAttribute('aY', new THREE.BufferAttribute(a, 1));
  return n;
}
export function makeKelp() {
  const parts = [];
  for (let i = 0; i < 4; i++) {
    const h = 1.8 + i * 0.5, g = new THREE.ConeGeometry(0.1, h, 5, 6); g.translate(0, h / 2, 0);
    g.rotateZ((i - 1.5) * 0.12); g.translate((i - 1.5) * 0.14, 0, ((i * 7) % 3) * 0.1 - 0.1); parts.push(scen(g));
  }
  return mergeGeometries(parts, false);
}
export function makeCoral() {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU, h = 0.9 + (i % 3) * 0.35;
    const g = new THREE.ConeGeometry(0.17, h, 6, 3); g.translate(0, h / 2, 0); g.rotateZ(0.5 * Math.cos(a)); g.rotateX(0.5 * Math.sin(a)); g.translate(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3); parts.push(scen(g));
    const b = new THREE.SphereGeometry(0.17, 7, 5); b.translate(Math.cos(a) * 0.3 + Math.cos(a) * 0.25 * h * 0.5, h * 0.95, Math.sin(a) * 0.3 + Math.sin(a) * 0.25 * h * 0.5); parts.push(scen(b, 1));
  }
  const base = new THREE.SphereGeometry(0.4, 8, 5); base.scale(1, 0.4, 1); parts.push(scen(base, 0));
  return mergeGeometries(parts, false);
}
export function makeCrystal() {
  const parts = [];
  for (let i = 0; i < 4; i++) {
    const h = 1.0 + (i % 2) * 0.7 + i * 0.1, g = new THREE.CylinderGeometry(0.0, 0.2, h, 6, 1); g.translate(0, h / 2, 0); g.rotateZ((i - 1.5) * 0.28); g.translate((i - 1.5) * 0.22, 0, (i % 2) * 0.2); parts.push(scen(g));
  }
  return mergeGeometries(parts, false);
}
export function makeVent() {
  const stack = new THREE.CylinderGeometry(0.22, 0.5, 1.5, 7, 3, true); stack.translate(0, 0.75, 0);
  const lip = new THREE.TorusGeometry(0.24, 0.07, 5, 9); lip.rotateX(Math.PI / 2); lip.translate(0, 1.5, 0);
  const m = new THREE.SphereGeometry(0.42, 7, 5); m.scale(1, 0.5, 1);
  return mergeGeometries([scen(stack), scen(lip, 1), scen(m, 0)], false);
}
export function makeBones() {
  const parts = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.TorusGeometry(1.1 + i * 0.12, 0.09 - i * 0.012, 5, 10, Math.PI); g.translate(0, 0, 0); g.rotateX(0); g.translate(0, 0, i * 0.5 - 0.5); parts.push(scen(g));
  }
  const spine = new THREE.CylinderGeometry(0.08, 0.1, 1.6, 5); spine.rotateX(Math.PI / 2); spine.translate(0, 0.02, 0); parts.push(scen(spine, 0));
  return mergeGeometries(parts, false);
}
export const SCENERY = { kelp: makeKelp, coral: makeCoral, glass: makeCrystal, vents: makeVent, bones: makeBones };

/** A coal cluster: the three cold embers in the finale. */
export function makeEmber() {
  const parts = [];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, g = new THREE.IcosahedronGeometry(0.26 + (i % 2) * 0.1, 0); g.translate(Math.cos(a) * 0.4, 0.15, Math.sin(a) * 0.4); parts.push(scen(g, 1)); }
  const c = new THREE.IcosahedronGeometry(0.34, 0); c.translate(0, 0.25, 0); parts.push(scen(c, 1));
  return mergeGeometries(parts, false);
}

/** The Hush: a vast sleeper's silhouette (whale-like), built big and placed beyond the arena in the finale. */
export function makeHush() {
  const body = new THREE.SphereGeometry(1, 20, 14); body.scale(5.5, 2.2, 3.2);
  const head = new THREE.SphereGeometry(1, 16, 12); head.scale(3.2, 2.0, 2.8); head.translate(5.2, -0.1, 0);
  const tail = new THREE.ConeGeometry(1.5, 7, 8); tail.rotateZ(Math.PI / 2); tail.translate(-8.2, 0.2, 0);
  const fluke = new THREE.ConeGeometry(2.4, 2.2, 4); fluke.scale(1, 1, 0.2); fluke.rotateZ(Math.PI / 2); fluke.rotateY(Math.PI / 2); fluke.translate(-11.6, 0.3, 0);
  const fin = new THREE.ConeGeometry(1.0, 3.4, 4); fin.scale(1, 1, 0.25); fin.rotateZ(-1.2); fin.translate(1.5, -1.3, 2.9);
  return mergeGeometries([scen(body, 0.5), scen(head, 0.5), scen(tail, 0.5), scen(fluke, 0.5), scen(fin, 0.5)], false);
}
