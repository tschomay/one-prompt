// The cast and the cargo, as glazed figurines built from primitives with painted coats.
// Every builder returns { group, body, height, width, eyes[], parts{} } — animation lives in animate().
import * as THREE from 'three';
import { glaze, bisque, brass } from './materials.js';
import { figurePaint, PAL } from './textures.js';
import { FIG_SCALE } from './layout.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Merge the static meshes directly under `root` (not inside keep-groups) into one mesh per material.
function mergeStatic(root, keep) {
  const byMat = new Map();
  const victims = [];
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  for (const child of [...root.children]) {
    if (!child.isMesh || keep.has(child) || child.material.wireframe || child.material.transparent) continue;
    const g = (child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone());
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, child.matrixWorld));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!byMat.has(child.material)) byMat.set(child.material, []);
    byMat.get(child.material).push(g);
    victims.push(child);
  }
  for (const v of victims) root.remove(v);
  for (const [mat, list] of byMat) {
    const mesh = new THREE.Mesh(mergeGeometries(list, false), mat);
    mesh.castShadow = true;
    root.add(mesh);
  }
}

const sph = (r, ws = 20, hs = 14) => new THREE.SphereGeometry(r, ws, hs);
function m(geo, mat, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.castShadow = true;
  return o;
}
function eye(r = 0.032) {
  const g = new THREE.Group();
  const white = m(sph(r, 12, 10), glaze('#ffffff', { gloss: 1.2 }));
  const pupil = m(sph(r * 0.62, 10, 8), glaze('#141a2e', { gloss: 1.4 }), 0, 0, r * 0.55);
  g.add(white, pupil);
  g.userData.pupil = pupil;
  return g;
}
function addEyes(parent, x, y, z, spread, r) {
  const out = [];
  for (const s of [-1, 1]) {
    const e = eye(r);
    e.position.set(x + s * spread, y, z);
    parent.add(e);
    out.push(e);
  }
  return out;
}

function wren({ gran = false } = {}) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const coat = gran ? glaze('#d9e2f0', { map: figurePaint('gran') }) : glaze('#ffffff', { map: figurePaint('wren') });
  const torso = m(sph(0.17), coat, 0, 0.19, 0);
  torso.scale.set(1.12, 0.95, 0.92);
  body.add(torso);
  const belly = m(sph(0.13), glaze(gran ? '#f4efe6' : '#f8f2e4'), 0.07, 0.15, 0.04);
  belly.scale.set(0.9, 0.85, 0.9);
  body.add(belly);
  const head = new THREE.Group();
  head.position.set(0.1, 0.32, 0);
  body.add(head);
  head.add(m(sph(0.105), coat));
  const beak = m(new THREE.ConeGeometry(0.03, 0.1, 10), glaze(gran ? '#c9a24a' : '#d98b3a'), 0.12, -0.005, 0);
  beak.rotation.z = -Math.PI / 2;
  head.add(beak);
  const eyes = addEyes(head, 0.06, 0.03, 0.06, 0.0, 0.026);
  eyes[0].position.set(0.07, 0.03, 0.075);
  eyes[1].position.set(0.07, 0.03, -0.075);
  // the near eye faces the camera
  eyes[0].position.set(0.065, 0.035, 0.08);
  eyes[1].visible = false;
  const tail = m(new THREE.CapsuleGeometry(0.04, 0.12, 4, 8), glaze(gran ? '#8ea2c0' : PAL.cobaltDeep), -0.17, 0.33, 0);
  tail.rotation.z = 0.45;
  tail.scale.set(1, 1, 0.45);
  body.add(tail);
  const wing = m(sph(0.1), glaze(gran ? '#b9c8e0' : '#ffffff', { map: figurePaint(gran ? 'feathers' : 'wren') }), -0.02, 0.2, 0.12);
  wing.scale.set(1.2, 0.7, 0.4);
  body.add(wing);
  if (gran) {
    // the chip: a little missing notch on the wing, painted dark, and spectacles
    const chip = m(new THREE.BoxGeometry(0.05, 0.03, 0.03), glaze('#7c8aa3'), -0.08, 0.17, 0.16);
    chip.rotation.z = 0.5;
    body.add(chip);
    const specs = m(new THREE.TorusGeometry(0.03, 0.006, 6, 16), brass(), 0.075, 0.035, 0.09);
    head.add(specs);
  }
  for (const s of [-1, 1]) {
    const leg = m(new THREE.CylinderGeometry(0.01, 0.01, 0.08, 5), glaze('#d98b3a'), 0.02 + s * 0.03, 0.03, s * 0.04);
    body.add(leg);
  }
  const band = m(new THREE.TorusGeometry(0.018, 0.008, 6, 12), brass(), 0.05, 0.035, 0.04);
  band.rotation.x = Math.PI / 2;
  band.visible = false;
  body.add(band);
  return { group, body, head, eyes, parts: { tail, wing, band }, height: 0.45, width: 0.42 };
}

function cat() {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const coat = glaze('#ffffff', { map: figurePaint('cat') });
  const loaf = m(new THREE.CapsuleGeometry(0.15, 0.26, 6, 14), coat, 0, 0.17, 0);
  loaf.rotation.z = Math.PI / 2;
  loaf.scale.set(1, 1, 0.9);
  body.add(loaf);
  const head = new THREE.Group();
  head.position.set(0.24, 0.34, 0);
  body.add(head);
  head.add(m(sph(0.14), coat));
  for (const s of [-1, 1]) {
    const ear = m(new THREE.ConeGeometry(0.05, 0.1, 4), glaze(PAL.cobalt), 0.0, 0.13, s * 0.07);
    ear.rotation.x = s * 0.2;
    head.add(ear);
  }
  const eyes = addEyes(head, 0.08, 0.02, 0.07, 0, 0.026);
  eyes[0].position.set(0.1, 0.03, 0.08);
  eyes[1].position.set(0.12, 0.03, -0.02);
  eyes.forEach((e) => e.scale.set(1, 0.55, 1)); // Tare's eyes are permanently half-closed
  const nose = m(sph(0.018, 8, 6), glaze('#e08a9a'), 0.14, -0.01, 0.06);
  head.add(nose);
  const collar = m(new THREE.TorusGeometry(0.1, 0.022, 6, 16), glaze(PAL.terracotta), 0.2, 0.25, 0);
  collar.rotation.y = Math.PI / 2;
  collar.rotation.x = 0.5;
  body.add(collar);
  const tail = m(new THREE.TorusGeometry(0.12, 0.03, 8, 16, Math.PI * 1.2), coat, -0.26, 0.12, 0.05);
  tail.rotation.set(Math.PI / 2, 0, 0.6);
  body.add(tail);
  return { group, body, head, eyes, parts: { tail }, height: 0.5, width: 0.62 };
}

function gull(variant) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const coat = glaze('#ffffff', { map: figurePaint('gull') });
  const torso = m(sph(0.16), coat, 0, 0.24, 0);
  torso.scale.set(1.5, 0.95, 0.9);
  body.add(torso);
  const head = new THREE.Group();
  head.position.set(0.2, 0.42, 0);
  body.add(head);
  head.add(m(sph(0.11), glaze('#ffffff')));
  const beak = m(new THREE.ConeGeometry(0.035, 0.16, 8), glaze(PAL.lemon), 0.15, -0.01, 0);
  beak.rotation.z = -Math.PI / 2;
  head.add(beak);
  head.add(m(sph(0.014, 6, 5), glaze('#d9483b'), 0.17, -0.025, 0.02));
  const eyes = addEyes(head, 0.06, 0.03, 0.08, 0, 0.022);
  eyes[0].position.set(0.06, 0.035, 0.085);
  eyes[1].visible = false;
  if (variant === 'rumour') {
    const hat = m(new THREE.CylinderGeometry(0.06, 0.08, 0.05, 12), glaze(PAL.cobalt), 0, 0.1, 0);
    head.add(hat);
  } else {
    const scarf = m(new THREE.TorusGeometry(0.08, 0.025, 6, 14), glaze('#e46d6d'), 0.14, 0.35, 0);
    scarf.rotation.y = Math.PI / 2;
    body.add(scarf);
  }
  const tail = m(new THREE.ConeGeometry(0.06, 0.2, 4), glaze('#8ea2c0'), -0.26, 0.28, 0);
  tail.rotation.z = 1.7;
  body.add(tail);
  for (const s of [-1, 1]) body.add(m(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 5), glaze('#e7a04a'), s * 0.04, 0.05, s * 0.05));
  return { group, body, head, eyes, parts: { tail }, height: 0.55, width: 0.55 };
}

function seal() {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const coat = glaze('#ffffff', { map: figurePaint('seal') });
  const torso = m(new THREE.CapsuleGeometry(0.25, 0.38, 8, 18), coat, -0.02, 0.36, 0);
  torso.rotation.z = Math.PI / 2 - 0.95;
  body.add(torso);
  const head = new THREE.Group();
  head.position.set(0.22, 0.78, 0);
  body.add(head);
  head.add(m(sph(0.2), coat));
  const muzzle = m(sph(0.1), glaze('#e7ecf3'), 0.16, -0.05, 0);
  muzzle.scale.set(1, 0.8, 1.2);
  head.add(muzzle);
  head.add(m(sph(0.03, 8, 6), glaze('#141a2e'), 0.25, -0.01, 0));
  for (const s of [-1, 1]) for (const k of [0, 1]) {
    const wh = m(new THREE.CylinderGeometry(0.004, 0.004, 0.18, 4), glaze('#3a4a6a'), 0.27, -0.06 + k * 0.03, s * 0.08);
    wh.rotation.z = Math.PI / 2 + (k ? 0.2 : -0.1);
    head.add(wh);
  }
  const eyes = addEyes(head, 0.1, 0.06, 0.12, 0, 0.034);
  eyes[0].position.set(0.1, 0.07, 0.13);
  eyes[1].position.set(0.12, 0.07, -0.08);
  const cap = new THREE.Group();
  cap.position.set(-0.02, 0.17, 0);
  cap.rotation.z = 0.15;
  cap.add(m(new THREE.CylinderGeometry(0.12, 0.13, 0.08, 18), glaze(PAL.cobaltDeep)));
  cap.add(m(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 18), glaze('#ffffff'), 0, 0.045, 0));
  const peak = m(new THREE.BoxGeometry(0.12, 0.015, 0.16), glaze('#141a2e'), 0.12, -0.03, 0);
  cap.add(peak);
  head.add(cap);
  for (const s of [-1, 1]) {
    const flip = m(sph(0.1), coat, 0.12, 0.2, s * 0.17);
    flip.scale.set(1.3, 0.35, 0.6);
    flip.rotation.set(s * 0.4, s * 0.5, -0.6);
    body.add(flip);
  }
  const tail = m(sph(0.1), coat, -0.42, 0.06, 0);
  tail.scale.set(1.5, 0.35, 1.3);
  body.add(tail);
  return { group, body, head, eyes, parts: { tail }, height: 1.0, width: 0.95 };
}

function pig() {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const coat = glaze('#ffffff', { map: figurePaint('pig') });
  const torso = m(sph(0.3), coat, 0, 0.32, 0);
  torso.scale.set(1.1, 1.0, 0.95);
  body.add(torso);
  const apron = m(new THREE.SphereGeometry(0.31, 20, 14, 0, Math.PI), glaze('#ffffff', { map: figurePaint('crate'), gloss: 0.3 }), 0, 0.28, 0);
  apron.scale.set(1.05, 0.85, 0.98);
  apron.rotation.y = -Math.PI / 2;
  body.add(apron);
  const head = new THREE.Group();
  head.position.set(0.12, 0.7, 0);
  body.add(head);
  const skull = m(sph(0.23), glaze('#f6dcd6', { map: figurePaint('pig') }));
  skull.scale.set(1.05, 0.95, 1);
  head.add(skull);
  const snout = m(new THREE.CylinderGeometry(0.1, 0.11, 0.1, 18), glaze('#eea5a0'), 0.24, -0.04, 0.0);
  snout.rotation.z = Math.PI / 2;
  head.add(snout);
  for (const s of [-1, 1]) head.add(m(sph(0.022, 8, 6), glaze('#8a4a52'), 0.3, -0.04, s * 0.04));
  for (const s of [-1, 1]) { const ck = m(sph(0.05, 10, 8), glaze('#f2a3a8', { gloss: 0.4 }), 0.15, -0.08, s * 0.15); ck.scale.set(0.6, 0.6, 0.3); head.add(ck); }
  for (const s of [-1, 1]) {
    const ear = m(new THREE.ConeGeometry(0.08, 0.14, 6), glaze('#eea5a0'), -0.04, 0.2, s * 0.13);
    ear.rotation.x = s * 0.6;
    ear.rotation.z = 0.3;
    head.add(ear);
  }
  const eyes = addEyes(head, 0.13, 0.05, 0.1, 0, 0.026);
  eyes[0].position.set(0.13, 0.06, 0.12);
  eyes[1].position.set(0.15, 0.06, -0.04);
  const hat = new THREE.Group();
  hat.position.set(-0.04, 0.2, 0);
  hat.add(m(new THREE.CylinderGeometry(0.15, 0.13, 0.12, 18), glaze('#ffffff', { gloss: 0.3 })));
  const puff = m(sph(0.17), glaze('#ffffff', { gloss: 0.3 }), 0, 0.12, 0);
  puff.scale.set(1, 0.6, 1);
  hat.add(puff);
  head.add(hat);
  for (const s of [-1, 1]) body.add(m(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 10), glaze('#efb7b0'), s * 0.12, 0.05, s * 0.1));
  return { group, body, head, eyes, parts: {}, height: 1.0, width: 0.75 };
}

function goat() {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const coat = glaze('#ffffff', { map: figurePaint('goat') });
  const torso = m(new THREE.CapsuleGeometry(0.19, 0.38, 8, 16), coat, 0, 0.5, 0);
  torso.rotation.z = Math.PI / 2;
  body.add(torso);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    body.add(m(new THREE.CylinderGeometry(0.045, 0.035, 0.36, 8), coat, sx * 0.22, 0.18, sz * 0.1));
    body.add(m(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 8), glaze('#3a3f55'), sx * 0.22, 0.02, sz * 0.1));
  }
  const neck = m(new THREE.CylinderGeometry(0.08, 0.11, 0.32, 12), coat, 0.3, 0.72, 0);
  neck.rotation.z = -0.5;
  body.add(neck);
  const head = new THREE.Group();
  head.position.set(0.42, 0.92, 0);
  body.add(head);
  const skull = m(new THREE.CapsuleGeometry(0.1, 0.12, 6, 12), coat, 0.04, 0, 0);
  skull.rotation.z = -1.2;
  head.add(skull);
  for (const s of [-1, 1]) {
    const horn = m(new THREE.TorusGeometry(0.09, 0.025, 8, 14, Math.PI * 0.9), brass('#e6d3a8'), -0.06, 0.12, s * 0.06);
    horn.rotation.set(0, 0, 0.6);
    head.add(horn);
    const ear = m(sph(0.05), coat, -0.06, 0.02, s * 0.12);
    ear.scale.set(1.6, 0.5, 0.6);
    head.add(ear);
  }
  const beard = m(new THREE.ConeGeometry(0.04, 0.12, 8), glaze('#e8e4dc'), 0.1, -0.15, 0);
  beard.rotation.z = Math.PI;
  head.add(beard);
  const eyes = addEyes(head, 0.06, 0.04, 0.08, 0, 0.026);
  eyes[0].position.set(0.05, 0.05, 0.085);
  eyes[1].position.set(0.07, 0.05, -0.06);
  const scarf = m(new THREE.TorusGeometry(0.12, 0.04, 8, 18), glaze(PAL.lemon), 0.26, 0.66, 0);
  scarf.rotation.set(Math.PI / 2, 0.5, 0);
  body.add(scarf);
  const tail = m(new THREE.ConeGeometry(0.04, 0.12, 6), coat, -0.32, 0.62, 0);
  tail.rotation.z = 0.9;
  body.add(tail);
  return { group, body, head, eyes, parts: { tail }, height: 1.1, width: 0.95 };
}

// --- cargo -------------------------------------------------------------------------------------
function cargoMesh(look, w) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  let height = 0.4, width = 0.45;
  const parts = {};
  if (look === 'sack' || look === 'flour') {
    const bag = m(sph(0.22), glaze('#ffffff', { map: figurePaint('sack'), gloss: 0.25 }), 0, 0.2, 0);
    bag.scale.set(1, 1.05, 0.85);
    body.add(bag);
    const neck = m(new THREE.CylinderGeometry(0.05, 0.09, 0.1, 10), bisque('#d9c7a5'), 0, 0.43, 0);
    body.add(neck);
    body.add(m(new THREE.TorusGeometry(0.06, 0.015, 6, 12), bisque('#7a5a3a'), 0, 0.42, 0));
    height = 0.5;
  } else if (look === 'anchor') {
    const iron = glaze('#2f3d5c', { gloss: 1 });
    body.add(m(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8), iron, 0, 0.32, 0));
    const arc = m(new THREE.TorusGeometry(0.2, 0.035, 8, 20, Math.PI), iron, 0, 0.17, 0);
    arc.rotation.z = Math.PI;
    body.add(arc);
    body.add(m(new THREE.TorusGeometry(0.06, 0.02, 6, 14), iron, 0, 0.6, 0));
    body.add(m(new THREE.BoxGeometry(0.3, 0.04, 0.05), iron, 0, 0.5, 0));
    height = 0.66;
  } else if (look === 'pot') {
    const wood = bisque('#b88a5a');
    for (let k = 0; k < 3; k++) {
      const ring = m(new THREE.TorusGeometry(0.16, 0.015, 6, 16, Math.PI), wood, 0, 0.03, -0.1 + k * 0.1);
      body.add(ring);
    }
    body.add(m(new THREE.BoxGeometry(0.34, 0.03, 0.26), wood, 0, 0.015, 0));
    const net = m(new THREE.SphereGeometry(0.15, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#d6c9a7', wireframe: true }), 0, 0.02, 0);
    body.add(net);
    height = 0.3;
  } else if (look === 'jug') {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const r = 0.06 + Math.sin(t * Math.PI) * 0.13 + (t > 0.85 ? (t - 0.85) * 0.6 : 0);
      pts.push(new THREE.Vector2(r, t * 0.5));
    }
    const jug = m(new THREE.LatheGeometry(pts, 20), glaze('#ffffff', { map: figurePaint('feathers') }), 0, 0, 0);
    body.add(jug);
    const water = m(new THREE.CylinderGeometry(0.15, 0.12, 0.3, 18), new THREE.MeshLambertMaterial({ color: '#4f8fd8', transparent: true, opacity: 0.85 }), 0, 0.16, 0);
    water.visible = false;
    body.add(water);
    const handle = m(new THREE.TorusGeometry(0.08, 0.02, 6, 12, Math.PI), glaze('#ffffff'), -0.16, 0.32, 0);
    handle.rotation.z = Math.PI / 2;
    body.add(handle);
    parts.water = water;
    height = 0.52;
  } else if (look === 'key') {
    const b = brass();
    body.add(m(new THREE.TorusGeometry(0.08, 0.025, 8, 16), b, -0.1, 0.12, 0));
    body.add(m(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), b, 0.08, 0.12, 0)).rotation.z = Math.PI / 2;
    body.add(m(new THREE.BoxGeometry(0.04, 0.08, 0.03), b, 0.2, 0.08, 0));
    height = 0.25;
    width = 0.4;
  } else if (look === 'bread') {
    const basket = m(new THREE.CylinderGeometry(0.22, 0.17, 0.16, 16), bisque('#c49a5e'), 0, 0.08, 0);
    body.add(basket);
    for (let k = 0; k < 4; k++) {
      const loaf = m(new THREE.CapsuleGeometry(0.05, 0.12, 4, 8), bisque('#d9a35e'), -0.09 + k * 0.06, 0.2, -0.05 + (k % 2) * 0.08);
      loaf.rotation.z = 0.6 - k * 0.3;
      body.add(loaf);
    }
    height = 0.3;
  } else if (look === 'lemons') {
    body.add(m(new THREE.BoxGeometry(0.4, 0.2, 0.32), glaze('#ffffff', { map: figurePaint('crate') }), 0, 0.1, 0));
    for (let k = 0; k < 5; k++) {
      const l = m(sph(0.06, 10, 8), glaze(PAL.lemon), -0.14 + k * 0.07, 0.23, (k % 2) * 0.06 - 0.03);
      l.scale.set(1.2, 1, 1);
      body.add(l);
    }
    height = 0.32;
  } else {
    // crate / box / parcel / jar: a cobalt-trimmed crate, sized by weight
    const s = 0.24 + Math.min(w, 5) * 0.035;
    const box = m(new THREE.BoxGeometry(s, s, s * 0.9), glaze('#ffffff', { map: figurePaint('crate'), gloss: 0.4 }), 0, s / 2, 0);
    body.add(box);
    if (look === 'parcel') {
      body.add(m(new THREE.BoxGeometry(s + 0.01, 0.025, 0.03), bisque('#a07a4a'), 0, s / 2, s * 0.45));
      body.add(m(new THREE.BoxGeometry(0.025, s + 0.01, 0.03), bisque('#a07a4a'), 0, s / 2, s * 0.45));
    }
    height = s;
    width = s + 0.05;
  }
  return { group, body, head: null, eyes: [], parts, height, width };
}

const BUILDERS = {
  whit: () => wren(),
  gran: () => wren({ gran: true }),
  tare: cat,
  hearsay: () => gull('hearsay'),
  rumour: () => gull('rumour'),
  bartolo: seal,
  brioche: pig,
  nanette: goat,
};

export function buildEntity(E) {
  const look = E.look || E.id;
  const f = BUILDERS[look] || BUILDERS[E.id];
  const fig = f ? f() : cargoMesh(cargoLook(E), E.w);
  const keep = new Set([fig.head, ...fig.eyes, ...Object.values(fig.parts)].filter(Boolean));
  mergeStatic(fig.body, keep);
  if (fig.head) mergeStatic(fig.head, new Set(fig.eyes));
  fig.body.scale.setScalar(1);
  fig.group.children[0].scale.setScalar(1);
  const inner = fig.group.children[0];
  inner.scale.setScalar(FIG_SCALE);
  fig.height *= FIG_SCALE;
  fig.width *= FIG_SCALE;
  // only the big masses cast shadows (draw calls matter on phones)
  fig.group.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.computeBoundingSphere();
    o.castShadow = o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) > 0.12;
  });
  fig.group.userData.entity = E.id;
  fig.blinkAt = 1 + Math.random() * 3;
  fig.seed = Math.random() * 10;
  return fig;
}

function cargoLook(E) {
  const id = E.id.replace(/\d+$/, '');
  if (E.kind === 'jug') return 'jug';
  if (['sack', 'flour'].includes(id)) return 'sack';
  if (['anchor', 'pot', 'key', 'bread', 'lemons'].includes(id)) return id;
  if (id === 'parcel') return 'parcel';
  return 'crate';
}

// Idle life: breathing, blinking, a glance toward the camera now and then.
export function animateIdle(fig, t, dt, mood = {}) {
  const k = fig.seed;
  const breath = Math.sin(t * 2.2 + k) * 0.025;
  const S = fig.baseScale ?? (fig.baseScale = fig.body.scale.x);
  fig.body.scale.set(S * (1 - breath * 0.4), S * (1 + breath), S * (1 - breath * 0.4));
  if (fig.eyes.length) {
    fig.blinkAt -= dt;
    let s = 1;
    if (fig.blinkAt < 0.12) s = Math.max(0.1, Math.abs(fig.blinkAt - 0.06) / 0.06);
    if (fig.blinkAt < 0) fig.blinkAt = 2 + Math.random() * 4;
    for (const e of fig.eyes) e.scale.y = (e.userData.baseY ?? (e.userData.baseY = e.scale.y)) * s;
  }
  if (fig.head) {
    const talk = mood.talking ? Math.sin(t * 18) * 0.05 : 0;
    fig.head.rotation.z = Math.sin(t * 0.7 + k) * 0.06 + talk;
  }
  if (fig.parts.tail) fig.parts.tail.rotation.y = Math.sin(t * 1.3 + k) * 0.15;
}
