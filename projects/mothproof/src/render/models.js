import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { felt, solid, glossy, wingTexture, patchTexture, blobTexture } from './materials.js';

const SPH = new THREE.SphereGeometry(1, 20, 14), SPH_LO = new THREE.SphereGeometry(1, 12, 9);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 16), BOX = new THREE.BoxGeometry(1, 1, 1), TOR = new THREE.TorusGeometry(1, 0.18, 8, 24);
const CONE = new THREE.ConeGeometry(1, 1, 14);
const mesh = (geo, mat, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.scale.set(...s); m.rotation.set(...r); m.castShadow = true; return m; };
const S = (mat, rad, p, sc) => mesh(SPH, mat, p, sc || [rad, rad, rad]);
const white = solid('#fffdf4'), black = solid('#1e1a22');

export function eyes(parent, y, z, gap = 0.1, r = 0.07) {
  const pupils = [];
  for (const sx of [-1, 1]) {
    const e = S(white, r, [sx * gap, y, z]); e.castShadow = false;
    const p = S(black, r * 0.55, [sx * gap, y, z + r * 0.55]); p.castShadow = false;
    parent.add(e, p); pupils.push(p); p.userData.home = p.position.clone();
  }
  return pupils;
}
export function wiggleEyes(pupils, t, k = 1, amp = 0.025) { pupils.forEach((p, i) => { p.position.x = p.userData.home.x + Math.sin(t * 5 * k + i) * amp; p.position.y = p.userData.home.y + Math.cos(t * 4.3 * k + i * 2) * amp * 0.7; }); }

export function blobStub(radius = 0.4, op = 1) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, opacity: op }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.renderOrder = 1; return m;
}

// Merge static meshes (same material) inside each animated container into one mesh: far fewer draw calls.
export function mergeStatic(root) {
  const dyn = new Set();
  for (const v of Object.values(root.userData.parts || {})) (Array.isArray(v) ? v : [v]).forEach((o) => o && o.isObject3D && o.traverse((n) => dyn.add(n)));
  const containers = new Set([root]); dyn.forEach((n) => { if (n.isGroup) containers.add(n); });
  root.updateMatrixWorld(true);
  for (const C of containers) {
    const inv = new THREE.Matrix4().copy(C.matrixWorld).invert(), byMat = new Map(), rm = [];
    C.traverse((n) => {
      if (!n.isMesh || dyn.has(n)) return;
      let a = n.parent; while (a && !containers.has(a)) a = a.parent; if (a !== C) return;
      const g = n.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, n.matrixWorld));
      if (!byMat.has(n.material)) byMat.set(n.material, []); byMat.get(n.material).push(g); rm.push(n);
    });
    rm.forEach((n) => n.parent.remove(n));
    for (const [mat, geos] of byMat) { const m = new THREE.Mesh(geos.length > 1 ? mergeGeometries(geos) : geos[0], mat); m.castShadow = true; C.add(m); }
  }
  return root;
}

// ---------- defenders (origin = tile top centre) ----------
export function makeDefender(type, pal) {
  const g = new THREE.Group(); const parts = { pupils: [] };
  g.userData.blobR = 0.42;
  const body = new THREE.Group(); g.add(body); parts.body = body;
  if (type === 'pin') {
    const red = felt('#e0573d');
    body.add(S(red, 0.34, [0, 0.22, 0], [0.38, 0.27, 0.38]));
    body.add(mesh(TOR, felt('#f4e6c8'), [0, 0.2, 0], [0.37, 0.37, 0.37], [Math.PI / 2, 0, 0]));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.28 + 0.3, grp = new THREE.Group();
      grp.position.set(Math.cos(a) * 0.1, 0.4, Math.sin(a) * 0.1 - 0.02); grp.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55);
      grp.add(mesh(CYL, glossy('#d8d8de', 60), [0, 0.17, 0], [0.012, 0.34, 0.012]));
      grp.add(S(glossy(['#f2b83c', '#4aa7a0', '#f08aa0'][i % 3], 70), 0.045, [0, 0.35, 0]));
      body.add(grp);
    }
    parts.pupils = eyes(body, 0.27, 0.3, 0.1, 0.09);
  } else if (type === 'spool') {
    const wood = solid('#c99a62'), th = felt('#2f8f86');
    body.add(mesh(CYL, th, [0, 0.27, 0], [0.2, 0.42, 0.2]));
    body.add(mesh(CYL, wood, [0, 0.07, 0], [0.31, 0.05, 0.31]), mesh(CYL, wood, [0, 0.48, 0], [0.31, 0.05, 0.31]));
    body.add(mesh(TOR, felt('#f0b63c'), [0, 0.36, 0], [0.205, 0.205, 0.4], [Math.PI / 2, 0, 0]));
    const loose = mesh(TOR, felt('#2f8f86'), [0.18, 0.12, 0.2], [0.09, 0.09, 0.09], [0.3, 0.5, 0]); body.add(loose);
    parts.pupils = eyes(body, 0.3, 0.2, 0.075, 0.06);
  } else if (type === 'sachet') {
    const pur = felt('#8d62b0');
    body.add(S(pur, 0.3, [0, 0.22, 0], [0.31, 0.26, 0.28]));
    body.add(mesh(CONE, pur, [0, 0.47, 0], [0.1, 0.12, 0.1]));
    body.add(mesh(TOR, felt('#f0b63c'), [0, 0.41, 0], [0.1, 0.1, 0.1], [Math.PI / 2, 0, 0]));
    for (let i = 0; i < 5; i++) { const gr = new THREE.Group(); gr.position.set(0, 0.5, 0); gr.rotation.set((i - 2) * 0.22, 0, (i % 2 ? 1 : -1) * (0.1 + i * 0.08));
      gr.add(mesh(CYL, solid('#6b8a5a'), [0, 0.12, 0], [0.01, 0.24, 0.01]));
      for (let k = 0; k < 4; k++) gr.add(S(felt('#b58be0'), 0.032, [0, 0.19 + k * 0.045, 0]));
      body.add(gr); }
    parts.pupils = eyes(body, 0.25, 0.27, 0.09, 0.07);
  } else if (type === 'shears') {
    const steel = glossy('#e5e8ee', 80), red = felt('#d96c3b');
    parts.blades = [];
    for (const s of [-1, 1]) {
      const bl = new THREE.Group(); bl.position.set(0, 0.22, 0); bl.rotation.z = s * 0.18; body.add(bl); parts.blades.push(bl);
      bl.add(mesh(BOX, steel, [s * 0.015, 0.32, 0], [0.08, 0.5, 0.02]));
      const tip = mesh(CONE, steel, [s * 0.015, 0.6, 0], [0.04, 0.12, 0.012]); bl.add(tip);
      bl.add(mesh(TOR, red, [s * 0.1, -0.13, 0], [0.095, 0.095, 0.095], [0, 0, 0]));
    }
    body.add(S(glossy('#c9a24a', 60), 0.055, [0, 0.22, 0.03]));
    parts.pupils = eyes(body, 0.12, 0.05, 0.065, 0.055);
    body.position.y = 0.06;
  } else if (type === 'thimble') {
    const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(0.15 + 0.17 * Math.pow(1 - t, 0.6) * 1.0 + 0.0, 0.5 * t)); }
    const lathe = new THREE.LatheGeometry([new THREE.Vector2(0.001, 0.52), new THREE.Vector2(0.14, 0.5), new THREE.Vector2(0.23, 0.38), new THREE.Vector2(0.29, 0.14), new THREE.Vector2(0.31, 0.04), new THREE.Vector2(0.27, 0.0)], 22);
    body.add(mesh(lathe, glossy('#bfc9d6', 70), [0, 0.04, 0]));
    body.add(mesh(TOR, glossy('#c9a24a', 60), [0, 0.07, 0], [0.31, 0.31, 0.5], [Math.PI / 2, 0, 0]));
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28, d = mesh(SPH_LO, solid('#8e99a8'), [Math.cos(a) * 0.255, 0.3 + (i % 2) * 0.06, Math.sin(a) * 0.255], [0.03, 0.03, 0.03]); d.castShadow = false; body.add(d); }
    parts.clapper = S(glossy('#f0b63c', 90), 0.06, [0, 0.14, 0]); body.add(parts.clapper);
    parts.pupils = eyes(body, 0.3, 0.255, 0.085, 0.065);
  } else if (type === 'button') {
    const col = pal[Math.floor((type.length * 7 + 1)) % pal.length];
    body.add(mesh(CYL, felt(pal[1]), [0, 0.07, 0], [0.34, 0.07, 0.34]));
    body.add(mesh(TOR, felt(pal[2]), [0, 0.11, 0], [0.31, 0.31, 0.5], [Math.PI / 2, 0, 0]));
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) body.add(mesh(CYL, black, [x * 0.08, 0.145, z * 0.08], [0.028, 0.012, 0.028]));
    body.add(mesh(BOX, solid('#f4e6c8'), [0, 0.15, 0], [0.18, 0.006, 0.014], [0, 0.78, 0]), mesh(BOX, solid('#f4e6c8'), [0, 0.15, 0], [0.18, 0.006, 0.014], [0, -0.78, 0]));
  }
  g.userData.parts = parts; g.userData.type = type;
  return mergeStatic(g);
}
const pinPose = { pin: 0, shears: 0 };
export function animDefender(g, t, fire, lvl, off) {
  const p = g.userData.parts, type = g.userData.type;
  const body = p.body;
  const s = (1 + 0.07 * (lvl - 1));
  const squash = fire > 0 ? Math.sin(Math.min(1, fire) * Math.PI) : 0;
  body.scale.set(s * (1 + squash * 0.18), s * (1 - squash * 0.2), s * (1 + squash * 0.18));
  if (p.pupils.length) wiggleEyes(p.pupils, t + (g.userData.sid || 0) * 0.3, off > 0 ? 0.2 : 1);
  if (off > 0) body.rotation.z = Math.sin(t * 20) * 0.06; else body.rotation.z = Math.sin(t * 1.6 + g.position.x) * 0.025;
  if (type === 'shears') { const open = 0.18 + (fire > 0 ? Math.cos(Math.min(1, fire) * Math.PI * 2) * -0.14 + 0.14 : 0); p.blades[0].rotation.z = -open; p.blades[1].rotation.z = open; }
  if (type === 'thimble') p.clapper.position.x = Math.sin(t * 6 + (fire > 0 ? 3 : 0)) * (0.04 + squash * 0.1);
}

// ---------- enemies ----------
export function makeEnemy(type) {
  const g = new THREE.Group(); const parts = { pupils: [] }; g.userData.type = type; g.userData.parts = parts;
  const inner = new THREE.Group(); g.add(inner); parts.inner = inner;
  g.userData.blobR = type === 'duchess' ? 1.2 : type === 'beetle' ? 0.38 : 0.28;
  if (type === 'grub') {
    parts.seg = [];
    for (let i = 0; i < 3; i++) { const s = S(felt(i === 0 ? '#f0e3c0' : '#e9d9ae'), 0.16 - i * 0.015, [0, 0.16, 0.13 - i * 0.2 - 0.0]); inner.add(s); parts.seg.push(s); const st = mesh(TOR, felt('#c9a96a'), [0, 0.16, 0.13 - i * 0.2], [0.165 - i * 0.015, 0.165 - i * 0.015, 0.4]); st.castShadow = false; inner.add(st); }
    const head = S(felt('#c28a52'), 0.14, [0, 0.17, 0.3]); inner.add(head); parts.head = head;
    parts.pupils = eyes(inner, 0.22, 0.38, 0.07, 0.06);
  } else if (type === 'moth' || type === 'dusty' || type === 'duchess') {
    const big = type === 'duchess', sc = big ? 3.1 : 1;
    const fur = felt(type === 'dusty' ? '#b9b9c0' : big ? '#e9f2d8' : '#a98a64');
    inner.position.y = 0.62 * (big ? 1.5 : 1);
    inner.add(mesh(SPH, fur, [0, 0, 0], [0.1 * sc, 0.1 * sc, 0.2 * sc]));
    parts.wings = [];
    const wm = new THREE.MeshLambertMaterial({ map: wingTexture(type === 'moth' ? 'moth' : type), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide });
    for (const sx of [-1, 1]) {
      const pivot = new THREE.Group(); pivot.position.set(sx * 0.07 * sc, 0.02, -0.02 * sc); inner.add(pivot);
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.46 * sc, 0.4 * sc), wm); w.rotation.x = -Math.PI / 2; w.position.set(sx * 0.21 * sc, 0, 0); if (sx < 0) w.scale.x = -1;
      pivot.add(w); parts.wings.push(pivot);
    }
    parts.pupils = eyes(inner, 0.05 * sc, 0.17 * sc, 0.055 * sc, 0.055 * sc);
    for (const sx of [-1, 1]) { const a = mesh(CYL, solid('#6a5a48'), [sx * 0.05 * sc, 0.1 * sc, 0.2 * sc], [0.006 * sc, 0.14 * sc, 0.006 * sc], [0.5, 0, -sx * 0.5]); inner.add(a); }
    if (type === 'dusty') { const d = new THREE.Mesh(SPH_LO, new THREE.MeshBasicMaterial({ color: '#d8d8e0', transparent: true, opacity: 0.25, depthWrite: false })); d.scale.setScalar(0.38); inner.add(d); parts.haze = d; }
    if (big) { inner.add(mesh(TOR, glossy('#f0b63c', 70), [0, 0.2 * sc, 0.1 * sc], [0.12 * sc, 0.12 * sc, 0.12 * sc], [Math.PI / 2.4, 0, 0])); }
  } else if (type === 'beetle') {
    inner.add(S(felt('#5e6a54'), 0.3, [0, 0.16, -0.02], [0.3, 0.24, 0.38]));
    inner.add(mesh(BOX, solid('#3d4538'), [0, 0.4, -0.02], [0.012, 0.03, 0.62]));
    for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) { const l = mesh(CYL, solid('#2d3228'), [sx * 0.28, 0.07, -0.12 + i * 0.16], [0.015, 0.2, 0.015], [0, 0, sx * 1.1]); inner.add(l); (parts.legs = parts.legs || []).push(l); }
    inner.add(S(felt('#2d3228'), 0.12, [0, 0.14, 0.37]));
    parts.pupils = eyes(inner, 0.22, 0.43, 0.065, 0.055);
  } else if (type === 'cocoon') {
    const silk = felt('#f6f1e2');
    inner.add(S(silk, 0.3, [0, 0.24, 0], [0.24, 0.26, 0.36]));
    for (let i = 0; i < 4; i++) { const t = mesh(TOR, felt('#e0d6bc'), [0, 0.24, -0.18 + i * 0.12], [0.2 - Math.abs(i - 1.5) * 0.02, 0.22, 0.35]); t.castShadow = false; inner.add(t); }
    parts.pupils = eyes(inner, 0.31, 0.2, 0.07, 0.055);
  }
  return mergeStatic(g);
}
export function animEnemy(g, t, flash, speedPhase = 0) {
  const p = g.userData.parts, ty = g.userData.type; const ph = t * 6 + speedPhase;
  if (p.pupils.length) wiggleEyes(p.pupils, t + speedPhase, 1.4);
  if (ty === 'grub') p.seg.forEach((s, i) => { s.position.y = 0.16 + Math.max(0, Math.sin(ph - i * 0.9)) * 0.06; const q = 1 + Math.sin(ph - i * 0.9) * 0.08; s.scale.set(0.16 * q, 0.16 / q, 0.16 * q); });
  if (p.wings) { const fl = Math.sin(ph * (ty === 'duchess' ? 0.9 : 2.4)) * 0.8; p.wings[0].rotation.z = fl; p.wings[1].rotation.z = -fl; p.inner.position.y = (ty === 'duchess' ? 0.95 : 0.62) + Math.sin(ph * 0.5) * 0.05; }
  if (p.haze) p.haze.scale.setScalar(0.36 + Math.sin(t * 3) * 0.03);
  if (p.legs) p.legs.forEach((l, i) => { l.rotation.x = Math.sin(ph * 2 + i) * 0.4; });
  if (ty === 'cocoon') { p.inner.rotation.z = Math.sin(ph * 0.7) * 0.07; }
  if (ty === 'beetle') p.inner.rotation.z = Math.sin(ph * 0.8) * 0.04;
  const f = flash > 0 ? 1 + flash * 0.25 : 1; p.inner.scale.setScalar(f);
}

// ---------- props ----------
export function makeStone(chapter, variant) {
  const g = new THREE.Group(); g.userData.blobR = 0.45;
  if (chapter === 1) { // spool tower
    const wood = solid('#c99a62');
    const h = 2;
    for (let i = 0; i < h; i++) { g.add(mesh(CYL, wood, [0, 0.07 + i * 0.28, 0], [0.34, 0.04, 0.34]), mesh(CYL, felt(['#e0573d', '#f0b63c', '#4aa7a0'][(variant + i) % 3]), [0, 0.2 + i * 0.28, 0], [0.3, 0.22, 0.3]), mesh(CYL, wood, [0, 0.32 + i * 0.28, 0], [0.34, 0.04, 0.34])); }
  } else if (chapter === 2) { // yarn balls
    const c = ['#b58be0', '#f0b63c', '#e0707a'][variant % 3];
    g.add(S(felt(c), 0.36, [0, 0.38, 0]));
    for (let i = 0; i < 3; i++) g.add(mesh(TOR, felt(c === '#f0b63c' ? '#c98a1c' : '#fff1d0'), [0, 0.38, 0], [0.36, 0.36, 0.36], [i * 1.0, i * 0.6, 0.4]));
  } else if (chapter === 3) { // crate
    g.add(mesh(BOX, solid('#a97c4a'), [0, 0.34, 0], [0.7, 0.62, 0.7]));
    for (const s of [-1, 1]) { g.add(mesh(BOX, solid('#7f5a32'), [s * 0.3, 0.34, 0.001], [0.07, 0.66, 0.72]), mesh(BOX, solid('#7f5a32'), [0, 0.34 + s * 0.2, 0.001], [0.72, 0.07, 0.72])); }
    g.add(mesh(BOX, solid('#7f5a32'), [0, 0.34, 0.36], [0.62, 0.05, 0.02], [0, 0, 0.7]));
  } else if (chapter === 4) { // cedar block
    g.add(mesh(BOX, solid('#a8582f'), [0, 0.3, 0], [0.7, 0.52, 0.7]));
    g.add(mesh(BOX, solid('#cf8a52'), [0, 0.57, 0], [0.74, 0.06, 0.74]));
    for (let i = 0; i < 3; i++) g.add(mesh(BOX, solid('#8a4423'), [-0.2 + i * 0.2, 0.3, 0.352], [0.04, 0.46, 0.01]));
  } else { // gold thimble stack / cushion
    g.add(mesh(CYL, felt('#a83a4a'), [0, 0.2, 0], [0.34, 0.2, 0.34]), mesh(CYL, solid('#d98a2b'), [0, 0.44, 0], [0.28, 0.04, 0.28]), S(glossy('#f0b63c', 80), 0.12, [0, 0.58, 0]));
  }
  return mergeStatic(g);
}

export function makeDoor() {
  const g = new THREE.Group();
  g.add(mesh(BOX, solid('#8a5a35'), [0, 0.45, 0], [0.82, 0.9, 0.12]));
  const arch = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#120d12' })); arch.position.set(0, 0.28, 0.062); g.add(arch);
  g.add(mesh(BOX, new THREE.MeshBasicMaterial({ color: '#120d12' }), [0, 0.14, 0.062], [0.56, 0.28, 0.002]));
  g.add(mesh(TOR, solid('#c9a24a'), [0, 0.28, 0.065], [0.3, 0.3, 0.2], [0, 0, 0]));
  g.userData.blobR = 0.5;
  return mergeStatic(g);
}

// The Good Quilt: a folded stack of patchwork with a label and moth holes.
export function makeQuilt(pal) {
  const g = new THREE.Group(); g.userData.blobR = 0.55;
  const stack = new THREE.Group(); g.add(stack); g.userData.stack = stack;
  const pats = ['gingham', 'dots', 'stripes', 'zig'];
  const qc = [pal[1], pal[0], pal[2], pal[4], pal[1]];
  for (let i = 0; i < 5; i++) {
    const m = mesh(new THREE.BoxGeometry(1, 1, 1), felt(qc[i], { map: patchTexture(pats[i % 4]) }), [0, 0.09 + i * 0.12, 0], [0.9 - i * 0.02, 0.115, 0.8 + (i % 2) * 0.04], [0, (i - 2) * 0.07, 0]);
    stack.add(m);
  }
  const tag = new THREE.Group(); tag.position.set(0.47, 0.5, 0.25); g.add(tag); g.userData.tag = tag;
  tag.add(mesh(BOX, solid('#f6efd8'), [0.0, -0.08, 0], [0.2, 0.26, 0.02]));
  tag.add(mesh(BOX, solid('#e0573d'), [0, -0.0, 0.012], [0.12, 0.012, 0.004]), mesh(BOX, solid('#e0573d'), [0, -0.07, 0.012], [0.12, 0.012, 0.004]), mesh(BOX, solid('#e0573d'), [0, -0.14, 0.012], [0.08, 0.012, 0.004]));
  mergeStatic(stack); mergeStatic(tag);
  const hm = new THREE.MeshBasicMaterial({ color: '#171018' }); let hole = null;
  g.userData.setHoles = (n) => {
    if (hole) { g.remove(hole); hole.geometry.dispose(); hole = null; }
    const geos = [];
    for (let i = 0; i < Math.min(14, n); i++) {
      const a = i * 2.4, rr = 0.1 + (i % 4) * 0.08, ge = new THREE.CircleGeometry(0.06 + (i % 3) * 0.02, 10);
      ge.rotateX(-Math.PI / 2); ge.translate(Math.cos(a) * rr * 0.9, 0.665 + 0.002 * i, Math.sin(a) * rr * 0.75); geos.push(ge);
    }
    if (geos.length) { hole = new THREE.Mesh(mergeGeometries(geos), hm); g.add(hole); }
  };
  return g;
}

// A pile of old knit sweaters (the thing Tuppence threw out in Night 1).
export function makeSweaters() {
  const g = new THREE.Group(); g.userData.blobR = 0.8;
  const cols = ['#c25a4a', '#4f7fa8', '#d9a441', '#6f9b6a'];
  cols.forEach((c, i) => {
    const m = felt(c);
    const s = new THREE.Group(); s.position.set((i - 1.5) * 0.12, 0.1 + i * 0.12, (i % 2 ? 0.05 : -0.05)); s.rotation.y = i * 0.9;
    s.add(mesh(SPH, m, [0, 0, 0], [0.42, 0.11, 0.34]));
    s.add(mesh(CYL, m, [0.38, 0, 0.0], [0.1, 0.24, 0.1], [0, 0, 1.45]), mesh(CYL, m, [-0.38, 0, 0], [0.1, 0.24, 0.1], [0, 0, 1.45]));
    for (let k = 0; k < 5; k++) s.add(mesh(BOX, solid('#ffffff', { opacity: 0.3, transparent: true }), [0, 0.1, -0.28 + k * 0.14], [0.8, 0.004, 0.012]));
    g.add(s);
  });
  g.userData.pulse = true;
  return mergeStatic(g);
}

// Tuppence, the mender: a mouse in a thimble helmet.
export function makeTuppence() {
  const g = new THREE.Group(); g.userData.blobR = 0.4;
  const body = new THREE.Group(); g.add(body);
  const fur = felt('#b9a28c'), pink = felt('#f0a6a0');
  body.add(S(felt('#e0573d'), 0.2, [0, 0.3, 0], [0.2, 0.24, 0.18]));
  body.add(S(fur, 0.17, [0, 0.62, 0.02], [0.17, 0.16, 0.17]));
  body.add(S(fur, 0.07, [0, 0.58, 0.19], [0.06, 0.055, 0.07]));
  body.add(S(pink, 0.03, [0, 0.58, 0.26]));
  for (const s of [-1, 1]) { body.add(S(fur, 0.09, [s * 0.15, 0.78, 0], [0.09, 0.1, 0.02])); body.add(S(pink, 0.06, [s * 0.15, 0.78, 0.015], [0.06, 0.07, 0.01])); }
  const lathe = new THREE.LatheGeometry([new THREE.Vector2(0.001, 0.2), new THREE.Vector2(0.13, 0.18), new THREE.Vector2(0.18, 0.08), new THREE.Vector2(0.2, 0)], 14);
  const hat = mesh(lathe, glossy('#d8dde6', 70), [0, 0.7, 0.0], [1, 1, 1]); body.add(hat);
  g.userData.parts = { pupils: eyes(body, 0.64, 0.14, 0.065, 0.05) };
  const tail = mesh(TOR, pink, [-0.18, 0.12, -0.12], [0.18, 0.18, 0.18], [0.3, 0.3, 0]); body.add(tail);
  const needle = new THREE.Group(); needle.position.set(0.22, 0.3, 0.1); body.add(needle); g.userData.parts.needle = needle;
  needle.add(mesh(CYL, glossy('#e5e8ee', 80), [0, 0.2, 0], [0.012, 0.45, 0.012]), mesh(TOR, glossy('#c9a24a', 60), [0, -0.01, 0], [0.04, 0.04, 0.04]));
  g.userData.parts.body = body; g.userData.parts.hat = hat;
  return mergeStatic(g);
}
