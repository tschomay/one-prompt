// Small evidence props and the six goal objects, all built in code.
import * as THREE from 'three';
import { Builder } from './builder.js';
import { inked } from './ink.js';
import { ROOM } from '../logic/rules.js';
import { W, H } from './hotel.js';

const PAPER = '#f4efe6', INK = '#1b1f3b', BRASS = '#d6a44a', RED = '#c8402f';
const PROPS = {
  feather: (b) => { b.capsule(0.03, 0.32, INK, [0, 0.05, 0], [0, 0, 1.4], [1, 1, 0.3]); b.cyl(0.006, 0.006, 0.4, '#9aa0b8', [0, 0.06, 0], [0, 0, 1.4]); },
  chocolate: (b) => { b.box(0.16, 0.05, 0.12, '#5e3424', [0, 0.03, 0]); b.box(0.17, 0.02, 0.04, BRASS, [0, 0.06, 0]); },
  sign: (b) => { b.box(0.36, 0.22, 0.03, PAPER, [0, 0.25, 0], [-0.2, 0, 0]); b.box(0.04, 0.2, 0.08, '#5e3d24', [0, 0.08, -0.05]); b.box(0.26, 0.03, 0.035, INK, [0, 0.27, 0.005], [-0.2, 0, 0]); },
  note: (b) => { b.box(0.24, 0.01, 0.3, PAPER, [0, 0.01, 0], [0, 0.3, 0]); for (let i = 0; i < 3; i++) b.box(0.16, 0.012, 0.015, INK, [0, 0.015, -0.08 + i * 0.07], [0, 0.3, 0]); },
  page: (b) => { b.box(0.26, 0.01, 0.34, '#ece2c8', [0, 0.01, 0], [0, -0.4, 0.05]); for (let i = 0; i < 4; i++) b.box(0.18, 0.012, 0.012, '#4b4f6b', [0, 0.017, -0.1 + i * 0.06], [0, -0.4, 0]); },
  key: (b) => { b.torus(0.06, 0.018, BRASS, [0, 0.03, -0.1], [Math.PI / 2, 0, 0]); b.box(0.03, 0.03, 0.22, BRASS, [0, 0.03, 0.05]); b.box(0.06, 0.03, 0.03, BRASS, [0.03, 0.03, 0.14]); },
  sock: (b) => { b.capsule(0.06, 0.18, '#46689f', [0, 0.06, 0], [Math.PI / 2, 0, 0]); b.capsule(0.06, 0.08, '#46689f', [0, 0.06, 0.14], [0, 0, Math.PI / 2]); b.box(0.13, 0.04, 0.05, PAPER, [0, 0.07, -0.13]); },
  cup: (b) => { b.cyl(0.08, 0.065, 0.14, RED, [0, 0.07, 0]); b.cyl(0.07, 0.07, 0.01, '#5e3424', [0, 0.14, 0]); b.torus(0.04, 0.012, RED, [0.09, 0.08, 0], [0, 0, 0]); },
  coin: (b) => { for (let i = 0; i < 4; i++) b.cyl(0.06, 0.06, 0.02, BRASS, [i * 0.02, 0.012 + i * 0.022, 0]); b.cyl(0.06, 0.06, 0.02, BRASS, [0.16, 0.012, 0.05]); },
  dust: (b) => { for (let i = 0; i < 7; i++) b.sphere(0.03 + (i % 3) * 0.01, '#bfb6a6', [Math.sin(i * 2.4) * 0.15, 0.02, Math.cos(i * 2.4) * 0.12], [1, 0.4, 1]); b.box(0.2, 0.01, 0.06, PAPER, [0, 0.01, 0]); },
  drip: (b) => { for (let i = 0; i < 3; i++) b.sphere(0.05, '#9fc3e6', [i * 0.12 - 0.12, 0.015, i * 0.06], [1, 0.25, 1.3]); b.cone(0.03, 0.08, '#9fc3e6', [0.12, 0.08, 0.12], [Math.PI, 0, 0]); },
  ash: (b) => { b.box(0.34, 0.015, 0.16, '#2f7a5f', [0, 0.01, 0], [0, 0.4, 0]); for (let i = 0; i < 5; i++) b.sphere(0.02, '#55565f', [i * 0.05 - 0.1, 0.025, 0.02], [1, 0.4, 1]); },
  boots: (b) => { for (const s of [-1, 1]) { b.box(0.11, 0.18, 0.12, '#2b2b35', [s * 0.08, 0.09, 0]); b.box(0.11, 0.06, 0.24, '#2b2b35', [s * 0.08, 0.03, 0.06]); } },
  papers: (b) => { b.box(0.36, 0.22, 0.1, '#5e3d24', [0, 0.11, 0]); b.box(0.3, 0.01, 0.36, PAPER, [0.05, 0.23, 0.12], [0.2, 0.1, 0]); b.box(0.2, 0.012, 0.02, RED, [0.05, 0.24, 0.1], [0.2, 0.1, 0]); },
  coatstand: (b) => { b.cyl(0.02, 0.02, 0.5, '#5e3d24', [0, 0.25, 0]); b.sphere(0.06, '#9a5a2f', [0, 0.5, 0]); for (const a of [0, 2, 4]) b.cyl(0.01, 0.01, 0.12, '#5e3d24', [Math.sin(a) * 0.05, 0.42, Math.cos(a) * 0.05], [Math.cos(a), 0, -Math.sin(a)]); },
  ledgerbook: (b) => { b.box(0.26, 0.05, 0.34, '#2a2f55', [0, 0.025, 0]); b.box(0.24, 0.03, 0.32, PAPER, [0.008, 0.055, 0]); for (let i = 0; i < 5; i++) b.sphere(0.02, ['#d6a44a', RED, INK][i % 3], [-0.06 + i * 0.03, 0.08, 0.05], [1, 0.4, 1]); },
  zzz: (b) => { b.box(0.3, 0.06, 0.2, '#cfd8ea', [0, 0.03, 0]); b.sphere(0.07, PAPER, [0, 0.08, -0.05], [1.5, 0.6, 1]); },
  pipe: (b) => { b.cyl(0.05, 0.05, 0.6, '#8a7a6a', [0, 0.3, 0]); b.torus(0.06, 0.015, BRASS, [0, 0.45, 0], [Math.PI / 2, 0, 0]); b.box(0.08, 0.08, 0.04, RED, [0.06, 0.32, 0.04]); },
  blanket: (b) => { b.box(0.42, 0.06, 0.32, '#c8402f', [0, 0.03, 0]); for (let i = 0; i < 3; i++) b.box(0.42, 0.065, 0.03, '#f4efe6', [0, 0.031, -0.1 + i * 0.1]); b.cyl(0.008, 0.008, 0.4, INK, [0.2, 0.2, -0.1], [0, 0, 0.8]); },
  crumbs: (b) => { for (let i = 0; i < 8; i++) b.box(0.03, 0.02, 0.03, '#d6a44a', [Math.sin(i * 1.7) * 0.16, 0.01, i * 0.04 - 0.14]); b.box(0.14, 0.04, 0.1, '#e8c890', [0.1, 0.02, 0.08]); },
  stamp: (b) => { b.box(0.22, 0.04, 0.15, '#2a2f55', [0, 0.02, 0]); b.box(0.18, 0.01, 0.11, '#5a2a4a', [0, 0.045, 0]); b.cyl(0.03, 0.04, 0.12, '#5e3d24', [0.18, 0.06, 0]); b.sphere(0.04, '#5e3d24', [0.18, 0.14, 0]); },
  lantern: (b) => { b.box(0.16, 0.02, 0.16, INK, [0, 0.01, 0]); b.box(0.14, 0.2, 0.14, '#ffd890', [0, 0.12, 0]); b.box(0.16, 0.02, 0.16, INK, [0, 0.23, 0]); b.torus(0.05, 0.01, INK, [0, 0.27, 0], [0, 0, 0]); },
};

export function makeProp(kind, scale = 1.25) {
  const b = new Builder();
  PROPS[kind](b);
  const g = inked(b.geometry(), { outline: 0.012 });
  g.scale.setScalar(scale);
  return g;
}

// The goal objects, a little bigger: the story's things.
const GOALS = {
  cake: (b) => { b.cyl(0.24, 0.26, 0.04, PAPER, [0, 0.02, 0]); b.cyl(0.2, 0.2, 0.18, '#f0c8d0', [0, 0.13, 0], [0, 0, 0], 16); b.box(0.2, 0.17, 0.2, '#f0c8d0', [0, 0.13, 0], [0, 0.785, 0]); b.sphere(0.04, RED, [0.06, 0.26, 0.03]); b.cyl(0.21, 0.21, 0.03, '#fff', [0, 0.23, 0], [0, 0, 0], 16); },
  lens: (b) => { b.torus(0.17, 0.035, BRASS, [0, 0.2, 0], [0, 0, 0]); b.cyl(0.16, 0.16, 0.02, '#cfe6f5', [0, 0.2, 0], [Math.PI / 2, 0, 0], 20); b.box(0.05, 0.2, 0.05, BRASS, [0, 0.03, 0]); },
  bell: (b) => { b.cyl(0.18, 0.18, 0.03, '#5e3d24', [0, 0.015, 0], [0, 0, 0], 16); b.sphere(0.15, BRASS, [0, 0.03, 0], [1, 0.8, 1], 16); b.cyl(0.015, 0.015, 0.06, BRASS, [0, 0.16, 0]); b.sphere(0.025, BRASS, [0, 0.2, 0]); },
  fuse: (b) => { b.box(0.36, 0.44, 0.14, '#3a3f4a', [0, 0.22, 0]); b.box(0.06, 0.16, 0.04, RED, [0, 0.24, 0.08]); b.box(0.3, 0.04, 0.02, '#d6a44a', [0, 0.4, 0.075]); },
  key: (b) => { b.torus(0.09, 0.025, BRASS, [0, 0.12, 0], [0, 0, 0]); b.box(0.04, 0.32, 0.04, BRASS, [0, -0.08, 0]); b.box(0.1, 0.04, 0.04, BRASS, [0.05, -0.2, 0]); b.box(0.07, 0.04, 0.04, BRASS, [0.035, -0.12, 0]); },
  guestbook: (b) => { b.box(0.46, 0.08, 0.34, '#7a2f2f', [0, 0.04, 0]); b.box(0.44, 0.06, 0.32, PAPER, [0.01, 0.08, 0]); b.box(0.04, 0.09, 0.34, BRASS, [-0.21, 0.045, 0]); },
};
export function makeGoal(id) {
  const b = new Builder();
  GOALS[id](b);
  return inked(b.geometry(), { outline: 0.016 });
}

// Where evidence sits in a room: two spots per room, clear of the furniture.
const SPOTS = {
  lodge: [[-0.35, 0.95], [0.6, 0.95]], lobby: [[-1.05, 0.95], [0.05, 0.95]], kitchen: [[-0.35, 0.95], [0.75, 1.0]],
  library: [[-0.85, 0.95], [0.1, 1.0]], music: [[0.05, 0.95], [1.0, 0.85]], blue: [[0.25, 0.95], [-1.05, 0.95]],
  observatory: [[0.6, 0.95], [-1.0, 0.9]], suite: [[0.25, 1.0], [-1.1, 0.95]], attic: [[-0.2, 1.0], [0.85, 0.95]],
};
export function evidenceSpot(roomId, k) {
  const r = ROOM[roomId], [dx, z] = SPOTS[roomId][k % 2];
  return new THREE.Vector3((r.col - 1) * W + dx, r.floor * H + 0.19, z);
}
export function goalSpot(roomId) {
  const r = ROOM[roomId];
  return new THREE.Vector3((r.col - 1) * W - 0.55, r.floor * H + 0.2, 0.75);
}
