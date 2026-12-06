// The Halfway Hotel as a cut-away dollhouse on a snowy mountainside, plus the night around it.
import * as THREE from 'three';
import { Builder } from './builder.js';
import { inked, inkMaterial, glowMaterial, shared } from './ink.js';
import { ROOMS } from '../logic/rules.js';

export const W = 3.0, H = 2.5, D = 2.7;
export const roomCenter = (r) => new THREE.Vector3((r.col - 1) * W, r.floor * H, 0);
export const standSpot = (r) => new THREE.Vector3((r.col - 1) * W + 0.55, r.floor * H + 0.12, 0.55);
export const TERRACE_Y = -1.55;

const INK = '#1b1f3b', WOOD = '#7a5233', STONE = '#8d8c9c', SNOW = '#f6f2ea', BRASS = '#d6a44a';
const WALL = {
  lodge: '#b9734a', lobby: '#a8473d', kitchen: '#d9c79c', library: '#4b6b52', music: '#c79a3e',
  blue: '#46689f', observatory: '#323a66', suite: '#8a4f7d', attic: '#a39579',
};

export function buildHotel() {
  const root = new THREE.Group();
  const glows = { windows: [], fires: [], bulbs: {} };
  const b = new Builder();
  const T = 0.16; // wall thickness
  const left = -1.5 * W, right = 1.5 * W, top = 3 * H;

  // foundation, terrace and slope
  b.box(3 * W + 1.4, 1.6, D + 0.6, STONE, [0, -0.8 - 0.02, -0.1]);
  for (let i = 0; i < 3; i++) b.box(2.2 - i * 0.3, 0.34, 0.5, '#b9b6c9', [0, -1.38 + i * 0.34 + 0.17 - 0.17, D / 2 + 0.85 - i * 0.45]);
  b.box(3 * W + 3.4, 0.25, 3.2, SNOW, [0, TERRACE_Y - 0.12, D / 2 + 1.5]);
  for (let i = 0; i < 7; i++) b.box(0.5, 0.12, 0.5, '#c9c3d8', [-3.6 + i * 1.2, TERRACE_Y + 0.03, D / 2 + 2.1]);

  for (const r of ROOMS) {
    const cx = (r.col - 1) * W, fy = r.floor * H;
    // back wall (wallpaper) with a dado rail
    b.box(W, H, T, WALL[r.id], [cx, fy + H / 2, -D / 2]);
    b.box(W, 0.08, 0.06, '#e8d9b8', [cx, fy + 0.85, -D / 2 + 0.1]);
    // floor boards
    b.box(W, 0.18, D, WOOD, [cx, fy - 0.09 + 0.09, 0]);
    for (let k = 0; k < 4; k++) b.box(W, 0.012, 0.03, '#5d3d26', [cx, fy + 0.185, -D / 2 + 0.5 + k * 0.6]);
  }
  // ceilings / floor slabs between storeys + roof slab, and the cut-away "poché" edges
  for (let f = 0; f <= 3; f++) {
    b.box(3 * W + T, 0.22, D, '#5a4a40', [0, f * H - 0.02, 0]);
    b.box(3 * W + T, 0.24, 0.06, INK, [0, f * H - 0.02, D / 2]);
  }
  for (let c = 0; c <= 3; c++) {
    const x = left + c * W;
    const outer = c === 0 || c === 3;
    b.box(outer ? 0.4 : T, top, D, outer ? STONE : '#6c5a4c', [x + (c === 0 ? -0.12 : c === 3 ? 0.12 : 0), top / 2, 0]);
    b.box(outer ? 0.42 : T + 0.02, top, 0.06, INK, [x + (c === 0 ? -0.12 : c === 3 ? 0.12 : 0), top / 2, D / 2]);
  }
  // roof: gable with snow, chimney, a sign
  const roofShape = new THREE.Shape();
  roofShape.moveTo(left - 0.7, 0); roofShape.lineTo(0, 2.5); roofShape.lineTo(right + 0.7, 0); roofShape.lineTo(left - 0.7, 0);
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: D + 0.7, bevelEnabled: false });
  b.add(roofGeo, '#40364a', [0, top + 0.08, -D / 2 - 0.35]);
  const snowShape = new THREE.Shape();
  snowShape.moveTo(left - 0.85, -0.05); snowShape.lineTo(0, 2.62); snowShape.lineTo(right + 0.85, -0.05);
  snowShape.lineTo(right + 0.5, -0.05); snowShape.lineTo(0, 2.35); snowShape.lineTo(left - 0.5, -0.05);
  b.add(new THREE.ExtrudeGeometry(snowShape, { depth: D + 0.85, bevelEnabled: false }), SNOW, [0, top + 0.12, -D / 2 - 0.42]);
  b.box(0.7, 2.0, 0.7, STONE, [2.3, top + 1.6, -0.6]);
  b.box(0.85, 0.2, 0.85, SNOW, [2.3, top + 2.65, -0.6]);
  // hanging sign board on the gable
  b.box(3.2, 0.62, 0.1, '#2a2f55', [0, top + 0.78, D / 2 + 0.33]);
  b.box(3.3, 0.06, 0.12, BRASS, [0, top + 1.12, D / 2 + 0.33]);
  b.box(3.3, 0.06, 0.12, BRASS, [0, top + 0.44, D / 2 + 0.33]);

  furnish(b, glows);

  const hotel = inked(b.geometry(), { outline: 0.035 });
  root.add(hotel);

  // emissive bits: windows, fires, bulbs
  const winMat = glowMaterial('#5f79c7');
  const fireMat = glowMaterial('#ff9a3c');
  const bulbOn = glowMaterial('#ffd890');
  for (const w of glows.windows) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w.w, w.h), winMat);
    m.position.set(w.x, w.y, -D / 2 + 0.09);
    root.add(m);
    // snowflakes painted on the pane
    const flakes = new THREE.Mesh(new THREE.PlaneGeometry(w.w, w.h), new THREE.MeshBasicMaterial({ map: paneTexture(), transparent: true, depthWrite: false }));
    flakes.position.set(w.x, w.y, -D / 2 + 0.1);
    root.add(flakes);
  }
  for (const f of glows.fires) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.42, 7), fireMat);
    m.position.set(f.x, f.y, f.z);
    m.userData.base = f.y;
    root.add(m);
    f.mesh = m;
  }
  for (const r of ROOMS) {
    const p = roomCenter(r);
    const lampPos = new THREE.Vector3(p.x, p.y + H - 0.55, 0.2);
    shared.uLampPos.value[ROOMS.indexOf(r)].copy(lampPos).add(new THREE.Vector3(0, -0.2, 0.5));
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bulbOn.clone());
    bulb.position.copy(lampPos);
    root.add(bulb);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.4), glowMaterial(INK));
    cord.position.set(lampPos.x, lampPos.y + 0.3, lampPos.z);
    root.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.2, 10, 1, true), glowMaterial('#2a2f55'));
    shade.material.side = THREE.DoubleSide;
    shade.position.set(lampPos.x, lampPos.y + 0.1, lampPos.z);
    root.add(shade);
    glows.bulbs[r.id] = bulb;
  }
  // the hotel name, painted on the sign
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.5), new THREE.MeshBasicMaterial({ map: signTexture(), transparent: true }));
  sign.position.set(0, top + 0.78, D / 2 + 0.39);
  root.add(sign);

  // invisible pick volumes, one per room
  const picks = [];
  for (const r of ROOMS) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, H - 0.1, D), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
    m.position.copy(roomCenter(r)).add(new THREE.Vector3(0, H / 2, 0));
    m.userData.room = r.id;
    root.add(m);
    picks.push(m);
  }
  return { root, glows, picks };
}

// Furniture per room. Positions are relative to the room's floor centre.
function furnish(b, glows) {
  const at = (id) => { const r = ROOMS.find((x) => x.id === id); return [(r.col - 1) * W, r.floor * H]; };
  const z0 = -D / 2 + 0.15;
  const fireplace = (x, y, color = '#6d6577') => {
    b.box(1.1, 1.0, 0.35, color, [x, y + 0.5, z0 + 0.1]);
    b.box(0.7, 0.6, 0.38, '#1b1f3b', [x, y + 0.36, z0 + 0.12]);
    b.box(1.3, 0.1, 0.45, '#5a5160', [x, y + 1.02, z0 + 0.12]);
    glows.fires.push({ x, y: y + 0.28, z: z0 + 0.25 });
  };
  const window_ = (x, y, w = 0.9, h = 1.0) => {
    b.box(w + 0.16, h + 0.16, 0.08, '#e8dcc0', [x, y, z0 - 0.04]);
    b.box(w + 0.3, 0.08, 0.2, '#e8dcc0', [x, y - h / 2 - 0.08, z0 + 0.02]);
    b.box(0.05, h, 0.1, '#e8dcc0', [x, y, z0 - 0.02]);
    b.box(w, 0.05, 0.1, '#e8dcc0', [x, y, z0 - 0.02]);
    glows.windows.push({ x, y, w, h });
  };
  const rug = (x, y, color, w = 1.6, d = 1.0) => b.box(w, 0.03, d, color, [x, y + 0.2, 0.15]);
  const stove = (x, y) => {
    b.cyl(0.32, 0.36, 0.9, '#2b2b35', [x, y + 0.63, z0 + 0.35]);
    b.cyl(0.06, 0.06, 1.2, '#2b2b35', [x, y + 1.6, z0 + 0.35]);
    b.box(0.3, 0.2, 0.05, '#ff9a3c', [x, y + 0.55, z0 + 0.68]);
  };
  const chair = (x, y, color, rot = 0) => {
    b.box(0.7, 0.35, 0.65, color, [x, y + 0.4, 0], [0, rot, 0]);
    b.box(0.7, 0.6, 0.15, color, [x - Math.sin(rot) * 0.3, y + 0.8, -Math.cos(rot) * 0.3], [0, rot, 0]);
  };
  const bed = (x, y, blanket, len = 1.6) => {
    b.box(1.0, 0.35, len, '#6b4a33', [x, y + 0.36, -0.2]);
    b.box(0.95, 0.12, len - 0.1, blanket, [x, y + 0.6, -0.15]);
    b.box(0.7, 0.14, 0.32, '#f4efe6', [x, y + 0.66, -0.2 - len / 2 + 0.25]);
    b.box(1.0, 0.8, 0.1, '#6b4a33', [x, y + 0.6, -0.2 - len / 2]);
  };
  // LODGE: stove, key board, narrow bed, boots
  { const [x, y] = at('lodge');
    stove(x - 0.95, y);
    b.box(0.9, 0.7, 0.05, '#5e3d24', [x + 0.15, y + 1.55, z0]);
    for (let i = 0; i < 6; i++) b.box(0.06, 0.16, 0.04, '#d6a44a', [x - 0.15 + (i % 3) * 0.3, y + 1.7 - Math.floor(i / 3) * 0.3, z0 + 0.05]);
    bed(x + 0.85, y, '#c8402f', 1.4);
    for (let i = 0; i < 3; i++) b.box(0.14, 0.18, 0.28, '#2b2b35', [x - 0.5 + i * 0.22, y + 0.28, 0.85]);
  }
  // LOBBY: fireplace, desk with bell, coat stand, rug
  { const [x, y] = at('lobby');
    fireplace(x - 0.6, y);
    b.box(1.2, 0.8, 0.5, '#6b4a33', [x + 0.65, y + 0.58, -0.3]);
    b.box(1.3, 0.06, 0.6, '#8a6040', [x + 0.65, y + 1.0, -0.3]);
    b.cyl(0.03, 0.03, 1.5, '#5e3d24', [x + 1.2, y + 0.9, 0.7]);
    b.sphere(0.12, '#3b4a7a', [x + 1.2, y + 1.6, 0.7]);
    rug(x - 0.3, y, '#7a2f2f');
  }
  // KITCHEN: range, table, shelves with pots
  { const [x, y] = at('kitchen');
    b.box(1.0, 0.9, 0.6, '#2f3040', [x - 0.8, y + 0.63, z0 + 0.3]);
    b.box(0.6, 0.18, 0.05, '#ff9a3c', [x - 0.8, y + 0.55, z0 + 0.62]);
    b.box(1.2, 0.08, 0.8, '#b08050', [x + 0.5, y + 0.95, 0.1]);
    for (const dx of [-0.5, 0.5]) for (const dz of [-0.3, 0.3]) b.box(0.07, 0.75, 0.07, '#8a6040', [x + 0.5 + dx, y + 0.55, 0.1 + dz]);
    b.box(1.6, 0.06, 0.3, '#8a6040', [x + 0.3, y + 1.75, z0 + 0.1]);
    for (let i = 0; i < 4; i++) b.cyl(0.1, 0.12, 0.2, i % 2 ? '#c8402f' : '#d6a44a', [x - 0.25 + i * 0.35, y + 1.88, z0 + 0.12]);
  }
  // LIBRARY: shelves of books, fireplace on the side, armchair, map of the line + key hook
  { const [x, y] = at('library');
    for (let s = 0; s < 3; s++) {
      b.box(1.4, 0.05, 0.35, '#5e3d24', [x - 0.6, y + 0.5 + s * 0.55, z0 + 0.12]);
      for (let k = 0; k < 9; k++) b.box(0.12, 0.38 + ((k * 7 + s) % 3) * 0.05, 0.26, ['#c8402f', '#d6a44a', '#46689f', '#e8dcc0', '#4b6b52'][(k + s * 2) % 5], [x - 1.2 + k * 0.15, y + 0.72 + s * 0.55, z0 + 0.12]);
    }
    fireplace(x + 0.85, y, '#5d6b5f');
    chair(x + 0.4, y, '#7a2f2f', -0.5);
    b.box(0.7, 0.5, 0.04, '#e8dcc0', [x + 0.85, y + 1.75, z0]);
    b.box(0.6, 0.03, 0.05, '#c8402f', [x + 0.85, y + 1.75, z0 + 0.03], [0, 0, 0.6]);
  }
  // MUSIC ROOM: upright piano, stool, window
  { const [x, y] = at('music');
    b.box(1.3, 1.1, 0.5, '#2b2230', [x - 0.6, y + 0.73, z0 + 0.3]);
    b.box(1.2, 0.06, 0.25, '#f4efe6', [x - 0.6, y + 0.85, z0 + 0.62]);
    for (let k = 0; k < 7; k++) b.box(0.05, 0.03, 0.14, '#1b1f3b', [x - 1.08 + k * 0.17, y + 0.89, z0 + 0.6]);
    b.cyl(0.2, 0.2, 0.45, '#7a2f2f', [x - 0.6, y + 0.42, 0.25]);
    window_(x + 0.65, y + 1.4);
  }
  // BLUE ROOM: bed with a blue blanket, wardrobe, window
  { const [x, y] = at('blue');
    bed(x - 0.6, y, '#46689f');
    b.box(0.7, 1.7, 0.5, '#6b4a33', [x + 1.0, y + 1.03, z0 + 0.25]);
    window_(x + 0.1, y + 1.5, 0.7, 0.8);
  }
  // OBSERVATORY: telescope on a tripod pointing out of a tall window, star chart
  { const [x, y] = at('observatory');
    window_(x + 0.2, y + 1.35, 1.2, 1.4);
    b.cyl(0.13, 0.18, 1.5, BRASS, [x - 0.2, y + 1.15, -0.1], [0.9, 0, -0.35]);
    for (const a of [0, 2.1, 4.2]) b.cyl(0.03, 0.03, 0.95, '#5e3d24', [x - 0.25 + Math.sin(a) * 0.25, y + 0.5, -0.1 + Math.cos(a) * 0.25], [Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3]);
    b.box(0.6, 0.6, 0.04, '#e8dcc0', [x - 1.05, y + 1.6, z0]);
  }
  // SUMMIT SUITE: four-poster bed, fireplace, window
  { const [x, y] = at('suite');
    bed(x - 0.65, y, '#8a2f4f');
    for (const dx of [-0.48, 0.48]) b.cyl(0.04, 0.04, 1.8, '#6b4a33', [x - 0.65 + dx, y + 1.1, 0.55]);
    b.box(1.05, 0.08, 1.7, '#d6a44a', [x - 0.65, y + 2.0, -0.15]);
    fireplace(x + 0.85, y);
    window_(x - 0.2, y + 1.55, 0.6, 0.7);
  }
  // LINEN ATTIC: shelves of folded sheets, washing line, fuse box, trunk; no window, cold
  { const [x, y] = at('attic');
    for (let s = 0; s < 3; s++) {
      b.box(1.0, 0.05, 0.4, '#8a6040', [x - 0.85, y + 0.45 + s * 0.5, z0 + 0.15]);
      for (let k = 0; k < 3; k++) b.box(0.28, 0.18, 0.32, ['#f4efe6', '#cfd8ea', '#e9d6d0'][(k + s) % 3], [x - 1.15 + k * 0.3, y + 0.58 + s * 0.5, z0 + 0.15]);
    }
    b.cyl(0.01, 0.01, 2.0, INK, [x + 0.4, y + 1.9, 0.1], [0, 0, Math.PI / 2]);
    for (let k = 0; k < 3; k++) b.box(0.45, 0.6, 0.02, k === 1 ? '#cfd8ea' : '#f4efe6', [x - 0.25 + k * 0.6, y + 1.6, 0.1]);
    b.box(0.5, 0.6, 0.18, '#3a3f4a', [x + 1.05, y + 1.2, z0 + 0.09]);
    b.box(0.12, 0.2, 0.05, '#c8402f', [x + 1.05, y + 1.2, z0 + 0.2]);
    b.box(0.8, 0.5, 0.5, '#5e3d24', [x + 0.7, y + 0.43, 0.3]);
  }
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function signTexture() {
  return canvasTex(512, 86, (g, w, h) => {
    g.fillStyle = '#f4ead3'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 600 44px "Iowan Old Style", Georgia, serif';
    g.fillText('The Halfway Hotel', w / 2, h / 2 + 2);
  });
}
let _pane;
function paneTexture() {
  if (_pane) return _pane;
  _pane = canvasTex(64, 64, (g) => {
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 14; i++) { const x = (i * 37) % 64, y = (i * 23) % 64; g.beginPath(); g.arc(x, y, 1.2 + (i % 3) * 0.6, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(0, 58, 64, 6);
  });
  return _pane;
}

// The night: sky gradient, stars, moon, mountains, funicular line, falling snow.
export function buildNight(quality) {
  const root = new THREE.Group();
  const skyGeo = new THREE.SphereGeometry(80, 24, 16);
  const cols = [];
  const top = new THREE.Color('#0d1030'), mid = new THREE.Color('#283a78'), low = new THREE.Color('#6b6aa0');
  const pos = skyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp((pos.getY(i) + 10) / 70, 0, 1);
    const c = t < 0.35 ? low.clone().lerp(mid, t / 0.35) : mid.clone().lerp(top, (t - 0.35) / 0.65);
    cols.push(c.r, c.g, c.b);
  }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  root.add(new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false })));
  // stars
  const sp = [];
  for (let i = 0; i < 260; i++) {
    const a = Math.random() * Math.PI - Math.PI / 2, e = 0.15 + Math.random() * 1.2;
    sp.push(Math.sin(a) * 70 * Math.cos(e * 0.6), 8 + Math.sin(e) * 45, -Math.cos(a) * 70 * Math.cos(e * 0.6));
  }
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)),
    new THREE.PointsMaterial({ color: '#fff6dc', size: 1.6, sizeAttenuation: false }));
  root.add(stars);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(3.2, 32), glowMaterial('#fff3d1'));
  moon.position.set(-16, 30, -60);
  root.add(moon);
  // mountains (inked, hatched by the moon)
  const b = new Builder();
  const peaks = [[-26, -40, 24, 26], [-6, -50, 30, 36], [18, -42, 22, 28], [34, -30, 16, 18], [-38, -28, 14, 16]];
  for (const [x, z, r, h] of peaks) {
    b.cone(r, h, '#4a5385', [x, h / 2 - 4, z], [0, x * 0.1, 0], 7);
    b.cone(r * 0.36, h * 0.36, SNOW, [x, h - 4 - h * 0.18 + 0.05, z], [0, x * 0.1, 0], 7);
  }
  // the hotel's own slope and the funicular line climbing past it
  b.box(70, 30, 30, '#d9d6e6', [0, -16.2, -10], [0.32, 0, 0]);
  b.box(70, 2, 30, SNOW, [0, TERRACE_Y - 1.0, 8]);
  const slope = Math.atan2(30, 34);
  for (const dx of [-0.35, 0.35]) b.box(0.12, 0.12, 46, '#3a3f4a', [6.6 + dx, 6, -14], [slope, 0, 0]);
  for (let i = 0; i < 26; i++) b.box(1.0, 0.08, 0.2, '#5e3d24', [6.6, -5.5 + i * 1.1 * Math.sin(slope) * 1.18, 7 - i * 1.6 * Math.cos(slope) * 1.0], [slope, 0, 0]);
  // pine trees
  for (let i = 0; i < 16; i++) {
    const x = (i % 2 ? 1 : -1) * (8 + (i * 5.3) % 14), z = -4 - (i * 7.1) % 22, s = 0.8 + (i % 4) * 0.25;
    b.cone(1.1 * s, 2.6 * s, '#2f4a49', [x, 0.6 * s + (-z) * 0.32 - 0.6, z], [0, 0, 0], 7);
    b.cone(0.8 * s, 1.9 * s, '#3c5c55', [x, 1.7 * s + (-z) * 0.32 - 0.6, z], [0, 0, 0], 7);
    b.cone(0.5 * s, 0.5 * s, SNOW, [x, 2.6 * s + (-z) * 0.32 - 0.6, z], [0, 0, 0], 7);
  }
  // the funicular cabin, stuck halfway, waiting for morning
  b.box(1.6, 1.2, 1.1, '#c8402f', [6.6, 1.3, 0.6], [0, 0, 0]);
  b.box(1.7, 0.15, 1.2, '#2a2f55', [6.6, 1.98, 0.6]);
  b.box(1.4, 0.45, 1.12, '#ffd890', [6.6, 1.5, 0.6]);
  b.box(1.75, 0.1, 1.25, SNOW, [6.6, 2.1, 0.6]);
  const land = inked(b.geometry(), { outline: 0.06 });
  root.add(land);

  // snow
  const N = quality === 'low' ? 300 : 700;
  const snowPos = new Float32Array(N * 3);
  const speed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 26; snowPos[i * 3 + 1] = Math.random() * 24 - 3; snowPos[i * 3 + 2] = Math.random() * 12 - 4;
    speed[i] = 0.4 + Math.random() * 0.8;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 3, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false }));
  root.add(snow);
  const update = (dt, t, reduced) => {
    if (reduced) dt *= 0.25;
    const p = sg.attributes.position.array;
    for (let i = 0; i < N; i++) {
      p[i * 3 + 1] -= speed[i] * dt;
      p[i * 3] += Math.sin(t * 0.7 + i) * 0.15 * dt;
      if (p[i * 3 + 1] < -3) p[i * 3 + 1] = 21;
    }
    sg.attributes.position.needsUpdate = true;
  };
  return { root, update };
}
