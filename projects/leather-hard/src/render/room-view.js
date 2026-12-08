import * as THREE from 'three';
import { clayMaterial, makeClay, glazeMaterial } from './clay.js';
import { parseMap } from '../logic/grid.js';
import { hotPhase, BASE } from '../logic/sim.js';

// The room as clay (docs/adr/0002-claymation-look.md). Floors and shelves are instanced slabs. Every
// actor is a posed clay figure, and every telegraph has a visible twin: a ring on the ground, an aim
// line, a sector, a lifted board. Poses move on twos: a stepped clock at 12 steps a second.

export const COLOR = Object.freeze({
  floor: '#5b4636', wall: '#6b4f3a', wood: '#c9a06a', greenware: '#f1e4cc', blush: '#e7b49a',
  bisque: '#e6dccb', slump: '#a9b59a', dish: '#e8e0d2', vase: '#d9cbb3', ash: '#8f8f86', warden: '#2a211c',
  glaze: '#6fb3a2', hot: '#ff7a3d', ember: '#ff9a4a', kiln: '#1b1310', telegraph: '#ffb070', slip: '#9fd6c4',
  dust: '#8a7f72', crack: '#4a3426', eye: '#2a211c', shelf: '#8a6a4f', bin: '#5b4636', lid: '#6b4f3a',
});

export const WALL_H = 0.9;
const STEPS = 12;
const TAU = Math.PI * 2;

// Reduced motion: the idle sways, bobs and pulses stop, and the windups stop shaking. The telegraphs stay: a windup
// still squats or leans, it just does not flicker.
let calm = false;
export function setCalm(on) {
  calm = !!on;
}
const FOV = 30;
const TAN_HALF = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const UP = new THREE.Vector3(0, 1, 0);
const DIR_TMP = new THREE.Vector3();
const LEAN_AXIS = new THREE.Vector3();
// The wheel's four pushes, in the order sim.js wheelVector uses.
const WHEEL_DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const SHADOW_R = { slump: 0.42, bisque: 0.42, rib: 0.3, dish: 0.7, vase: 0.6, ash: 0.55, warden: 0.6 };
const POT = [[0.02, 0], [0.25, 0.02], [0.36, 0.22], [0.33, 0.46], [0.18, 0.56], [0.1, 0.6]];
const VASE = [[0.02, 0], [0.22, 0.05], [0.28, 0.25], [0.2, 0.55], [0.12, 0.75], [0.16, 0.86], [0.2, 0.92]];
const BUCKET = [[0, 0], [0.22, 0], [0.3, 0.16], [0.27, 0.2], [0.2, 0.14]];

const hash = (x, z) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
// A clock that only moves on twos: 12 steps a second, so a pose holds for 1/12 s.
const stepped = (t) => Math.floor(t * STEPS) / STEPS;
// 0 and 1, alternating on each step.
const alt = (t) => Math.floor(t * STEPS) % 2;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const v2 = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));

function lerpAngle(a, b, k) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * k;
}

// Shared geometry and materials: made once on first use, never disposed.
const SHARED = new Map();
function shared(key, make) {
  let v = SHARED.get(key);
  if (v === undefined) {
    v = make();
    SHARED.set(key, v);
  }
  return v;
}

const shadowMat = () => shared('shadowMat', () => new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.26, depthWrite: false }));
const discGeo = () => shared('disc', () => new THREE.CircleGeometry(1, 28));
const ringGeo = () => shared('ring', () => new THREE.RingGeometry(0.9, 1, 40));

// Fits the whole room in view, then pans it so the room sits at `lift` on the screen (NDC, up is +1).
// On a phone the room is limited by its width, so the dialogue and the HUD keep the rest of the screen.
export function frameCamera(camera, aspect, def, { lift = 0.12 } = {}) {
  const W = def.map[0].length;
  const H = def.map.length;
  camera.fov = FOV;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  const fwd = new THREE.Vector3(0, Math.sin(THREE.MathUtils.degToRad(60)), Math.cos(THREE.MathUtils.degToRad(60)));
  const target = new THREE.Vector3(W / 2, 0.3, H / 2);
  const centre = new THREE.Vector3(W / 2, 0.4, H / 2);
  const corners = [];
  for (const x of [0, W]) for (const z of [0, H]) for (const y of [0, WALL_H]) corners.push(new THREE.Vector3(x, y, z));
  const place = (d) => {
    camera.position.copy(target).addScaledVector(fwd, d);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const up = UP.clone().applyQuaternion(camera.quaternion);
    for (let i = 0; i < 2; i++) {
      const c = centre.clone().project(camera);
      camera.position.addScaledVector(up, -(lift - c.y) * d * TAN_HALF);
      camera.updateMatrixWorld();
    }
  };
  const fits = (d) => {
    place(d);
    return corners.every((c) => {
      const p = c.clone().project(camera);
      return Math.abs(p.x) <= 0.9 && Math.abs(p.y) <= 0.82;
    });
  };
  let lo = 3;
  let hi = 120;
  for (let i = 0; i < 44; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) hi = mid;
    else lo = mid;
  }
  place(hi);
  return camera;
}

// The ground point (y = 0) under a point of the canvas, in normalised device coordinates. Null on a miss.
export function screenToGround(camera, ndcX, ndcY) {
  const near = new THREE.Vector3(ndcX, ndcY, -1).unproject(camera);
  const far = new THREE.Vector3(ndcX, ndcY, 1).unproject(camera);
  const dir = far.sub(near);
  if (Math.abs(dir.y) < 1e-9) return null;
  const t = -near.y / dir.y;
  if (t < 0) return null;
  return { x: near.x + dir.x * t, z: near.z + dir.z * t };
}

// A world point as a client-pixel point, for the tests and the hint markers.
export function worldToScreen(camera, x, y, z, rect) {
  const v = new THREE.Vector3(x, y, z).project(camera);
  return { x: rect.left + ((v.x + 1) / 2) * rect.width, y: rect.top + ((1 - v.y) / 2) * rect.height };
}

function pool(root, n, make) {
  return Array.from({ length: n }, () => {
    const o = make();
    o.visible = false;
    root.add(o);
    return o;
  });
}

// Sets the first items of a pool from a list, and hides the rest.
function fill(items, list, set) {
  for (let i = 0; i < items.length; i++) {
    const o = items[i];
    if (i < list.length) {
      o.visible = true;
      set(o, list[i]);
    } else {
      o.visible = false;
    }
  }
}

function aimLine(group, own) {
  const m = new THREE.Mesh(
    shared('aimBar', () => new THREE.BoxGeometry(0.1, 0.02, 1).translate(0, 0, 0.5)),
    own(new THREE.MeshBasicMaterial({ color: COLOR.telegraph, transparent: true, opacity: 0.85, depthWrite: false })),
  );
  m.position.y = 0.05;
  m.visible = false;
  group.add(m);
  return m;
}

function makeActor(e, own) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  body.rotation.order = 'YXZ';
  group.add(body);
  const shadow = new THREE.Mesh(discGeo(), shadowMat());
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  shadow.scale.setScalar(SHADOW_R[e.kind] ?? 0.4);
  const r = Math.max(0.3, e.r);
  const wet = new THREE.Mesh(ringGeo(), own(new THREE.MeshBasicMaterial({ color: COLOR.glaze, transparent: true, opacity: 0.9, depthWrite: false })));
  wet.rotation.x = -Math.PI / 2;
  wet.position.y = 0.02;
  wet.scale.setScalar(r + 0.22);
  wet.visible = false;
  const tele = new THREE.Mesh(ringGeo(), own(new THREE.MeshBasicMaterial({ color: COLOR.telegraph, transparent: true, opacity: 0.9, depthWrite: false })));
  tele.rotation.x = -Math.PI / 2;
  tele.position.y = 0.025;
  tele.scale.setScalar(r + 0.4);
  tele.visible = false;
  group.add(shadow, wet, tele);
  const rec = { e, group, body, wet, tele, parts: {}, yaw: 0, phase: null, phaseT0: 1, hp: e.hp, flinch: 0 };
  const clay = (c, bump = 0.05) => own(makeClay(c, { bump }));
  switch (e.kind) {
    case 'slump': {
      const blob = new THREE.Mesh(shared('slumpBlob', () => new THREE.SphereGeometry(0.34, 20, 14)), clay(COLOR.slump));
      blob.position.y = 0.3;
      body.add(blob);
      for (const sx of [-0.12, 0.12]) {
        const eye = new THREE.Mesh(shared('eye', () => new THREE.SphereGeometry(0.045, 10, 8)), shared('eyeClay', () => clayMaterial(COLOR.eye)));
        eye.position.set(sx, 0.36, 0.28);
        body.add(eye);
      }
      break;
    }
    case 'bisque': {
      const ball = new THREE.Mesh(shared('bisqueBall', () => new THREE.IcosahedronGeometry(0.36, 1)), clay(COLOR.bisque));
      ball.position.y = 0.34;
      body.add(ball);
      const lip = new THREE.Mesh(shared('bisqueLip', () => new THREE.TorusGeometry(0.3, 0.05, 10, 24)), clay(COLOR.bisque));
      lip.rotation.x = Math.PI / 2;
      lip.position.y = 0.6;
      body.add(lip);
      break;
    }
    case 'rib': {
      // a pivot at the rib's base, turned to its angle; a hinge that lifts the bar in the windup
      const pivot = new THREE.Group();
      const hinge = new THREE.Group();
      hinge.position.y = 0.12;
      const bar = new THREE.Mesh(
        shared('ribBar', () => new THREE.BoxGeometry(BASE.ribLen, 0.14, 0.14).translate(BASE.ribLen / 2, 0, 0)),
        shared('woodClay', () => clayMaterial(COLOR.wood)),
      );
      hinge.add(bar);
      pivot.add(hinge);
      group.add(pivot);
      const sector = new THREE.Mesh(
        own(new THREE.CircleGeometry(BASE.ribLen, 24, -(e.a0 + Math.PI / 2), Math.PI / 2)),
        own(new THREE.MeshBasicMaterial({ color: COLOR.telegraph, transparent: true, opacity: 0.4, depthWrite: false })),
      );
      sector.rotation.x = -Math.PI / 2;
      sector.position.y = 0.02;
      sector.visible = false;
      group.add(sector);
      rec.parts = { pivot, hinge, sector };
      break;
    }
    case 'dish': {
      const plate = new THREE.Mesh(shared('dishPlate', () => new THREE.CylinderGeometry(0.55, 0.4, 0.12, 28)), clay(COLOR.dish));
      plate.position.y = 0.1;
      body.add(plate);
      const rim = new THREE.Mesh(shared('dishRim', () => new THREE.TorusGeometry(0.5, 0.05, 10, 28)), clay(COLOR.dish));
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.17;
      body.add(rim);
      rec.parts.aim = aimLine(group, own);
      break;
    }
    case 'vase': {
      const vase = new THREE.Mesh(shared('vaseLathe', () => new THREE.LatheGeometry(v2(VASE), 20)), clay(COLOR.vase));
      body.add(vase);
      rec.parts.aim = aimLine(group, own);
      break;
    }
    case 'ash': {
      const torso = new THREE.Mesh(shared('ashTorso', () => new THREE.CapsuleGeometry(0.18, 0.36, 4, 12)), clay(COLOR.ash));
      torso.position.y = 0.42;
      body.add(torso);
      const head = new THREE.Mesh(shared('ashHead', () => new THREE.SphereGeometry(0.16, 14, 10)), clay(COLOR.bisque));
      head.position.y = 0.92;
      body.add(head);
      // the grading board hangs from a shoulder pivot, and lifts in her windup
      const pivot = new THREE.Group();
      pivot.position.set(0.2, 0.7, 0);
      const board = new THREE.Mesh(shared('ashBoard', () => new THREE.BoxGeometry(0.26, 0.36, 0.03).translate(0, -0.18, 0)), clay(COLOR.bisque));
      pivot.add(board);
      body.add(pivot);
      rec.parts.board = pivot;
      break;
    }
    case 'warden': {
      const pillar = new THREE.Mesh(shared('wardenPillar', () => new THREE.CylinderGeometry(0.34, 0.5, 1.6, 14)), clay(COLOR.warden));
      pillar.position.y = 0.8;
      body.add(pillar);
      const band = new THREE.Mesh(
        shared('wardenBand', () => new THREE.TorusGeometry(0.4, 0.06, 10, 22)),
        own(makeClay(COLOR.ember, { emissive: COLOR.ember, emissiveIntensity: 0.6 })),
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = 1.3;
      body.add(band);
      rec.parts.band = band;
      break;
    }
    default:
      break;
  }
  return rec;
}

// Wedge: a pinch pot with blush cheeks, eyes, a thumbprint, and cracks that show the lumps it has lost.
function makeWedge(own) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  body.rotation.order = 'YXZ';
  group.add(body);
  const shadow = new THREE.Mesh(discGeo(), shadowMat());
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  shadow.scale.setScalar(0.42);
  group.add(shadow);
  const pot = new THREE.Mesh(shared('potLathe', () => new THREE.LatheGeometry(v2(POT), 24)), own(makeClay(COLOR.greenware, { bump: 0.06 })));
  body.add(pot);
  for (const sx of [-0.2, 0.2]) {
    const cheek = new THREE.Mesh(shared('cheek', () => new THREE.SphereGeometry(0.07, 12, 10)), own(makeClay(COLOR.blush, { bump: 0.03 })));
    cheek.position.set(sx, 0.28, 0.27);
    body.add(cheek);
  }
  for (const sx of [-0.1, 0.1]) {
    const eye = new THREE.Mesh(shared('eye', () => new THREE.SphereGeometry(0.04, 10, 8)), shared('eyeClay', () => clayMaterial(COLOR.eye)));
    eye.position.set(sx, 0.4, 0.3);
    body.add(eye);
  }
  const thumb = new THREE.Mesh(shared('thumb', () => new THREE.CircleGeometry(0.09, 18)), shared('blushClay', () => clayMaterial(COLOR.blush)));
  thumb.rotation.x = -Math.PI / 2;
  thumb.position.y = 0.61;
  body.add(thumb);
  const cracks = [];
  for (let i = 0; i < 3; i++) {
    const a = 0.4 + i * 2.1;
    const c = new THREE.Mesh(shared('crackBox', () => new THREE.BoxGeometry(0.025, 0.2, 0.02)), shared('crackClay', () => clayMaterial(COLOR.crack)));
    c.position.set(Math.cos(a) * 0.3, 0.3 + i * 0.08, Math.sin(a) * 0.3);
    c.rotation.set(0.5, a, 0.3);
    c.visible = false;
    body.add(c);
    cracks.push(c);
  }
  return { group, body, cracks, face: 0 };
}

// Builds a room once: the instanced ground and shelves, the tiles, the props, the actors, Wedge, and the
// pools that hold everything that comes and goes (slips, shards, jets, lashes, puddles, lines).
export function buildRoom(def, snap) {
  const grid = parseMap(def.map);
  const gw = grid.w;
  const gh = grid.h;
  const root = new THREE.Group();
  const owned = [];
  const own = (m) => {
    owned.push(m);
    return m;
  };
  const view = {
    def, grid, W: gw, H: gh, root, owned, t: 0, lastPos: null,
    actors: new Map(), effects: [], hot: [], wheels: [], kilnMats: [], exitMat: null,
    wedge: null, pools: {}, aim: null, route: null, throwLine: null,
  };
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();

  // Floors and shelves: one instanced mesh each, so a room's ground costs two draw calls.
  const floor = new THREE.InstancedMesh(
    shared('floorSlab', () => new THREE.BoxGeometry(0.98, 0.12, 0.98).translate(0, -0.06, 0)),
    clayMaterial('#ffffff', { roughness: 0.95, bump: 0.035 }),
    grid.floors.length,
  );
  grid.floors.forEach((c, i) => {
    m4.makeTranslation(c.x + 0.5, 0, c.z + 0.5);
    floor.setMatrixAt(i, m4);
    col.set(COLOR.floor).multiplyScalar(0.9 + 0.2 * hash(c.x, c.z));
    floor.setColorAt(i, col);
  });
  floor.instanceMatrix.needsUpdate = true;
  floor.instanceColor.needsUpdate = true;
  root.add(floor);

  const walls = [];
  def.map.forEach((row, z) => [...row].forEach((ch, x) => {
    if (ch === '#') walls.push({ x, z });
  }));
  const wallMesh = new THREE.InstancedMesh(
    shared('wallSlab', () => new THREE.BoxGeometry(0.98, WALL_H, 0.98).translate(0, WALL_H / 2, 0)),
    clayMaterial('#ffffff', { roughness: 0.9, bump: 0.05 }),
    walls.length,
  );
  walls.forEach((c, i) => {
    m4.makeTranslation(c.x + 0.5, 0, c.z + 0.5);
    wallMesh.setMatrixAt(i, m4);
    col.set(COLOR.wall).multiplyScalar(0.92 + 0.16 * hash(c.z, c.x));
    wallMesh.setColorAt(i, col);
  });
  wallMesh.instanceMatrix.needsUpdate = true;
  wallMesh.instanceColor.needsUpdate = true;
  root.add(wallMesh);

  // Glaze pools: a glossy celadon skin on the floor.
  const glazeGeo = shared('glazeTile', () => new THREE.PlaneGeometry(0.94, 0.94));
  const glazeMat = shared('glazeTileMat', () => glazeMaterial(COLOR.glaze, 0.82));
  for (const { x, z } of grid.glaze) {
    const m = new THREE.Mesh(glazeGeo, glazeMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x + 0.5, 0.012, z + 0.5);
    root.add(m);
  }

  // Hot shelves: a raised plate whose glow follows the kiln cycle.
  for (const { x, z } of grid.hot) {
    const mat = own(makeClay('#6a4330', { bump: 0.04, emissive: COLOR.hot, emissiveIntensity: 0 }));
    const m = new THREE.Mesh(shared('hotSlab', () => new THREE.BoxGeometry(0.86, 0.16, 0.86)), mat);
    m.position.set(x + 0.5, 0.08, z + 0.5);
    root.add(m);
    view.hot.push({ mat, x, z });
  }

  // Wheels: a turning disc with an arrow that shows the push.
  for (const { x, z } of grid.wheels) {
    const pivot = new THREE.Group();
    pivot.position.set(x + 0.5, 0, z + 0.5);
    const disc = new THREE.Mesh(shared('wheelDisc', () => new THREE.CylinderGeometry(0.4, 0.4, 0.06, 26)), shared('wheelClay', () => clayMaterial('#7a5a3e')));
    disc.position.y = 0.04;
    const arrow = new THREE.Mesh(
      shared('arrow', () => new THREE.ConeGeometry(0.1, 0.3, 10).rotateZ(-Math.PI / 2)),
      shared('arrowClay', () => clayMaterial(COLOR.telegraph)),
    );
    arrow.position.set(0.22, 0.12, 0);
    pivot.add(disc, arrow);
    root.add(pivot);
    view.wheels.push(pivot);
  }

  // Slip buckets: a clay bucket with its slip showing.
  for (const { x, z } of grid.buckets) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(shared('bucket', () => new THREE.LatheGeometry(v2(BUCKET), 18)), own(makeClay('#8d7a64', { bump: 0.05 })));
    const slip = new THREE.Mesh(shared('bucketSlip', () => new THREE.CylinderGeometry(0.19, 0.19, 0.02, 18)), clayMaterial(COLOR.slip));
    slip.position.y = 0.13;
    g.add(body, slip);
    g.position.set(x + 0.5, 0, z + 0.5);
    root.add(g);
  }

  // Checkpoints: a bisque tile.
  for (const { x, z } of grid.checkpoints) {
    const m = new THREE.Mesh(shared('checkTile', () => new THREE.BoxGeometry(0.62, 0.03, 0.62)), clayMaterial(COLOR.bisque));
    m.position.set(x + 0.5, 0.015, z + 0.5);
    root.add(m);
  }

  // The exit: a dull plate while it is shut, a glowing one once the room is clear.
  if (grid.exit) {
    view.exitMat = own(makeClay(COLOR.bin, { emissive: COLOR.glaze, emissiveIntensity: 0 }));
    const plate = new THREE.Mesh(shared('exitPlate', () => new THREE.BoxGeometry(0.8, 0.03, 0.8)), view.exitMat);
    plate.position.set(grid.exit.x + 0.5, 0.015, grid.exit.z + 0.5);
    root.add(plate);
  }

  // Kiln mouths (the finale's goal): dark clay with an ember glow.
  def.map.forEach((row, z) => [...row].forEach((ch, x) => {
    if (ch !== 'K') return;
    const mat = own(makeClay(COLOR.kiln, { emissive: COLOR.ember, emissiveIntensity: 0.2 }));
    const m = new THREE.Mesh(shared('kilnMouth', () => new THREE.BoxGeometry(0.9, 0.2, 0.9)), mat);
    m.position.set(x + 0.5, 0.1, z + 0.5);
    root.add(m);
    view.kilnMats.push(mat);
  }));

  // Decor on the back wall and the front arch. Tile props (buckets, hot shelves, glaze, wheels, ribs) are
  // already on the map, so they are not drawn twice.
  const props = new Set(def.props ?? []);
  if (props.has('drying-rack')) {
    const rack = new THREE.Group();
    const wood = shared('woodClay', () => clayMaterial(COLOR.wood));
    for (const px of [-0.95, 0.95]) {
      const post = new THREE.Mesh(shared('rackPost', () => new THREE.BoxGeometry(0.1, 0.9, 0.1)), wood);
      post.position.set(px, WALL_H + 0.45, 0);
      rack.add(post);
    }
    for (const py of [0.3, 0.6, 0.85]) {
      const bar = new THREE.Mesh(shared('rackBar', () => new THREE.BoxGeometry(2, 0.07, 0.07)), wood);
      bar.position.set(0, WALL_H + py, 0);
      rack.add(bar);
    }
    rack.position.set(2.2, 0, 0.5);
    root.add(rack);
  }
  if (props.has('wedging-table')) {
    const slab = new THREE.Mesh(shared('slab', () => new THREE.BoxGeometry(3, 0.18, 0.9)), shared('slabClay', () => clayMaterial(COLOR.shelf)));
    slab.position.set(5.2, WALL_H + 0.09, 0.5);
    root.add(slab);
  }
  if (props.has('reclaim-bin')) {
    const box = new THREE.Mesh(shared('binBox', () => new THREE.BoxGeometry(0.9, 0.7, 0.7)), shared('binClay', () => clayMaterial(COLOR.bin)));
    box.position.set(9.1, WALL_H + 0.35, 0.5);
    const lid = new THREE.Mesh(shared('binLid', () => new THREE.BoxGeometry(0.95, 0.08, 0.75)), shared('lidClay', () => clayMaterial(COLOR.lid)));
    lid.position.set(9.1, WALL_H + 0.74, 0.5);
    root.add(box, lid);
  }
  if (props.has('kiln-door')) {
    const arch = new THREE.Mesh(
      shared('arch', () => new THREE.TorusGeometry(0.8, 0.12, 10, 24, Math.PI)),
      own(makeClay(COLOR.kiln, { emissive: COLOR.ember, emissiveIntensity: 0.25 })),
    );
    arch.position.set(gw / 2, 0, gh - 0.5);
    root.add(arch);
  }

  // Actors, Wedge, and the pools.
  for (const e of snap.enemies) {
    const rec = makeActor(e, own);
    root.add(rec.group);
    view.actors.set(e.id, rec);
  }
  view.wedge = makeWedge(own);
  root.add(view.wedge.group);

  view.pools.slips = pool(root, 6, () => new THREE.Mesh(
    shared('slipBall', () => new THREE.SphereGeometry(0.14, 12, 9)),
    own(makeClay(COLOR.slip, { roughness: 0.3, bump: 0.02 })),
  ));
  view.pools.shards = pool(root, 12, () => new THREE.Mesh(shared('shard', () => new THREE.ConeGeometry(0.07, 0.3, 6)), clayMaterial(COLOR.bisque)));
  view.pools.jets = pool(root, 6, () => {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(
      shared('jetRing', () => new THREE.RingGeometry(0.78, 0.86, 32)),
      own(new THREE.MeshBasicMaterial({ color: COLOR.telegraph, transparent: true, opacity: 0.8, depthWrite: false })),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    const flame = new THREE.Mesh(
      shared('flame', () => new THREE.CylinderGeometry(0.7, 0.8, 2.4, 14, 1, true)),
      own(new THREE.MeshBasicMaterial({ color: COLOR.ember, transparent: true, opacity: 0.85, depthWrite: false })),
    );
    flame.position.y = 1.2;
    g.add(ring, flame);
    g.userData.ring = ring;
    g.userData.flame = flame;
    return g;
  });
  view.pools.lashes = pool(root, 4, () => {
    const m = new THREE.Mesh(
      shared('lashPlane', () => new THREE.PlaneGeometry(1, 1)),
      own(new THREE.MeshBasicMaterial({ color: COLOR.telegraph, transparent: true, opacity: 0.5, depthWrite: false })),
    );
    m.rotation.x = -Math.PI / 2;
    return m;
  });
  view.pools.puddles = pool(root, 14, () => {
    const m = new THREE.Mesh(shared('puddle', () => new THREE.CircleGeometry(0.45, 20)), own(glazeMaterial(COLOR.glaze, 0.7)));
    m.rotation.x = -Math.PI / 2;
    return m;
  });
  // The hint's route is a row of dots, one on each tile it crosses, and the throw line is dots along its length.
  // (A WebGL line is one device pixel wide: too thin to read on a phone.)
  const routeMat = own(new THREE.MeshBasicMaterial({ color: '#ffe2c2', transparent: true, opacity: 0.9, depthWrite: false }));
  const throwMat = own(new THREE.MeshBasicMaterial({ color: '#c8f3e6', transparent: true, opacity: 0.95, depthWrite: false }));
  view.route = pool(root, 40, () => {
    const m = new THREE.Mesh(shared('routeDot', () => new THREE.CircleGeometry(0.1, 14)), routeMat);
    m.rotation.x = -Math.PI / 2;
    return m;
  });
  view.throwLine = pool(root, 16, () => {
    const m = new THREE.Mesh(shared('throwDot', () => new THREE.CircleGeometry(0.07, 12)), throwMat);
    m.rotation.x = -Math.PI / 2;
    return m;
  });
  view.aim = new THREE.Mesh(
    shared('slingAim', () => new THREE.BoxGeometry(0.1, 0.02, 1).translate(0, 0, 0.5)),
    own(new THREE.MeshBasicMaterial({ color: COLOR.slip, transparent: true, opacity: 0.85, depthWrite: false })),
  );
  view.aim.visible = false;
  root.add(view.aim);
  return view;
}

function addFx(view, kind, x, z, color, size = 1, life = 0.45) {
  if (view.effects.length >= 48) {
    const old = view.effects.shift();
    view.root.remove(old.m);
    old.m.material.dispose();
  }
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false });
  const m = new THREE.Mesh(
    kind === 'ring' ? shared('fxRing', () => new THREE.RingGeometry(0.85, 1, 28)) : shared('fxPuff', () => new THREE.SphereGeometry(0.3, 10, 8)),
    mat,
  );
  if (kind === 'ring') {
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.03, z);
  } else {
    m.position.set(x, 0.3, z);
  }
  view.root.add(m);
  view.effects.push({ m, t0: view.t, life, s0: 0.4 * size, s1: (kind === 'ring' ? 1.6 : 1.5) * size });
}

// Each sim event gets a visual twin: a puff, a ring, a flash. The game plays the sound twins.
export function handleEvents(view, events) {
  const last = view.lastPos ?? { x: 0, z: 0 };
  for (const ev of events) {
    const x = ev.x ?? last.x;
    const z = ev.z ?? last.z;
    switch (ev.type) {
      case 'squish':
        addFx(view, 'puff', x, z, ev.kind === 'slump' ? COLOR.slump : COLOR.bisque);
        break;
      case 'boss-hit': {
        addFx(view, 'ring', x, z, COLOR.glaze, 0.9);
        addFx(view, 'puff', x, z, COLOR.bisque, 0.8);
        const rec = view.actors.get(ev.id);
        if (rec) rec.flinch = 0.35;
        break;
      }
      case 'boss-dead':
        addFx(view, 'puff', x, z, COLOR.bisque, 1.8, 0.8);
        addFx(view, 'ring', x, z, COLOR.glaze, 1.8, 0.9);
        break;
      case 'splash':
        addFx(view, 'ring', x, z, COLOR.glaze, BASE.splashR, 0.5);
        break;
      case 'wet':
        addFx(view, 'ring', x, z, COLOR.glaze, 0.6, 0.4);
        break;
      case 'sling':
        addFx(view, 'puff', x, z, COLOR.slip, 0.45, 0.3);
        break;
      case 'dodge':
        addFx(view, 'ring', x, z, COLOR.bisque, 0.7, 0.35);
        break;
      case 'dry':
        addFx(view, 'puff', x, z, COLOR.dust, 0.5, 0.35);
        break;
      case 'hit':
        addFx(view, 'puff', x, z, COLOR.bisque, 0.9);
        break;
      case 'crack':
        addFx(view, 'puff', x, z, COLOR.greenware, 1.6, 0.8);
        break;
      case 'refill':
        addFx(view, 'ring', x, z, COLOR.slip, 0.7, 0.5);
        break;
      case 'checkpoint':
        addFx(view, 'ring', x, z, COLOR.bisque, 0.6, 0.45);
        break;
      case 'slip-regen':
        addFx(view, 'ring', last.x, last.z, COLOR.slip, 0.45, 0.35);
        break;
      case 'volley':
        addFx(view, 'puff', x, z, COLOR.vase, 0.9);
        break;
      case 'relocate':
        addFx(view, 'ring', x, z, COLOR.vase, 1.0, 0.5);
        break;
      case 'shard-break':
        addFx(view, 'puff', x, z, COLOR.bisque, 0.45, 0.3);
        break;
      case 'thud':
        addFx(view, 'ring', x, z, COLOR.dust, 1.1, 0.45);
        break;
      case 'won':
        addFx(view, 'ring', last.x, last.z, COLOR.glaze, 1.5, 0.8);
        break;
      default:
        break;
    }
  }
}

// Dots on the floor, one per point of a list, and the rest hidden.
function placeDots(dots, pts) {
  dots.forEach((m, i) => {
    const p = pts && i < pts.length ? pts[i] : null;
    m.visible = !!p;
    if (p) m.position.set(p.x, 0.06, p.z);
  });
}

// Points along the segment from a to b, every `gap` tiles: the dots of a throw line.
function along(pts, gap = 0.3) {
  if (!pts || pts.length < 2) return null;
  const [a, b] = pts;
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const out = [];
  for (let d = gap; d < len - 0.15; d += gap) out.push({ x: a.x + ((b.x - a.x) * d) / len, z: a.z + ((b.z - a.z) * d) / len });
  return out;
}

const DRIVEN = new Set(['lunge', 'charge']);


// A posed actor. `kq` is the windup's progress on twos (0 to 1), and `t` is the room's clock.
function poseActor(rec, e, p, t, kq, dt) {
  const body = rec.body;
  const phase = calm ? 0 : stepped(t);
  let want = null;
  if (DRIVEN.has(e.state) && (e.vx || e.vz)) want = Math.atan2(e.vx, e.vz);
  else if (e.kind === 'slump' || e.kind === 'bisque' || e.kind === 'ash') want = Math.atan2(p.x - e.x, p.z - e.z);
  if (want !== null) rec.yaw = lerpAngle(rec.yaw, want, 1 - Math.exp(-dt * 10));
  body.position.set(0, 0, 0);
  body.rotation.set(0, rec.yaw, 0);
  body.scale.set(1, 1, 1);
  const { parts } = rec;
  switch (e.kind) {
    case 'slump':
      if (e.state === 'windup') body.scale.set(1 + 0.3 * kq, 1 - 0.28 * kq, 1 + 0.3 * kq);
      else if (e.state === 'lunge') body.scale.set(0.82, 1.2, 1.3);
      else if (e.state === 'recover') body.scale.set(1.25, 0.8, 1.25);
      else body.scale.set(1, 1 + 0.03 * Math.sin(phase * TAU), 1);
      break;
    case 'bisque':
      if (e.state === 'windup') {
        body.position.set(calm ? 0 : alt(t) ? 0.03 : -0.03, 0.05 * kq, 0);
        body.scale.set(1, 1 - 0.05 * kq, 1);
      } else if (e.state === 'charge') {
        body.rotation.x = 0.25;
        body.scale.set(0.95, 1.05, 1.1);
      } else if (e.state === 'rest') {
        body.scale.set(1.08, 0.9, 1.08);
      } else {
        body.position.y = calm ? 0 : 0.02 * (1 + Math.sin(phase * TAU));
      }
      break;
    case 'dish':
      if (e.state === 'charge') body.rotation.x = 0.2;
      else if (e.state === 'dizzy') body.rotation.set(calm ? 0.15 : 0.15 * (alt(t) ? 1 : -1), phase * 9, 0);
      else body.rotation.y = phase * 2;
      parts.aim.visible = e.state === 'windup';
      if (parts.aim.visible) {
        parts.aim.rotation.set(0, Math.atan2(e.aimX, e.aimZ), 0);
        parts.aim.scale.set(1, 1, 4);
      }
      break;
    case 'vase':
      if (e.state === 'lean') body.quaternion.setFromAxisAngle(LEAN_AXIS.set(e.aimZ, 0, -e.aimX).normalize(), 0.38 * kq);
      else if (e.state === 'wobble') body.rotation.set(0, 0, calm || alt(t) ? 0.08 : -0.08);
      parts.aim.visible = e.state === 'lean';
      if (parts.aim.visible) {
        parts.aim.rotation.set(0, Math.atan2(e.aimX, e.aimZ), 0);
        parts.aim.scale.set(1, 1, 4);
      }
      break;
    case 'ash':
      if (e.state === 'move') body.position.y = 0.03 * Math.abs(Math.sin(phase * TAU * 1.5));
      else if (e.state === 'inspect') body.scale.set(1, 1 + 0.02 * Math.sin(phase * TAU), 1);
      parts.board.rotation.x = e.state === 'windup' ? -1.25 * kq : -0.1;
      break;
    case 'warden':
      parts.band.material.emissiveIntensity = 0.45 + 0.35 * Math.sin(phase * TAU * 0.5);
      break;
    default:
      break;
  }
  if (rec.flinch > 0) body.scale.multiplyScalar(1 + 0.12 * (rec.flinch / 0.35));
}

// A rib turns its bar to its angle. The windup lifts the bar and shows the swept arc on the floor.
function poseRib(rec, e, kq) {
  const { pivot, hinge, sector } = rec.parts;
  pivot.rotation.y = -e.angle;
  hinge.rotation.z = e.state === 'windup' ? 0.5 * (0.6 + 0.4 * kq) : e.state === 'sweep' ? 0 : 0.2;
  sector.visible = e.state === 'windup';
  if (sector.visible) sector.material.opacity = 0.25 + 0.45 * kq;
}

// One frame of the room: Wedge, the actors, the pools, the tiles that change, and the effects.
// Returns the sound cues for this frame: the audio twins of the telegraphs.
export function syncRoom(view, snap, dt, extra = {}) {
  view.t += dt;
  const t = view.t;
  const p = snap.player;
  const cues = [];

  // Wedge: faces where it walks, breathes, squashes on a dodge and on a knock, flickers in i-frames.
  const w = view.wedge;
  if (view.lastPos) {
    const dx = p.x - view.lastPos.x;
    const dz = p.z - view.lastPos.z;
    if (dx * dx + dz * dz > 1e-6) w.face = lerpAngle(w.face, Math.atan2(dx, dz), 1 - Math.exp(-dt * 14));
  }
  view.lastPos = { x: p.x, z: p.z };
  w.group.position.set(p.x, 0, p.z);
  w.body.rotation.set(0, w.face, 0);
  const idle = calm ? 1 : 1 + 0.025 * Math.sin(stepped(t) * TAU * 0.8);
  let sx = idle;
  let sy = idle;
  if (p.dodgeT > 0) {
    sx = 1.12;
    sy = 0.78;
  } else if (p.knockT > 0) {
    sx = 1.14;
    sy = 0.86;
  }
  w.body.scale.set(sx, sy, sx);
  w.group.visible = !(p.iframes > 0 && alt(t) === 0);
  const maxLumps = extra.maxLumps ?? 3;
  const lost = Math.max(0, Math.min(maxLumps, maxLumps - p.lumps));
  const shown = Math.round((lost / maxLumps) * w.cracks.length);
  w.cracks.forEach((c, i) => {
    c.visible = i < shown;
  });

  // Actors: placed on their ground point, turned, posed, with their telegraph and wet rings.
  for (const e of snap.enemies) {
    const rec = view.actors.get(e.id);
    if (!rec) continue;
    if (!e.alive) {
      rec.group.visible = false;
      continue;
    }
    rec.group.visible = true;
    rec.group.position.set(e.x, 0, e.z);
    if (rec.hp !== undefined && e.hp !== undefined && e.hp < rec.hp) rec.flinch = 0.35;
    rec.hp = e.hp;
    rec.flinch = Math.max(0, rec.flinch - dt);
    if (e.state !== rec.phase) {
      rec.phase = e.state;
      rec.phaseT0 = Math.max(e.timer, 1e-3);
      if (e.state === 'windup' || e.state === 'lean') cues.push('telegraph');
    }
    const k = clamp01(1 - e.timer / rec.phaseT0);
    const kq = Math.floor(k * STEPS) / STEPS;
    if (e.kind === 'rib') {
      poseRib(rec, e, kq);
      continue;
    }
    const winding = e.state === 'windup' || e.state === 'lean';
    rec.tele.visible = winding;
    if (winding) rec.tele.material.opacity = 0.45 + 0.4 * alt(t);
    rec.wet.visible = e.wetT > 0;
    if (rec.wet.visible) rec.wet.material.opacity = e.wetT < 0.8 ? 0.2 + 0.6 * alt(t) : 0.9;
    poseActor(rec, e, p, t, kq, dt);
  }

  // Projectiles: slips fly at Wedge's height, shards point the way they travel.
  fill(view.pools.slips, snap.projectiles.filter((pr) => pr.kind === 'slip'), (o, pr) => {
    o.position.set(pr.x, 0.3, pr.z);
  });
  fill(view.pools.shards, snap.projectiles.filter((pr) => pr.kind === 'shard'), (o, pr) => {
    o.position.set(pr.x, 0.22, pr.z);
    o.quaternion.setFromUnitVectors(UP, DIR_TMP.set(pr.vx, 0, pr.vz).normalize());
  });

  // Jets: a ring that shrinks onto the tile as the warning runs out, then a flame for the active time.
  fill(view.pools.jets, snap.jets, (g, j) => {
    g.position.set(j.x, 0, j.z);
    const { ring, flame } = g.userData;
    const warn = j.t < j.warnT;
    ring.visible = warn;
    flame.visible = !warn;
    if (warn) {
      const kk = clamp01(j.t / j.warnT);
      ring.scale.setScalar(1 + 1.0 * (1 - kk));
      ring.material.opacity = 0.35 + 0.5 * kk;
    } else {
      const kk = clamp01((j.t - j.warnT) / Math.max(0.01, j.activeT));
      flame.material.opacity = 0.85 * (1 - 0.5 * kk);
      flame.scale.set(1, 1 - 0.3 * kk, 1);
    }
  });

  // Lashes: a pale band while it is warned, then the ember band while it is live.
  fill(view.pools.lashes, snap.lashes, (m, l) => {
    const warn = l.t < l.warnT;
    m.material.color.set(warn ? COLOR.telegraph : COLOR.ember);
    m.material.opacity = warn ? 0.25 + 0.25 * alt(t) : 0.85;
    if (l.axis === 'z') {
      m.position.set(view.W / 2, 0.035, l.pos);
      m.scale.set(view.W, l.width, 1);
    } else {
      m.position.set(l.pos, 0.035, view.H / 2);
      m.scale.set(l.width, view.H, 1);
    }
  });

  fill(view.pools.puddles, snap.puddles, (m, pd) => {
    m.position.set(pd.x, 0.012, pd.z);
    m.material.opacity = Math.min(0.75, pd.life / 2);
  });

  // Tiles that change: hot shelves glow by the kiln cycle, wheels turn their arrow, the exit lights up.
  for (const h of view.hot) {
    const ph = hotPhase(h.x, h.z, snap.t);
    h.mat.emissiveIntensity = ph === 'hot' ? 0.9 : ph === 'warm' ? 0.4 : ph === 'cooling' ? 0.12 : 0;
  }
  const [wdx, wdz] = WHEEL_DIRS[Math.floor(snap.t / BASE.wheelPeriod) % 4];
  const wheelYaw = Math.atan2(-wdz, wdx);
  for (const pv of view.wheels) pv.rotation.y = wheelYaw;
  if (view.exitMat) {
    view.exitMat.color.set(snap.exitOpen ? COLOR.glaze : COLOR.bin);
    view.exitMat.emissiveIntensity = snap.exitOpen ? 0.3 + (calm ? 0.1 : 0.2 * Math.sin(stepped(t) * TAU * 0.5)) : 0;
  }
  for (const km of view.kilnMats) km.emissiveIntensity = 0.2 + (calm ? 0.05 : 0.1 * Math.sin(stepped(t) * TAU * 0.5));

  // Effects: each one swells and fades over its life, then goes.
  view.effects = view.effects.filter((fx) => {
    const age = (t - fx.t0) / fx.life;
    if (age >= 1) {
      view.root.remove(fx.m);
      fx.m.material.dispose();
      return false;
    }
    const ease = 1 - (1 - age) * (1 - age);
    fx.m.scale.setScalar(calm ? fx.s1 : fx.s0 + (fx.s1 - fx.s0) * ease);
    fx.m.material.opacity = 0.85 * (1 - age);
    return true;
  });

  // The sling preview (while the thumb is pulled back), and the hint lines.
  if (extra.aim) {
    const a = extra.aim;
    view.aim.visible = true;
    view.aim.position.set(p.x, 0.05, p.z);
    view.aim.rotation.set(0, Math.atan2(a.dx, a.dz), 0);
    view.aim.scale.set(1, 1, a.len);
  } else {
    view.aim.visible = false;
  }
  placeDots(view.route, extra.route ?? null);
  placeDots(view.throwLine, along(extra.throwLine ?? null));
  return cues;
}

// Frees everything the room made that is not shared. Shared geometry and cached clay stay.
export function disposeRoom(view) {
  view.root.removeFromParent();
  for (const m of view.owned) m.dispose();
  for (const fx of view.effects) fx.m.material.dispose();
  view.owned.length = 0;
  view.effects.length = 0;
}
