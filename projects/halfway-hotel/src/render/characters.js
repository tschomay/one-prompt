// The cast, built from primitives in the ink material. Each figure = body mesh + head group
// (with separate eyes so they can blink). Personality lives in the idle animation.
import * as THREE from 'three';
import { Builder } from './builder.js';
import { inked, glowMaterial } from './ink.js';

const EYE = '#14162b';
const eyeMat = glowMaterial(EYE);
const shineMat = glowMaterial('#ffffff');

function eyes(head, pts, r = 0.045) {
  const g = new THREE.Group();
  for (const p of pts) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), eyeMat);
    e.position.set(...p);
    const s = new THREE.Mesh(new THREE.SphereGeometry(r * 0.35, 6, 4), shineMat);
    s.position.set(p[0] + r * 0.35, p[1] + r * 0.4, p[2] + r * 0.7);
    g.add(e, s);
  }
  head.add(g);
  return g;
}

const SPECS = {
  ermine: { h: 0.95, build(b, hb) {
    b.capsule(0.2, 0.42, '#f7f4ee', [0, 0.45, 0], [0.1, 0, 0]);
    b.box(0.34, 0.3, 0.05, '#c8402f', [0, 0.48, 0.17]); // porter's waistcoat
    for (const y of [0.4, 0.5, 0.6]) b.sphere(0.022, '#d6a44a', [0, y, 0.2]);
    b.capsule(0.07, 0.5, '#f7f4ee', [0, 0.25, -0.32], [-1.0, 0, 0]);
    b.sphere(0.09, '#14162b', [0, 0.05, -0.55]); // black tail tip
    b.box(0.2, 0.26, 0.05, '#2a2f55', [0.2, 0.45, 0.12], [0, -0.4, 0.1]); // the ledger
    hb.sphere(0.19, '#f7f4ee', [0, 0, 0], [1, 0.92, 1.05]);
    hb.cone(0.1, 0.18, '#f7f4ee', [0, -0.03, 0.2], [Math.PI / 2, 0, 0]);
    hb.sphere(0.035, '#14162b', [0, -0.03, 0.3]);
    for (const s of [-1, 1]) hb.sphere(0.065, '#f7f4ee', [s * 0.13, 0.14, -0.02], [1, 1, 0.5]);
    hb.cyl(0.12, 0.12, 0.1, '#c8402f', [0.03, 0.2, 0], [0, 0, -0.15]); // pillbox cap
    hb.cyl(0.125, 0.125, 0.025, '#d6a44a', [0.03, 0.16, 0.0], [0, 0, -0.15]);
  }, head: [0, 0.86, 0.04], eyes: [[-0.075, 0.03, 0.15], [0.075, 0.03, 0.15]] },

  hopwood: { h: 1.15, build(b, hb) {
    b.capsule(0.24, 0.42, '#b7a48b', [0, 0.47, 0]);
    b.capsule(0.255, 0.28, '#7d6b9e', [0, 0.55, 0]); // cardigan
    b.sphere(0.08, '#f4efe6', [0, 0.25, -0.26]);
    b.torus(0.06, 0.015, '#d6a44a', [0.22, 0.38, 0.08], [0, 1.2, 0]); // key ring
    hb.sphere(0.2, '#b7a48b', [0, 0, 0], [1, 0.95, 1.05]);
    hb.sphere(0.09, '#e8dcc6', [0, -0.07, 0.15], [1.1, 0.8, 0.9]);
    hb.sphere(0.03, '#c87a7a', [0, -0.02, 0.23]);
    for (const s of [-1, 1]) {
      hb.capsule(0.055, 0.42, '#b7a48b', [s * 0.09, 0.34, -0.03], [0, 0, s * -0.15]);
      hb.capsule(0.03, 0.34, '#e0b8b0', [s * 0.09, 0.35, 0.0], [0, 0, s * -0.15]);
      hb.torus(0.05, 0.01, '#d6a44a', [s * 0.075, 0.03, 0.18], [0, 0, 0]); // spectacles
    }
  }, head: [0, 0.95, 0.02], eyes: [[-0.075, 0.03, 0.16], [0.075, 0.03, 0.16]] },

  vesper: { h: 1.1, build(b, hb) {
    b.capsule(0.21, 0.45, '#d9733a', [0, 0.47, 0]);
    b.sphere(0.15, '#f4efe6', [0, 0.55, 0.11], [1, 1.3, 0.6]);
    b.capsule(0.11, 0.55, '#d9733a', [0.0, 0.3, -0.36], [-1.2, 0, 0.3], [1, 1, 1]);
    b.sphere(0.1, '#f4efe6', [0.08, 0.15, -0.6]);
    b.torus(0.17, 0.05, '#2f7a5f', [0, 0.78, 0], [Math.PI / 2, 0, 0]); // silk scarf
    b.box(0.08, 0.4, 0.04, '#2f7a5f', [0.12, 0.6, 0.18], [0, 0, 0.3]);
    b.cyl(0.015, 0.015, 0.3, '#14162b', [-0.24, 0.55, 0.1], [0.3, 0, 0.6]); // pen
    hb.sphere(0.19, '#d9733a', [0, 0, 0], [1, 0.9, 1]);
    hb.cone(0.11, 0.26, '#d9733a', [0, -0.05, 0.22], [Math.PI / 2, 0, 0]);
    hb.sphere(0.035, '#14162b', [0, -0.05, 0.35]);
    hb.sphere(0.1, '#f4efe6', [0, -0.09, 0.1], [1.3, 0.6, 1]);
    for (const s of [-1, 1]) hb.cone(0.08, 0.2, '#d9733a', [s * 0.12, 0.2, -0.02], [0, 0, s * -0.3]);
    for (const s of [-1, 1]) hb.cone(0.045, 0.12, '#14162b', [s * 0.135, 0.26, -0.0], [0, 0, s * -0.3]);
  }, head: [0, 0.92, 0.03], eyes: [[-0.08, 0.04, 0.15], [0.08, 0.04, 0.15]] },

  quill: { h: 1.05, build(b, hb) {
    b.sphere(0.24, '#23243a', [0, 0.5, 0], [1, 1.25, 0.95]);
    b.box(0.3, 0.32, 0.08, '#8a6040', [0, 0.5, 0.17]); // waistcoat
    b.cyl(0.006, 0.006, 0.2, '#d6a44a', [0.06, 0.55, 0.22], [0, 0, 1.3]); // watch chain
    for (const s of [-1, 1]) b.sphere(0.12, '#23243a', [s * 0.22, 0.5, -0.02], [0.5, 1.4, 0.9]);
    b.cone(0.16, 0.3, '#23243a', [0, 0.25, -0.25], [-2.3, 0, 0], 4);
    for (const s of [-1, 1]) b.cyl(0.02, 0.02, 0.25, '#d6a44a', [s * 0.08, 0.12, 0.02]);
    hb.sphere(0.17, '#23243a', [0, 0, 0]);
    hb.cone(0.06, 0.26, '#9aa0b8', [0, -0.03, 0.24], [Math.PI / 2, 0, 0], 6);
    hb.torus(0.055, 0.012, '#d6a44a', [0.07, 0.03, 0.15], [0, 0, 0]); // monocle
    hb.cone(0.04, 0.14, '#23243a', [0, 0.18, -0.03], [-0.3, 0, 0], 4);
  }, head: [0, 0.92, 0.02], eyes: [[-0.07, 0.03, 0.13], [0.07, 0.03, 0.13]] },

  brock: { h: 1.0, build(b, hb) {
    b.sphere(0.28, '#7b7f8e', [0, 0.42, 0], [1, 1.05, 0.95]);
    b.box(0.38, 0.32, 0.06, '#2b2f3a', [0, 0.45, 0.21]); // suit front
    b.box(0.06, 0.18, 0.02, '#c8402f', [0, 0.5, 0.25]); // tie
    b.box(0.34, 0.25, 0.1, '#5e3d24', [-0.3, 0.25, 0.06]); // briefcase
    b.box(0.1, 0.04, 0.03, '#d6a44a', [-0.3, 0.39, 0.06]);
    hb.sphere(0.2, '#e8e4dc', [0, 0, 0], [1, 0.9, 1.1]);
    for (const s of [-1, 1]) hb.box(0.08, 0.1, 0.34, '#14162b', [s * 0.09, 0.06, 0.03], [0, 0, s * 0.12]);
    hb.sphere(0.05, '#14162b', [0, -0.06, 0.22]);
    for (const s of [-1, 1]) hb.sphere(0.05, '#14162b', [s * 0.15, 0.13, -0.03]);
    hb.cyl(0.13, 0.13, 0.13, '#14162b', [0, 0.2, -0.02]); // bowler
    hb.cyl(0.21, 0.21, 0.02, '#14162b', [0, 0.14, -0.02]);
  }, head: [0, 0.78, 0.05], eyes: [[-0.075, 0.02, 0.17], [0.075, 0.02, 0.17]] },

  brunhilde: { h: 1.3, build(b, hb) {
    b.capsule(0.3, 0.45, '#f4efe6', [0, 0.55, 0]);
    b.sphere(0.22, '#9a5a2f', [0.08, 0.7, -0.1], [1.2, 1, 1]);
    b.cyl(0.12, 0.12, 0.2, '#c8402f', [0, 0.82, 0.27], [0, 0, Math.PI / 2]); // cocoa barrel
    b.cyl(0.125, 0.125, 0.03, '#d6a44a', [0.06, 0.82, 0.27], [0, 0, Math.PI / 2]);
    b.cyl(0.125, 0.125, 0.03, '#d6a44a', [-0.06, 0.82, 0.27], [0, 0, Math.PI / 2]);
    b.capsule(0.06, 0.3, '#9a5a2f', [0, 0.45, -0.35], [-1.0, 0, 0]);
    hb.sphere(0.25, '#f4efe6', [0, 0, 0], [1, 0.95, 1]);
    hb.sphere(0.14, '#9a5a2f', [0.0, 0.12, -0.02], [1.6, 0.8, 1.2]);
    hb.sphere(0.13, '#f4efe6', [0, -0.09, 0.18], [1.1, 0.8, 1]);
    hb.sphere(0.05, '#14162b', [0, -0.04, 0.3]);
    for (const s of [-1, 1]) hb.capsule(0.07, 0.18, '#9a5a2f', [s * 0.24, -0.06, 0], [0, 0, s * 0.25]);
    hb.box(0.36, 0.08, 0.06, '#3a8fb0', [0, 0.2, 0.15], [-0.3, 0, 0]); // ski goggles
  }, head: [0, 1.06, 0.04], eyes: [[-0.09, 0.05, 0.19], [0.09, 0.05, 0.19]] },

  tobias: { h: 0.95, build(b, hb) {
    b.sphere(0.27, '#8a6a4a', [0, 0.38, 0], [1, 1.1, 0.95]);
    b.sphere(0.17, '#c9a77f', [0, 0.38, 0.12], [1, 1.2, 0.6]);
    b.capsule(0.06, 0.12, '#6b4f36', [0, 0.18, -0.28], [-1.2, 0, 0]);
    hb.sphere(0.19, '#8a6a4a', [0, 0, 0], [1.1, 0.92, 1]);
    hb.sphere(0.09, '#c9a77f', [0, -0.06, 0.15], [1.2, 0.8, 1]);
    hb.sphere(0.03, '#14162b', [0, -0.02, 0.24]);
    for (const s of [-1, 1]) hb.sphere(0.045, '#6b4f36', [s * 0.15, 0.12, 0]);
    hb.cone(0.17, 0.42, '#46689f', [0.05, 0.24, -0.04], [0.5, 0, -0.6]); // nightcap
    hb.sphere(0.05, '#f4efe6', [0.22, 0.38, -0.12]);
    hb.torus(0.17, 0.035, '#f4efe6', [0, 0.11, -0.01], [Math.PI / 2 + 0.1, 0, 0]);
  }, head: [0, 0.75, 0.04], eyes: [[-0.07, 0.03, 0.16], [0.07, 0.03, 0.16]] },
};

export const PERSONALITY = {
  ermine: { bob: 1.0, tilt: 0.12, speed: 1.2 },
  hopwood: { bob: 0.6, tilt: 0.08, speed: 0.9 },
  vesper: { bob: 0.8, tilt: 0.22, speed: 0.8 },
  quill: { bob: 0.5, tilt: 0.3, speed: 2.4, jerky: true },
  brock: { bob: 0.7, tilt: 0.06, speed: 1.6, fidget: true },
  brunhilde: { bob: 1.4, tilt: 0.1, speed: 1.1, wag: true },
  tobias: { bob: 0.4, tilt: 0.2, speed: 0.4, sleepy: true },
};

export function makeCharacter(id) {
  const spec = SPECS[id];
  const b = new Builder(), hb = new Builder();
  spec.build(b, hb);
  const root = new THREE.Group();
  const body = inked(b.geometry(), { outline: 0.022 });
  const head = new THREE.Group();
  head.add(inked(hb.geometry(), { outline: 0.02 }));
  head.position.set(...spec.head);
  const eyeGroup = eyes(head, spec.eyes);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.32, 20), new THREE.MeshBasicMaterial({ color: '#14162b', transparent: true, opacity: 0.35, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.01;
  const rig = new THREE.Group();
  rig.add(body, head);
  root.add(shadow, rig);
  root.userData = { id, rig, head, eyeGroup, spec, p: PERSONALITY[id], blinkAt: 1 + Math.random() * 3, talk: 0, hop: null, seed: Math.random() * 10 };
  return root;
}

// Per-frame idle/talk/hop animation.
export function animateCharacter(ch, t, dt, reduced) {
  const u = ch.userData, p = u.p;
  const k = reduced ? 0.3 : 1;
  const tt = t * p.speed + u.seed;
  u.rig.position.y = Math.abs(Math.sin(tt * 2)) * 0.02 * p.bob * k;
  u.rig.scale.y = 1 + Math.sin(tt * 1.6) * 0.015 * k;
  let tilt = Math.sin(tt * 0.7) * p.tilt * k;
  if (p.jerky) tilt = Math.round(Math.sin(tt * 0.9) * 3) / 3 * p.tilt * k;
  if (p.sleepy) { tilt += 0.25; u.head.position.y = u.spec.head[1] - 0.03 + Math.sin(tt) * 0.02 * k; }
  u.head.rotation.z = tilt;
  u.head.rotation.y = Math.sin(tt * 0.5) * 0.3 * k;
  if (p.fidget) u.rig.position.x = Math.sin(tt * 3) * 0.02 * k;
  if (p.wag) u.rig.rotation.z = Math.sin(tt * 5) * 0.03 * k;
  // talking: quick nods
  if (u.talk > 0) { u.talk -= dt; u.head.rotation.x = -Math.abs(Math.sin(t * 14)) * 0.12 * k; } else u.head.rotation.x *= 0.9;
  // blink (sleepy Tobias keeps them half closed)
  u.blinkAt -= dt;
  let ey = p.sleepy ? 0.35 : 1;
  if (u.blinkAt < 0) { ey = 0.1; if (u.blinkAt < -0.12) u.blinkAt = 2 + Math.random() * 3; }
  u.eyeGroup.scale.y = ey;
  // hop along a path
  if (u.hop) {
    const h = u.hop; h.t += dt / h.dur;
    const s = Math.min(h.t, 1), e = s < 0.5 ? 2 * s * s : 1 - Math.pow(-2 * s + 2, 2) / 2;
    ch.position.lerpVectors(h.from, h.to, e);
    ch.position.y += Math.sin(s * Math.PI) * h.height;
    if (s >= 1) { u.hop = null; h.done && h.done(); }
  }
}

export function hopTo(ch, to, { dur = 0.55, height = 0.6, done } = {}) {
  ch.userData.hop = { from: ch.position.clone(), to: to.clone(), t: 0, dur, height, done };
}
