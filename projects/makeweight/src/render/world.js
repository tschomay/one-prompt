// Builds one board: the cliff wall and its houses, tiled terraces, ladders, spouts and drains, the
// goal object and decor, and a rig per scale (beam, dial, chains, pans) that the game animates.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { glaze, bisque, brass, glowMaterial } from './materials.js';
import { azulejo, limestone, roofTiles, skyTexture, PAL, glowTexture, pillarTexture } from './textures.js';
import { COL, LEV, SLAB, Z_FRONT, Z_BACK, Z_WALL, Z_BEAM, cellX, floorY, panFloorY, PAN_R } from './layout.js';
import { makeProp } from './props.js';

export const THEMES = {
  1: { motif: 'rosette', wall: '#eadcc3', niche: '#d4b98e', accent: PAL.terracotta, sea: false, top: false, name: 'weighhouse' },
  2: { motif: 'wave', wall: '#e3dccd', niche: '#c9b493', accent: '#3d7fbf', sea: true, top: false, name: 'harbour' },
  3: { motif: 'quatrefoil', wall: '#dfdcd2', niche: '#bfb7a3', accent: '#4f8fb0', sea: false, top: false, name: 'cisterns' },
  4: { motif: 'leaf', wall: '#efe2c4', niche: '#d9bf86', accent: PAL.lemon, sea: false, top: true, name: 'upper' },
  5: { motif: 'star', wall: '#ecdcc0', niche: '#d1b48a', accent: PAL.brass, sea: false, top: false, name: 'square' },
};

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// Collects geometries per material and merges them at the end (draw calls matter on phones).
class Batch {
  constructor() { this.byMat = new Map(); }
  add(geo, mat, matrix) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!this.byMat.has(mat)) this.byMat.set(mat, []);
    this.byMat.get(mat).push(g);
  }
  box(w, h, d, mat, x, y, z, rot = 0) {
    const m = new THREE.Matrix4().makeRotationZ(rot).setPosition(x, y, z);
    this.add(new THREE.BoxGeometry(w, h, d), mat, m);
  }
  build(group, { cast = true, receive = true } = {}) {
    for (const [mat, list] of this.byMat) {
      const geo = mergeGeometries(list, false);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      group.add(mesh);
    }
  }
}

// A box whose front face carries a world-scaled tile texture.
function tiledFront(w, h, tileSize, mat) {
  const geo = new THREE.PlaneGeometry(w, h);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tileSize, (uv.getY(i) * h) / tileSize);
  return new THREE.Mesh(geo, mat);
}

export function buildWorld(lv, meta) {
  const theme = THEMES[meta.chapter] || THEMES[1];
  const b = lv.board;
  const group = new THREE.Group();
  const W = b.W * COL;
  const topY = floorY(b.H - 1);
  const r = rng(lv.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));

  // --- far background: sky and the bay -------------------------------------------------------
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(90, 120), new THREE.MeshBasicMaterial({ map: skyTexture(), depthWrite: false, toneMapped: false }));
  sky.position.set(W / 2, topY / 2 + 14, -40);
  sky.renderOrder = -10;
  group.add(sky);
  const bay = new THREE.Mesh(new THREE.PlaneGeometry(200, 60), new THREE.MeshBasicMaterial({ color: '#4f86bd', toneMapped: true }));
  bay.rotation.x = -Math.PI / 2;
  bay.position.set(W / 2, -7, -60);
  group.add(bay);

  // --- the cliff wall --------------------------------------------------------------------------
  const wallTex = limestone().clone();
  wallTex.needsUpdate = true;
  wallTex.repeat.set((W + 16) / 6, (topY + 22) / 6);
  const wallMat = bisque(theme.wall, { map: wallTex });
  const wallTop = theme.top ? topY + 2.2 : topY + 9;
  const wallBottom = theme.sea ? -0.9 : -8;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(W + 16, wallTop - wallBottom), wallMat);
  wall.position.set(W / 2, (wallTop + wallBottom) / 2, Z_WALL);
  wall.receiveShadow = true;
  group.add(wall);
  if (theme.top) {
    // clifftop edge: a rounded lip of turf and a parapet
    const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, W + 16, 12, 1), bisque('#9fb27a'));
    lip.rotation.z = Math.PI / 2;
    lip.position.set(W / 2, wallTop, Z_WALL + 0.1);
    group.add(lip);
  }

  const niche = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.5, (b.H - 1) * LEV + 2.1), bisque(theme.niche || '#d6bf98', { map: wallTex }));
  niche.position.set(W / 2, ((b.H - 1) * LEV + 2.1) / 2 - 0.55, Z_WALL + 0.004);
  niche.receiveShadow = true;
  group.add(niche);
  const statics = new Batch();
  const decor = new Batch();
  const tileMat = glaze('#ffffff', { map: (() => { const t = azulejo(theme.motif).clone(); t.needsUpdate = true; return t; })(), gloss: 0.9 });
  const trimMat = glaze(PAL.cobalt, { gloss: 1 });
  const topMat = bisque('#e7dccb');
  const underMat = bisque('#d8ccb6');

  // contact-shadow strips under every terrace (part of the look on every tier)
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowStrip(), transparent: true, depthWrite: false, toneMapped: false });

  // --- terraces --------------------------------------------------------------------------------
  const segs = b.nodes.filter((n) => n.kind === 'seg');
  const overlay = new Batch();
  const fakeBatch = new Batch();
  const fakeMat = new THREE.MeshBasicMaterial({ color: '#2a2440', transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false });
  for (const s of segs) {
    const x0 = s.x0 * COL + 0.02;
    const x1 = (s.x1 + 1) * COL - 0.02;
    const w = x1 - x0;
    const cx = (x0 + x1) / 2;
    const y = floorY(s.y);
    const depth = Z_FRONT - Z_BACK;
    statics.box(w, SLAB * 0.35, depth, topMat, cx, y - SLAB * 0.175, (Z_FRONT + Z_BACK) / 2);
    statics.box(w, SLAB * 0.65, depth - 0.06, underMat, cx, y - SLAB * 0.35 - SLAB * 0.325, (Z_FRONT + Z_BACK) / 2 - 0.03);
    const front = tiledFront(w, SLAB * 0.62, 0.62, tileMat);
    front.position.set(cx, y - SLAB * 0.33, Z_FRONT + 0.002);
    statics.add(front.geometry, tileMat, front.matrixWorld.compose(front.position, front.quaternion, front.scale));
    statics.box(w, 0.045, 0.05, trimMat, cx, y - 0.01, Z_FRONT);
    // corbels under the slab
    for (let k = s.x0; k <= s.x1; k++) {
      const m = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(cellX(k), y - SLAB - 0.12, Z_BACK + 0.25);
      decor.add(new THREE.CylinderGeometry(0.12, 0.04, 0.5, 6, 1), underMat, m);
    }
    overlay.add(new THREE.PlaneGeometry(w + 0.3, 0.9), shadowMat, new THREE.Matrix4().setPosition(cx, y - SLAB - 0.42, Z_WALL + 0.01));
    const fk = skewShadow(x0, x1, y, fakeMat);
    fakeBatch.add(fk.geometry, fakeMat, new THREE.Matrix4().setPosition(0, 0, Z_WALL + 0.012));
  }

  // --- ladders -----------------------------------------------------------------------------------
  const woodMat = bisque('#b88a5a');
  for (let y = 0; y < b.H; y++) for (let x = 0; x < b.W; x++) {
    if (b.cell(x, y) !== 'H') continue;
    const y0 = floorY(y), y1 = floorY(y + 1);
    const cx = cellX(x) + 0.28;
    for (const dx of [-0.16, 0.16]) statics.box(0.06, y1 - y0 + 0.2, 0.06, woodMat, cx + dx, (y0 + y1) / 2 + 0.1, Z_BACK + 0.18);
    for (let k = 1; k < 7; k++) statics.box(0.32, 0.04, 0.05, woodMat, cx, y0 + ((y1 - y0) * k) / 7, Z_BACK + 0.18);
  }

  // --- houses and decor on the wall ------------------------------------------------------------
  addHouses(decor, group, b, theme, r, wallTop, wallBottom);
  addLandmarks(group, decor, b, theme, r);

  // --- spouts and drains -------------------------------------------------------------------------
  const spots = new Map();
  const water = [];
  for (const n of b.nodes) {
    if (n.kind !== 'spot') continue;
    const x = cellX(n.x), y = floorY(n.y);
    if (n.role === 'spout') {
      const g = new THREE.Group();
      g.position.set(x, y, 0);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), glaze('#f2f2f2'));
      head.scale.set(1, 1, 0.8);
      head.position.set(0, 1.25, Z_BACK + 0.12);
      const mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.3, 10), brass());
      mouth.rotation.x = Math.PI / 2;
      mouth.position.set(0, 1.18, Z_BACK + 0.32);
      const tile = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24), glaze('#ffffff', { map: azulejo('star') }));
      tile.position.set(0, 1.25, Z_BACK + 0.01);
      const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.1, 8, 1, true), new THREE.MeshBasicMaterial({ color: '#9cc8f0', transparent: true, opacity: 0.6, depthWrite: false }));
      stream.position.set(0, 0.62, Z_BACK + 0.45);
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.14, 20), glaze(PAL.cobalt));
      basin.position.set(0, 0.07, Z_BACK + 0.45);
      g.add(tile, head, mouth, stream, basin);
      head.castShadow = true;
      group.add(g);
      water.push(stream);
      spots.set(n.spot, { group: g, kind: 'spout', x, y });
    } else if (n.role === 'drain') {
      const g = new THREE.Group();
      g.position.set(x, y + 0.012, 0.05);
      const grate = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), new THREE.MeshLambertMaterial({ color: '#2a3550' }));
      grate.rotation.x = -Math.PI / 2;
      g.add(grate);
      for (let k = -2; k <= 2; k++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.5), brass());
        bar.position.set(k * 0.1, 0.01, 0);
        g.add(bar);
      }
      group.add(g);
      spots.set(n.spot, { group: g, kind: 'drain', x, y });
    } else {
      spots.set(n.spot, { kind: 'place', x, y });
    }
  }

  // --- props (goal objects and story places) ----------------------------------------------------
  const props = new Map();
  for (const p of lv.def.props || []) {
    const obj = makeProp(p.kind || p.id, { theme, prop: p, board: b, lv });
    if (!obj) continue;
    obj.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingSphere(); o.castShadow = o.geometry.boundingSphere.radius > 0.3; } });
    obj.position.set(cellX(p.x), floorY(p.y), 0);
    group.add(obj);
    props.set(p.id, { obj, x: cellX(p.x), y: floorY(p.y), prop: p });
  }

  // --- the goal ring -------------------------------------------------------------------------------
  const goalRings = [];
  for (const g of lv.goal.at) for (const n of g.nodes) {
    const nd = b.nodes[n];
    if (nd.kind !== 'spot') continue;
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.6), new THREE.MeshBasicMaterial({ map: pillarTexture(), color: '#ffd77a', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    ring.position.set(cellX(nd.x), floorY(nd.y) + 0.75, Z_BACK + 0.05);
    ring.renderOrder = 2;
    group.add(ring);
    goalRings.push(ring);
  }

  // --- scales ------------------------------------------------------------------------------------
  const rigs = b.scales.map((sc) => buildScaleRig(group, sc, lv, meta));

  // --- sea (harbour) -----------------------------------------------------------------------------
  let sea = null;
  if (theme.sea) {
    sea = makeSea(W);
    sea.position.set(W / 2, -0.75, 2);
    group.add(sea);
  }

  statics.build(group, { cast: true, receive: true });
  decor.build(group, { cast: false, receive: true });
  overlay.build(group, { cast: false, receive: false });
  const fakeGroup = new THREE.Group();
  fakeBatch.build(fakeGroup, { cast: false, receive: false });
  fakeGroup.children.forEach((m) => { m.renderOrder = -1; });
  group.add(fakeGroup);
  const setShadows = (on) => { fakeGroup.visible = !on; };

  const bounds = { x0: 0, x1: W, y0: -SLAB - 0.3, y1: topY + 1.6 };

  let celebrateT = -1;
  const celebrate = () => { celebrateT = 0; };
  function update(t, dt) {
    for (const { obj } of props.values()) {
      if (obj.userData.idle) obj.userData.idle(t);
      if (celebrateT >= 0 && obj.userData.celebrate) obj.userData.celebrate(celebrateT);
    }
    if (celebrateT >= 0) celebrateT += dt;
    for (const s of water) s.material.opacity = 0.45 + 0.15 * Math.sin(t * 9 + s.position.x);
    if (sea) sea.userData.update(t);
    for (const ring of goalRings) ring.material.opacity = 0.35 + 0.2 * Math.sin(t * 2.4);
  }

  return { group, rigs, props, spots, bounds, update, theme, goalRings, setShadows, celebrate };
}

// A baked stand-in for the terrace's cast shadow on the wall (Low tier): a parallelogram thrown
// down and to the right, the same way the key light throws the real one.
function skewShadow(x0, x1, y, mat) {
  const d = 1.15;
  const shape = new THREE.Shape();
  shape.moveTo(x0, y - 0.02);
  shape.lineTo(x1, y - 0.02);
  shape.lineTo(x1 + d * 0.62, y - d - 0.2);
  shape.lineTo(x0 + d * 0.62, y - d - 0.2);
  shape.closePath();
  const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat);
  m.position.z = Z_WALL + 0.012;
  m.renderOrder = -1;
  return m;
}

function shadowStrip() {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, 'rgba(30,40,70,0.38)');
  gr.addColorStop(1, 'rgba(30,40,70,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 64);
  const t = new THREE.CanvasTexture(c);
  return t;
}

// Houses: tiled facades with shuttered windows and terracotta roofs, set into the wall wherever
// there's room between terraces. Pure decoration, merged into one batch.
function addHouses(decor, group, b, theme, r, wallTop, wallBottom) {
  const W = b.W * COL;
  const facadeMats = ['rosette', 'quatrefoil', 'wave', 'star', 'leaf'].map((k) => glaze('#ffffff', { map: azulejo(k, { tint: k === theme.motif ? PAL.cobalt : PAL.cobaltSoft }), gloss: 0.6 }));
  const plain = glaze('#f4efe6', { gloss: 0.4 });
  const roof = bisque('#ffffff', { map: roofTiles() });
  const shutter = glaze(PAL.cobalt, { gloss: 0.7 });
  const win = bisque('#26324f');
  const pot = bisque(PAL.terracotta);
  const leaf = glaze(PAL.leaf, { gloss: 0.4 });
  const lemon = glaze(PAL.lemon, { gloss: 0.8 });
  // rows between levels, extending past the board on both sides
  for (let y = Math.floor(wallBottom / LEV) - 1; y * LEV < wallTop - 1.2; y++) {
    let x = -6 + r() * 1.5;
    while (x < W + 6) {
      const w = 1.4 + r() * 1.8;
      const h = 0.9 + r() * 0.5;
      const base = y * LEV + 0.05;
      const inBoard = x + w > -0.3 && x < W + 0.3 && base + h > -0.5 && base < (b.H - 1) * LEV + 3.3;
      const z = Z_WALL + 0.02;
      if (!inBoard && r() < 0.85) {
        const mat = r() < 0.6 ? facadeMats[Math.floor(r() * facadeMats.length)] : plain;
        decor.box(w, h, 0.06, mat, x + w / 2, base + h / 2, z);
        // roof
        const m = new THREE.Matrix4().makeRotationZ(0).setPosition(x + w / 2, base + h + 0.08, z + 0.08);
        decor.add(new THREE.BoxGeometry(w + 0.16, 0.14, 0.22), roof, m);
        // windows with shutters
        const nWin = Math.max(1, Math.floor(w / 0.7));
        for (let k = 0; k < nWin; k++) {
          const wx = x + (w * (k + 0.5)) / nWin;
          const wy = base + h * 0.55;
          if (r() < 0.25) {
            decor.box(0.26, 0.5, 0.03, win, wx, base + 0.25, z + 0.04); // a door
            decor.box(0.3, 0.06, 0.04, shutter, wx, base + 0.53, z + 0.05);
          } else {
            decor.box(0.2, 0.26, 0.03, win, wx, wy, z + 0.04);
            decor.box(0.08, 0.28, 0.035, shutter, wx - 0.15, wy, z + 0.05);
            decor.box(0.08, 0.28, 0.035, shutter, wx + 0.15, wy, z + 0.05);
            if (r() < 0.35) {
              const pm = new THREE.Matrix4().setPosition(wx, wy - 0.19, z + 0.12);
              decor.add(new THREE.CylinderGeometry(0.07, 0.05, 0.1, 8), pot, pm);
              const lm = new THREE.Matrix4().setPosition(wx, wy - 0.1, z + 0.12);
              decor.add(new THREE.SphereGeometry(0.08, 8, 6), theme.name === 'upper' && r() < 0.5 ? lemon : leaf, lm);
            }
          }
        }
      }
      x += w + 0.3 + r() * 1.4;
    }
  }
}

// Chapter landmarks in the niche behind the board: they say where we are without words.
function addLandmarks(group, decor, b, theme, r) {
  const W = b.W * COL;
  const topY = floorY(b.H - 1);
  const wallZ = Z_WALL + 0.03;
  const plaque = (text, x, y, w = 2.2) => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = '#f7f3ea'; g.fillRect(0, 0, 512, 96);
    g.strokeStyle = PAL.cobalt; g.lineWidth = 8; g.strokeRect(6, 6, 500, 84);
    g.fillStyle = PAL.cobaltDeep; g.font = 'bold 46px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 256, 52);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.1875), glaze('#ffffff', { map: t, gloss: 0.7 }));
    m.position.set(x, y, wallZ + 0.02);
    group.add(m);
  };
  const above = theme.top ? topY + 1.62 : topY + 2.55;
  if (theme.name === 'weighhouse') {
    plaque('THE WEIGHHOUSE', W / 2, above, 2.6);
    // a row of hanging brass weights (1, 2, 4, 8) along the top
    [1, 2, 4, 8].forEach((wgt, k) => {
      const x = W / 2 - 1.5 + k * 1.0;
      const h = 0.12 + wgt * 0.035;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.9, h, h * 1.4, 14), brass());
      body.position.set(x, above - 0.6, wallZ + 0.15);
      group.add(body);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(h * 0.35, 10, 8), brass());
      knob.position.set(x, above - 0.6 + h * 0.85, wallZ + 0.15);
      group.add(knob);
    });
  } else if (theme.name === 'harbour') {
    plaque('LOWER POISE', W / 2, above, 2.4);
    for (let k = 0; k < 5; k++) {
      decor.add(new THREE.SphereGeometry(0.13, 12, 10), glaze(k % 2 ? '#e46d6d' : '#ffffff'), new THREE.Matrix4().setPosition(0.6 + k * (W - 1.2) / 4, above - 0.5 + Math.sin(k) * 0.1, wallZ + 0.12));
    }
  } else if (theme.name === 'cisterns') {
    plaque('THE CISTERN STAIRS', W / 2, above, 2.8);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, W + 1, 12), brass('#b9965a'));
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(W / 2, above - 0.45, wallZ + 0.1);
    group.add(pipe);
  } else if (theme.name === 'upper') {
    plaque('UPPER POISE', W / 2, above, 2.4);
  } else if (theme.name === 'square') {
    plaque('THE MIDDLE SQUARE', W / 2, above, 2.8);
    // bunting
    for (let k = 0; k < 14; k++) {
      const x = -0.3 + k * (W + 0.6) / 13;
      const m = new THREE.Matrix4().makeRotationZ(Math.PI).setPosition(x, above - 0.55 - Math.sin((k / 13) * Math.PI) * 0.25, wallZ + 0.2);
      decor.add(new THREE.ConeGeometry(0.11, 0.24, 3), glaze([PAL.cobalt, '#ffffff', PAL.lemon, PAL.terracotta][k % 4], { gloss: 0.5 }), m);
    }
  }
}

function buildScaleRig(group, sc, lv, meta) {
  const xl = cellX(sc.l), xr = cellX(sc.r);
  const pivot = new THREE.Vector3((xl + xr) / 2, floorY(sc.y + 1) + 1.28, Z_BEAM);
  const great = sc.name === 'great';
  const metal = brass(great ? '#e0bb5c' : '#d2ad57');
  const root = new THREE.Group();
  group.add(root);
  // wall bracket
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, pivot.z - Z_WALL), metal);
  bracket.position.set(pivot.x, pivot.y, (pivot.z + Z_WALL) / 2);
  root.add(bracket);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 24), metal);
  plate.rotation.x = Math.PI / 2;
  plate.position.set(pivot.x, pivot.y, Z_WALL + 0.03);
  root.add(plate);
  // beam
  const beam = new THREE.Group();
  beam.position.copy(pivot);
  root.add(beam);
  const half = (xr - xl) / 2;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 0.2, great ? 0.14 : 0.085, 0.085), metal);
  bar.castShadow = true;
  beam.add(bar);
  for (const s of [-1, 1]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), metal);
    knob.position.set(s * (half + 0.1), 0, 0);
    beam.add(knob);
  }
  const crest = new THREE.Mesh(new THREE.ConeGeometry(great ? 0.2 : 0.12, great ? 0.55 : 0.34, great ? 8 : 4), metal);
  crest.castShadow = false;
  crest.position.set(0, great ? 0.42 : 0.25, 0);
  beam.add(crest);
  if (great) {
    // scrollwork on the Great Scale's beam and a ring of cobalt tiles behind its dial
    for (const sx of [-1, 1]) {
      const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 20, Math.PI * 1.5), metal);
      scroll.position.set(sx * half * 0.55, 0.16, 0);
      scroll.rotation.z = sx > 0 ? 0.3 : Math.PI - 0.3;
      beam.add(scroll);
    }
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.62, 40), glaze('#ffffff', { map: azulejo('star'), gloss: 0.8 }));
    halo.position.set(pivot.x, pivot.y, pivot.z + 0.05);
    root.add(halo);
  }
  // dial (porcelain face, cobalt ticks, brass needle that stays upright as the beam tilts)
  const dial = new THREE.Mesh(new THREE.CircleGeometry(great ? 0.42 : 0.3, 32), glaze('#ffffff', { map: dialTexture(), gloss: 0.8 }));
  dial.position.set(pivot.x, pivot.y, pivot.z + 0.08);
  root.add(dial);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(great ? 0.05 : 0.035, great ? 0.34 : 0.24, 0.02), glaze(PAL.cobaltDeep));
  needle.geometry.translate(0, 0.1, 0);
  needle.position.set(pivot.x, pivot.y - 0.02, pivot.z + 0.1);
  root.add(needle);

  const pans = [-1, 1].map((side) => {
    const x = side < 0 ? xl : xr;
    const pan = new THREE.Group();
    pan.position.set(x, 0, 0);
    root.add(pan);
    const dish = new THREE.Mesh(panGeometry(great), metal);
    dish.castShadow = true;
    dish.receiveShadow = true;
    pan.add(dish);
    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(PAN_R + 0.01, 0.025, 6, 32), glaze(PAL.cobalt));
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 0.1;
    pan.add(rimRing);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(PAN_R - 0.04, PAN_R - 0.04, 0.03, 28), glaze('#ffffff', { map: azulejo('star'), gloss: 0.8 }));
    floor.position.y = -0.02;
    floor.receiveShadow = true;
    pan.add(floor);
    // chains: three from the rim to a ring, one from the ring to the beam end (updated each frame)
    const chainMat = metal;
    const chains = [];
    for (let k = 0; k < 4; k++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(k === 3 ? 0.016 : 0.011, k === 3 ? 0.016 : 0.011, 1, 5, 1), chainMat);
      c.castShadow = false;
      root.add(c);
      chains.push(c);
    }
    return { side, group: pan, x, chains, y: 0, vy: 0 };
  });
  return { sc, root, beam, needle, pivot, half, pans, great, angle: 0, va: 0 };
}

function panGeometry(great) {
  const pts = [];
  const R = great ? PAN_R + 0.04 : PAN_R;
  pts.push(new THREE.Vector2(0, -0.08));
  pts.push(new THREE.Vector2(R * 0.85, -0.08));
  pts.push(new THREE.Vector2(R, 0.02));
  pts.push(new THREE.Vector2(R + 0.02, 0.1));
  pts.push(new THREE.Vector2(R - 0.02, 0.1));
  pts.push(new THREE.Vector2(R - 0.06, 0.0));
  pts.push(new THREE.Vector2(0, 0.0));
  return new THREE.LatheGeometry(pts, 32);
}

let _dialTex = null;
function dialTexture() {
  if (_dialTex) return _dialTex;
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#f7f4ee';
  g.fillRect(0, 0, S, S);
  g.strokeStyle = PAL.cobalt;
  g.lineWidth = 5;
  g.beginPath();
  g.arc(S / 2, S / 2, S * 0.44, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 4;
  for (let k = -4; k <= 4; k++) {
    const a = -Math.PI / 2 + k * 0.28;
    const r0 = k === 0 ? S * 0.22 : S * 0.3;
    g.beginPath();
    g.moveTo(S / 2 + Math.cos(a) * r0, S / 2 + Math.sin(a) * r0);
    g.lineTo(S / 2 + Math.cos(a) * S * 0.4, S / 2 + Math.sin(a) * S * 0.4);
    g.stroke();
  }
  g.fillStyle = PAL.cobalt;
  g.font = 'bold 22px Georgia, serif';
  g.textAlign = 'center';
  g.fillText('POISE', S / 2, S * 0.78);
  _dialTex = new THREE.CanvasTexture(c);
  _dialTex.colorSpace = THREE.SRGBColorSpace;
  return _dialTex;
}

// Pose a rig for continuous pan heights (yL, yR are pan floor heights in world units).
export function poseRig(rig, yL, yR) {
  const { pivot, half } = rig;
  const tilt = Math.max(-0.22, Math.min(0.22, ((yR - yL) / (2 * LEV)) * 0.22));
  rig.beam.rotation.z = tilt;
  rig.needle.rotation.z = tilt * 2.2;
  const ends = [new THREE.Vector3(-half - 0.1, 0, 0), new THREE.Vector3(half + 0.1, 0, 0)].map((v) => v.applyEuler(rig.beam.rotation).add(pivot));
  rig.pans.forEach((p, i) => {
    const y = i === 0 ? yL : yR;
    p.group.position.y = y;
    const ring = new THREE.Vector3(p.x, y + 1.05, -0.05);
    const end = ends[i];
    const top = new THREE.Vector3(p.x + (end.x - p.x) * 0.15, end.y, end.z);
    setChain(p.chains[3], top, ring);
    const rimPts = [[-PAN_R + 0.04, 0.1, 0], [PAN_R - 0.04, 0.1, 0], [0, 0.1, -PAN_R + 0.06]];
    for (let k = 0; k < 3; k++) setChain(p.chains[k], ring, new THREE.Vector3(p.x + rimPts[k][0], y + rimPts[k][1], rimPts[k][2]));
  });
}

const _up = new THREE.Vector3(0, 1, 0);
function setChain(mesh, a, b) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  mesh.position.copy(a).addScaledVector(d, 0.5);
  mesh.scale.set(1, Math.max(len, 0.001), 1);
  mesh.quaternion.setFromUnitVectors(_up, d.normalize());
}

function makeSea(W) {
  const geo = new THREE.PlaneGeometry(W + 60, 30, 80, 20);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `uniform float uTime; varying vec2 vUv; varying float vH;
      void main(){ vUv = uv; vec3 p = position; float h = sin(p.x*1.3+uTime*1.1)*0.05 + sin(p.y*2.1+uTime*1.7)*0.04; p.z += h; vH = h;
      gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying float vH;
      void main(){ vec3 deep = vec3(0.07,0.24,0.45); vec3 near = vec3(0.16,0.42,0.68);
        vec3 c = mix(deep, near, smoothstep(0.0, 1.0, vUv.y));
        float foam = smoothstep(0.035, 0.07, vH + 0.03*sin(vUv.x*80.0+uTime*2.0));
        float stripes = smoothstep(0.92, 1.0, sin(vUv.x*60.0 + vUv.y*30.0 + uTime*0.8)) * 0.25;
        c += vec3(0.85,0.92,1.0) * (foam*0.35 + stripes*smoothstep(0.5,1.0,vUv.y));
        c = clamp(c, 0.0, 1.0);
        gl_FragColor = vec4(pow(c, vec3(0.9)), 1.0); }`,
  });
  const sea = new THREE.Mesh(geo, mat);
  sea.rotation.x = -Math.PI / 2;
  sea.userData.update = (t) => { mat.uniforms.uTime.value = t; };
  return sea;
}

export { panFloorY };
