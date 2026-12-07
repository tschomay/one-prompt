import * as THREE from 'three';
import { COLS, ROWS, DEFENDERS, ENEMIES } from '../content/units.js';
import { CHAPTERS } from '../content/levels.js';
import { felt, solid, glossy, tableTexture, patchTexture, blobTexture, tapeTexture } from './materials.js';
import { makeDefender, animDefender, makeEnemy, animEnemy, makeStone, makeDoor, makeQuilt, makeSweaters, makeTuppence, mergeStatic, wiggleEyes } from './models.js';
import { Fx } from './fx.js';
import { key, defenderAt, neighbours } from '../logic/sim.js';

export const wx = (c) => c - (COLS - 1) / 2;
export const wz = (r) => r - (ROWS - 1) / 2;
const ease = (t) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);
const PATTERNS = ['plain', 'dots', 'stripes', 'gingham', 'zig'];
const TILE_GEO = new THREE.BoxGeometry(0.97, 0.14, 0.97);

export class GameScene {
  constructor(canvas, opts = {}) {
    this.canvas = canvas; this.opts = opts;
    this.quality = opts.quality || 'high';
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.quality !== 'low', powerPreference: 'high-performance', alpha: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
    this.insets = { top: 96, bottom: 170 };
    this.t = 0; this.shake = 0; this.reduced = !!opts.reducedMotion;
    this.dyn = new THREE.Group(); this.scene.add(this.dyn);
    this.blobObjs = []; this.initBlobs();
    this.def = new Map(); this.enm = new Map(); this.ghosts = []; this.tiles = []; this.shots = [];
    this.fx = new Fx(this.scene);
    this.night = 0; this.nightTarget = 0;
    this.setupLights(); this.applyQuality(this.quality);
    this.tuppence = null; this.mode = 'game'; this.orbit = 0; this.focus = null;
    this.raycaster = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.14);
    this.selRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 4, 1, Math.PI / 4), new THREE.MeshBasicMaterial({ color: '#fff7d6', transparent: true, opacity: 0.95, depthWrite: false }));
    this.selRing.rotation.x = -Math.PI / 2; this.selRing.position.y = 0.2; this.selRing.visible = false; this.selRing.renderOrder = 6; this.scene.add(this.selRing);
    this.rangeRing = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 64), new THREE.MeshBasicMaterial({ color: '#fff7d6', transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
    this.rangeRing.rotation.x = -Math.PI / 2; this.rangeRing.position.y = 0.19; this.rangeRing.visible = false; this.scene.add(this.rangeRing);
    this.bad = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ color: '#ff5a4a', transparent: true, opacity: 0 }));
    this.bad.rotation.x = -Math.PI / 2; this.bad.position.y = 0.22; this.scene.add(this.bad);
    this.resize();
  }

  initBlobs() {
    const geo = new THREE.PlaneGeometry(2, 2); geo.rotateX(-Math.PI / 2);
    this.blobIM = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false }), 160);
    this.blobIM.frustumCulled = false; this.blobIM.renderOrder = 1; this.blobIM.count = 0; this.scene.add(this.blobIM);
  }
  addBlob(obj) { if (obj.userData.blobR) this.blobObjs.push(obj); }
  updateBlobs() {
    const m4 = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); let n = 0;
    for (const o of this.blobObjs) { if (!o.parent || n >= 160) continue; const r = o.userData.blobR * Math.max(0.01, o.scale.x); m4.compose(v.set(o.position.x, 0.158, o.position.z), q, s.set(r, 1, r)); this.blobIM.setMatrixAt(n++, m4); }
    this.blobIM.count = n; this.blobIM.instanceMatrix.needsUpdate = true;
  }
  setupLights() {
    this.hemi = new THREE.HemisphereLight('#fff1d6', '#2c6b66', 1.15);
    this.sun = new THREE.DirectionalLight('#ffe2b0', 2.4); this.sun.position.set(-4, 9, 5);
    this.sun.target.position.set(0, 0, 0);
    const sc = this.sun.shadow.camera; sc.left = -6; sc.right = 6; sc.top = 7; sc.bottom = -7; sc.near = 1; sc.far = 24;
    this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.hemi, this.sun, this.sun.target);
  }
  applyQuality(q) {
    this.quality = q;
    const dpr = this.opts.dpr || window.devicePixelRatio || 1;
    this.pixelRatio = q === 'high' ? Math.min(2, dpr) : q === 'medium' ? Math.min(1.5, dpr) : 1;
    this.renderer.setPixelRatio(this.pixelRatio);
    const shadows = q === 'high';
    this.renderer.shadowMap.enabled = shadows; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.sun.castShadow = shadows; if (shadows) { this.sun.shadow.mapSize.set(1024, 1024); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
    this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    this.resize();
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.fx.mat.uniforms.scale.value = h * 0.55 * this.pixelRatio / this.pixelRatio * 1.1;
    this.fitCamera();
  }
  setInsets(top, bottom) { this.insets = { top, bottom }; this.fitCamera(); }

  // Fit the board into the free area between the HUD and the tray.
  fitCamera() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    const corners = [[-3.25, -4.6], [3.25, -4.6], [-3.25, 5.5], [3.25, 5.5]].map(([x, z]) => new THREE.Vector3(x, 0.2, z));
    const pitch = THREE.MathUtils.degToRad(this.focus ? 52 : 60);
    const dir = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch));
    let dist = 16, tz = 0.2;
    const tgt = new THREE.Vector3(0, 0, tz);
    for (let i = 0; i < 14; i++) {
      this.camera.position.copy(tgt).addScaledVector(dir, dist); this.camera.lookAt(tgt); this.camera.updateMatrixWorld(); this.camera.updateProjectionMatrix();
      let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
      for (const c of corners) { const p = c.clone().project(this.camera); minx = Math.min(minx, p.x); maxx = Math.max(maxx, p.x); miny = Math.min(miny, p.y); maxy = Math.max(maxy, p.y); }
      const topN = 1 - (this.insets.top / h) * 2, botN = -1 + (this.insets.bottom / h) * 2;
      const sw = (maxx - minx) / 1.94, sh = (maxy - miny) / (topN - botN);
      dist *= Math.max(sw, sh);
      const cy = (maxy + miny) / 2, want = (topN + botN) / 2;
      tgt.z += (want - cy) * dist * 0.3;
    }
    this.baseTarget = tgt.clone(); this.baseDist = dist; this.baseDir = dir;
    this.placeCamera();
  }
  placeCamera(extra) {
    const tgt = this.baseTarget.clone();
    let dist = this.baseDist;
    if (this.focus) { tgt.lerp(this.focus.target, this.focus.k); dist *= 1 - 0.35 * this.focus.k; }
    const sway = this.reduced ? 0 : 1;
    const p = tgt.clone().addScaledVector(this.baseDir, dist);
    p.x += Math.sin(this.t * 0.2) * 0.25 * sway + (this.mode === 'title' ? Math.sin(this.t * 0.15) * 1.2 : 0);
    if (this.shake > 0 && !this.reduced) { p.x += (Math.random() - 0.5) * this.shake * 0.25; p.y += (Math.random() - 0.5) * this.shake * 0.2; }
    this.camera.position.copy(p); this.camera.lookAt(tgt);
  }

  // ---------- level ----------
  clear() {
    for (const g of [this.dyn]) while (g.children.length) { const c = g.children.pop(); c.traverse((o) => { if (o.geometry && !o.geometry.userData?.shared) { /* shared geos reused */ } }); }
    this.def.clear(); this.enm.clear(); this.ghosts = []; this.tiles = []; this.tileInfo = []; this.shots = []; this.blobObjs = [];
    this.fx.rings.forEach((r) => this.scene.remove(r)); this.fx.rings = [];
  }
  loadLevel(level, state) {
    this.clear(); this.level = level;
    const ch = CHAPTERS[level.chapter - 1]; this.chapter = ch;
    this.scene.background = new THREE.Color(ch.table).multiplyScalar(0.55);
    this.hemi.color.set('#fff1d6'); this.sun.color.set(ch.lamp);
    // table
    const table = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshLambertMaterial({ color: ch.table, map: tableTexture() }));
    table.rotation.x = -Math.PI / 2; table.receiveShadow = true; this.dyn.add(table);
    // board backing (quilted runner)
    const back = new THREE.Mesh(new THREE.BoxGeometry(COLS + 0.35, 0.1, ROWS + 0.35), felt(ch.palette[3])); back.position.y = 0.0; back.receiveShadow = true; this.dyn.add(back);
    const hem = new THREE.Mesh(new THREE.BoxGeometry(COLS + 0.55, 0.06, ROWS + 0.55), felt(ch.palette[4])); hem.position.y = -0.02; hem.receiveShadow = true; this.dyn.add(hem);
    // tiles: one InstancedMesh per fabric pattern (tinted per instance)
    const rand = (i) => { const x = Math.sin(i * 91.7 + level.id * 13.1) * 43758.5; return x - Math.floor(x); };
    this.tileInfo = []; this.tileIM = {};
    const byPat = {}; PATTERNS.forEach((p) => { byPat[p] = []; });
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      const col = [ch.palette[0], ch.palette[1], ch.palette[2], ch.palette[4]][(c + r * 2 + (rand(i) > 0.75 ? 1 : 0)) % 4];
      const pat = PATTERNS[Math.floor(rand(i + 5) * 5)];
      const info = { c, r, col: new THREE.Color(col), pat, rot: Math.floor(rand(i + 3) * 4) * Math.PI / 2 };
      this.tileInfo.push(info); byPat[pat].push(info);
    }
    for (const pat of PATTERNS) {
      const list = byPat[pat]; if (!list.length) continue;
      const mat = new THREE.MeshLambertMaterial({ color: '#ffffff', map: patchTexture(pat) }); mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.6); outgoingLight += rim * 0.2 * diffuseColor.rgb + rim * 0.04;\n#include <opaque_fragment>'); };
      const im = new THREE.InstancedMesh(TILE_GEO, mat, list.length); im.receiveShadow = true;
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
      list.forEach((info, k) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), info.rot); m4.compose(v.set(wx(info.c), 0.07, wz(info.r)), q, sc); im.setMatrixAt(k, m4); im.setColorAt(k, info.col); info.im = im; info.k = k; });
      im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; this.dyn.add(im); this.tileIM[pat] = im;
    }
    this.roadColor = new THREE.Color('#f6ead0');
    // stones
    level.stones.forEach(([c, r], i) => { const s = makeStone(ch.id, i + level.id); s.position.set(wx(c), 0.14, wz(r)); s.rotation.y = i * 1.7; this.dyn.add(s); this.addBlob(s); });
    // doors
    level.spawns.forEach((sp) => { const d = makeDoor(); d.position.set(wx(sp.c), 0.0, wz(sp.r) - 0.95); this.dyn.add(d); this.addBlob(d); });
    // quilt
    this.quilt = makeQuilt(ch.palette); this.quilt.position.set(wx(level.heart.c), 0.14, wz(level.heart.r)); this.dyn.add(this.quilt); this.addBlob(this.quilt);
    this.holes = 0;
    // Tuppence
    this.tuppence = makeTuppence(); const side = level.heart.c >= 3 ? -1 : 1;
    this.tuppence.position.set(wx(level.heart.c) + side * 1.15, 0, wz(ROWS - 1) + 0.95); this.tuppence.scale.setScalar(1.15); this.tuppence.rotation.y = side * -0.5; this.dyn.add(this.tuppence); this.addBlob(this.tuppence);
    this.tupAnim = { jump: 0, wince: 0, sew: 0 };
    // the sweaters (thrown out in night one; they never left the table)
    this.sweaters = makeSweaters(); this.sweaters.position.set(-2.75, 0.02, wz(ROWS - 1) + 1.05); this.sweaters.rotation.y = 0.4; this.sweaters.scale.setScalar(0.85); this.dyn.add(this.sweaters); this.addBlob(this.sweaters);
    this.decor(ch);
    this.seams = new THREE.Group(); this.dyn.add(this.seams);
    this.roadDots = null;
    this.setHoles(state ? state.maxHoles - state.holes : 0, true);
    if (state) { this.syncAll(state); }
    this.nightTarget = 0; this.night = 0; this.applyLighting(0);
    this.fitCamera();
  }
  decor(ch) {
    const g = new THREE.Group(); this.dyn.add(g);
    const add = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
    const pin = (x, z, col, ry) => { const p = new THREE.Group(); p.add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 6), glossy('#d8d8de', 60))); const h = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), glossy(col, 70)); h.position.y = 0.65; p.add(h); p.rotation.z = 0.5; add(p, x, 0.45, z, ry); };
    // measuring tape along the top, props around
    const tape = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.03, 0.42), new THREE.MeshLambertMaterial({ map: tapeTexture() })); add(tape, 0, 0.03, -5.4);
    if (ch.id === 1) { pin(-4.3, -4.6, '#e0573d', 0.5); pin(4.1, -4.9, '#4aa7a0', -0.3); add(makeStone(1, 3), 3.9, 0, -6.2); add(makeStone(1, 0), -4.0, 0, -6.4); }
    if (ch.id === 2) { add(makeStone(2, 0), -4.0, 0, -6.2).scale.setScalar(1.5); add(makeStone(2, 1), 3.9, 0, -6.1).scale.setScalar(1.4); pin(4.3, -4.7, '#f0b63c', 0.2); }
    if (ch.id === 3) { for (let i = 0; i < 3; i++) add(new THREE.Mesh(new THREE.BoxGeometry(9, 0.5, 0.5), solid('#7d5a36')), 0, 0.25, -7 - i * 0.7); add(makeStone(3, 0), -4.1, 0, -6.2).scale.setScalar(1.3); add(makeStone(3, 1), 4.0, 0, -6.0).scale.setScalar(1.2); }
    if (ch.id === 4) { for (let i = -4; i <= 4; i++) add(new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.2, 0.2), solid(i % 2 ? '#8a4a2a' : '#a8582f')), i, 0.6, -7.2); pin(-4.2, -4.8, '#8a3b3b', 0.4); }
    if (ch.id === 5) { for (let i = -2; i <= 2; i++) add(makeStone(5, i), i * 2, 0, -6.3).scale.setScalar(1.4); pin(-4.4, -4.8, '#a83a4a', 0.4); pin(4.4, -4.9, '#d98a2b', -0.2); }
    mergeStatic(g);
  }

  // ---------- sync ----------
  syncAll(state) { this.syncDefenders(state); this.syncRoad(state); this.syncSeams(state); }
  syncRoad(state) {
    const roadSet = new Set(); state.paths.forEach((p) => p && p.forEach((q) => roadSet.add(key(q.c, q.r))));
    for (const info of this.tileInfo) info.im.setColorAt(info.k, roadSet.has(key(info.c, info.r)) ? this.roadColor : info.col);
    for (const im of Object.values(this.tileIM)) im.instanceColor.needsUpdate = true;
    if (this.roadDots) { this.dyn.remove(this.roadDots); this.roadDots.dispose?.(); }
    const pts = [];
    state.paths.forEach((p) => { if (!p) return; for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < 2; k++) { const f = k * 0.5; pts.push([wx(p[i].c + (p[i + 1].c - p[i].c) * f), wz(p[i].r + (p[i + 1].r - p[i].r) * f)]); } });
    const geo = new THREE.CircleGeometry(0.07, 8); geo.rotateX(-Math.PI / 2);
    const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#b8935a', transparent: true, opacity: 0.9 }), Math.max(1, pts.length));
    const m4 = new THREE.Matrix4(); pts.forEach(([x, z], i) => { m4.setPosition(x, 0.152, z); im.setMatrixAt(i, m4); }); im.count = pts.length;
    this.roadDots = im; this.dyn.add(im);
  }
  syncSeams(state) {
    while (this.seams.children.length) this.seams.remove(this.seams.children[0]);
    const geo = new THREE.BoxGeometry(0.1, 0.03, 0.03), mat = new THREE.MeshBasicMaterial({ color: '#fff3c8' }), mat2 = new THREE.MeshBasicMaterial({ color: '#e0573d' });
    for (const d of state.defenders) for (const [dc, dr] of [[1, 0], [0, 1]]) {
      const o = defenderAt(state, d.c + dc, d.r + dr); if (!o) continue;
      for (let i = 0; i < 4; i++) { const f = 0.3 + i * 0.13; const s = new THREE.Mesh(geo, i % 2 ? mat2 : mat); s.position.set(wx(d.c) + dc * f, 0.2, wz(d.r) + dr * f); s.rotation.y = dc ? 0 : Math.PI / 2; this.seams.add(s); }
    }
  }
  syncDefenders(state) {
    const ids = new Set(state.defenders.map((d) => d.id));
    for (const [id, o] of this.def) if (!ids.has(id)) { this.dyn.remove(o.g); this.def.delete(id); }
    for (const d of state.defenders) {
      let o = this.def.get(d.id);
      if (!o) { const g = makeDefender(d.type, this.chapter.palette); g.userData.sid = d.id; g.position.set(wx(d.c), 0.14, wz(d.r)); g.scale.setScalar(0.01); this.dyn.add(g); this.addBlob(g); o = { g, born: this.t, fire: 0, lvl: d.lvl, d }; this.def.set(d.id, o); g.traverse((m) => { if (m.isMesh) m.castShadow = this.quality === 'high' && !m.material.transparent; });
        const haze = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: blobTexture(), color: '#9a9aa4', transparent: true, opacity: 0.8, depthWrite: false })); haze.rotation.x = -Math.PI / 4; haze.position.y = 0.45; haze.visible = false; g.add(haze); o.haze = haze; }
      o.d = d;
      if (o.lvl !== d.lvl) { o.lvl = d.lvl; o.born = this.t - 0.1; this.fx.burst(wx(d.c), 0.5, wz(d.r), '#ffe9a0', 10, 1.2, 1.6, 0.18, 0.7, 1.5); }
      this.updatePips(o, d);
    }
  }
  updatePips(o, d) {
    if (o.pips) { o.g.remove(o.pips); }
    if (d.type === 'button') return;
    const grp = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color: '#ffd24a' });
    for (let i = 0; i < d.lvl - 1; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), m); s.position.set(-0.3 + i * 0.12, 0.06, 0.36); grp.add(s); }
    o.g.add(grp); o.pips = grp;
  }

  // enemies: called after every sim tick
  onTick(state) {
    const live = new Set();
    for (const e of state.enemies) {
      live.add(e.id);
      let o = this.enm.get(e.id);
      if (!o) { const g = makeEnemy(e.type); g.position.set(wx(e.x), e.air ? 0 : 0.14, wz(e.y)); this.dyn.add(g); this.addBlob(g); o = { g, px: e.x, py: e.y, cx: e.x, cy: e.y, hit: 0, ph: (e.id * 1.7) % 6, born: this.t, hp: e.hp, max: e.max, dir: 0, e }; this.enm.set(e.id, o); g.scale.setScalar(0.01);
        g.traverse((m) => { if (m.isMesh) m.castShadow = false; }); }
      o.px = o.cx; o.py = o.cy; o.cx = e.x; o.cy = e.y; o.hp = e.hp; o.max = e.max; o.e = e;
      if (!o.bar) this.addBar(o);
    }
    for (const [id, o] of this.enm) if (!live.has(id) && !o.dying) { this.dyn.remove(o.g); if (o.bar) this.dyn.remove(o.bar); this.enm.delete(id); }
  }
  addBar(o) {
    const g = new THREE.Group(); const back = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.11), new THREE.MeshBasicMaterial({ color: '#241619', depthTest: false, transparent: true, opacity: 0.9 }));
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.07), new THREE.MeshBasicMaterial({ color: '#a6f070', depthTest: false })); fill.position.z = 0.001; back.renderOrder = 8; fill.renderOrder = 9;
    g.add(back, fill); g.visible = false; this.dyn.add(g); o.bar = g; o.fill = fill;
  }

  handleEvents(events, state) {
    for (const ev of events) {
      if (ev.e === 'build') { const x = wx(ev.c), z = wz(ev.r); this.fx.burst(x, 0.3, z, this.chapter.palette[2], 8, 1.1, 1.2, 0.2, 0.5); this.fx.ring(x, z, 0.5, '#fff5d0', 0.18, 0.35); this.tupAnim.sew = 0.6; }
      else if (ev.e === 'sell') { this.fx.burst(wx(ev.c), 0.3, wz(ev.r), '#d8d0b8', 6, 0.9, 0.9, 0.18, 0.45); }
      else if (ev.e === 'shoot') {
        const o = this.def.get(ev.id); if (o) o.fire = 1;
        const a = new THREE.Vector3(wx(ev.c), 0.55, wz(ev.r)), b = new THREE.Vector3(wx(ev.tx), 0.35, wz(ev.ty));
        if (ev.type === 'shears') { this.fx.burst(b.x, 0.4, b.z, '#e5e8ee', 5, 1.4, 1.0, 0.14, 0.3, 1.2); const l = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, a.distanceTo(b)), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.9 })); l.position.copy(a).lerp(b, 0.5); l.lookAt(b); this.dyn.add(l); this.shots.push({ m: l, t: 0, ttl: 0.14, kind: 'line' }); }
        else { const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe9a0' })); m.position.copy(a); this.dyn.add(m); this.shots.push({ m, a, b, t: 0, ttl: 0.12, kind: 'ball' }); }
      } else if (ev.e === 'hit') { const o = this.enm.get(ev.id); if (o) { o.hit = 1; } this.fx.burst(wx(ev.x), 0.45, wz(ev.y), '#fff5d8', 2, 0.6, 0.9, 0.12, 0.35); }
      else if (ev.e === 'pulse') { this.fx.ring(wx(ev.c), wz(ev.r), ev.range, ev.type === 'sachet' ? '#c59bf0' : '#bfe6ff', 0.18, 0.6); const o = this.def.get(ev.id); if (o) o.fire = 1; }
      else if (ev.e === 'die') { const o = this.enm.get(ev.id); const col = ENEMY_COL[ev.type] || '#fff'; this.fx.burst(wx(ev.x), 0.4, wz(ev.y), col, 14, 1.6, 1.8, 0.26, 0.7); this.fx.burst(wx(ev.x), 0.5, wz(ev.y), '#ffffff', 5, 0.8, 2, 0.16, 0.6); if (o) { o.dying = 1; this.dyn.remove(o.g); this.enm.delete(ev.id); if (o.bar) this.dyn.remove(o.bar); } }
      else if (ev.e === 'bite') { const o = this.enm.get(ev.id); if (o && o.bar) this.dyn.remove(o.bar); if (o) { this.dyn.remove(o.g); this.enm.delete(ev.id); } this.shake = 1; this.tupAnim.wince = 0.8; this.fx.burst(this.quilt.position.x, 0.8, this.quilt.position.z, '#f6efd8', 16, 1.4, 2, 0.28, 0.9); this.setHoles(state.maxHoles - state.holes); }
      else if (ev.e === 'dust') { this.fx.burst(wx(ev.x), 0.5, wz(ev.y), '#b5b5c0', 26, 1.6, 0.8, 0.5, 1.2, 0.2); this.fx.ring(wx(ev.x), wz(ev.y), 1.7, '#b5b5c0', 0.18, 0.7); }
      else if (ev.e === 'spawn') { this.fx.burst(wx(ev.x), 0.4, wz(ev.y), '#2a1f2a', 4, 0.5, 0.6, 0.18, 0.4); }
      else if (ev.e === 'dawn') { this.tupAnim.jump = 1; }
      else if (ev.e === 'tuckered') { this.fx.burst(wx(ev.x), 0.8, wz(ev.y), '#bfe3b0', 30, 2, 2, 0.4, 1.6, 0.5); }
      else if (ev.e === 'upgrade') { this.tupAnim.sew = 0.6; }
    }
  }
  setHoles(n, instant) {
    this.holes = n;
    this.quilt.userData.setHoles(n);
  }

  // ---------- selection / ghosts / indicators ----------
  select(c, r, range) {
    if (c == null) { this.selRing.visible = false; this.rangeRing.visible = false; return; }
    this.selRing.visible = true; this.selRing.position.set(wx(c), 0.2, wz(r));
    if (range) { this.rangeRing.visible = true; this.rangeRing.position.set(wx(c), 0.19, wz(r)); this.rangeRing.scale.setScalar(range); } else this.rangeRing.visible = false;
  }
  flashBad(c, r) { this.bad.position.x = wx(c); this.bad.position.z = wz(r); this.badT = 0.5; }
  showGhosts(list) {
    this.clearGhosts();
    for (const d of list) {
      const g = makeDefender(d.type, this.chapter.palette); g.position.set(wx(d.c), 0.14, wz(d.r));
      g.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0.5; m.material.depthWrite = false; m.castShadow = false; } });
      this.dyn.add(g); this.ghosts.push(g); g.userData.t0 = this.t;
    }
  }
  clearGhosts() { for (const g of this.ghosts) this.dyn.remove(g); this.ghosts = []; }
  setNight(on) { this.nightTarget = on ? 1 : 0; }
  applyLighting(k) {
    const a = this.chapter ? this.chapter.lamp : '#ffe2b0';
    this.sun.color.set(a).lerp(new THREE.Color('#9fb4ff'), k * 0.55); this.sun.intensity = 2.4 - k * 0.65;
    this.hemi.intensity = 1.15 - k * 0.3; this.hemi.color.set('#fff1d6').lerp(new THREE.Color('#b8c8ff'), k * 0.6);
  }

  // ---------- picking: defenders first (their bodies overhang the tile behind), then the tile plane ----------
  pick(px, py) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((px - rect.left) / rect.width) * 2 - 1, -((py - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    let best = null, bd = 0.36;
    for (const [id, o] of this.def) {
      const d = o.d; if (!d) continue;
      const a = new THREE.Vector3(wx(d.c), 0.16, wz(d.r)), b = new THREE.Vector3(wx(d.c), 0.7, wz(d.r));
      const dist = Math.sqrt(this.raycaster.ray.distanceSqToSegment(a, b));
      if (dist < bd) { bd = dist; best = { c: d.c, r: d.r, def: true }; }
    }
    if (best) return best;
    const p = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.plane, p)) return null;
    const c = Math.round(p.x + (COLS - 1) / 2), r = Math.round(p.z + (ROWS - 1) / 2);
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) {
      // sweaters pile (finale target)
      if (this.sweaters && Math.hypot(p.x - this.sweaters.position.x, p.z - this.sweaters.position.z) < 0.9) return { sweaters: true };
      return null;
    }
    return { c, r };
  }
  tileScreen(c, r, h = 0.3) { const v = new THREE.Vector3(wx(c), h, wz(r)).project(this.camera); const rc = this.canvas.getBoundingClientRect(); return { x: rc.left + (v.x + 1) / 2 * rc.width, y: rc.top + (1 - v.y) / 2 * rc.height }; }
  sweatersScreen() { const v = this.sweaters.position.clone(); v.y += 0.3; v.project(this.camera); const rc = this.canvas.getBoundingClientRect(); return { x: rc.left + (v.x + 1) / 2 * rc.width, y: rc.top + (1 - v.y) / 2 * rc.height }; }

  // ---------- frame ----------
  frame(dt, alpha, state) {
    this.t += dt;
    const t = this.t;
    this.night += (this.nightTarget - this.night) * Math.min(1, dt * 2.5); this.applyLighting(this.night);
    this.shake = Math.max(0, this.shake - dt * 2.2);
    if (this.focus) this.focus.k += (this.focus.goal - this.focus.k) * Math.min(1, dt * 2.5);
    this.placeCamera();
    for (const m of this.tiles) { /* static */ }
    for (const [id, o] of this.def) {
      const age = t - o.born, k = age < 0.4 ? Math.max(0.01, ease(Math.min(1, age / 0.4))) : 1;
      o.g.scale.setScalar(k); o.fire = Math.max(0, o.fire - dt * 3.5);
      animDefender(o.g, t, o.fire > 0 ? 1 - o.fire : 0, o.d.lvl, o.d.off || 0);
      o.haze.visible = (o.d.off || 0) > 0;
    }
    for (const [id, o] of this.enm) {
      const a = alpha, x = o.px + (o.cx - o.px) * a, y = o.py + (o.cy - o.py) * a;
      const dx = o.cx - o.px, dy = o.cy - o.py;
      if (Math.abs(dx) + Math.abs(dy) > 1e-4) { const ang = Math.atan2(dx, dy); o.dir = o.dir + (((ang - o.dir + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 10); }
      const age = t - o.born, k = age < 0.35 ? Math.max(0.01, ease(Math.min(1, age / 0.35))) : 1;
      o.g.position.set(wx(x), o.e.air ? 0.02 : 0.14, wz(y)); o.g.rotation.y = o.dir; o.g.scale.setScalar(k * (o.e.type === 'duchess' ? 1 : 1));
      o.hit = Math.max(0, o.hit - dt * 5);
      animEnemy(o.g, t, o.hit, o.ph);
      if (o.bar) { o.bar.visible = o.hp < o.max; o.bar.position.set(wx(x), (o.e.air ? 1.15 : 0.8) + (o.e.type === 'duchess' ? 1.1 : 0), wz(y)); o.bar.quaternion.copy(this.camera.quaternion); o.fill.scale.x = Math.max(0.01, o.hp / o.max); o.fill.position.x = -0.29 * (1 - Math.max(0.01, o.hp / o.max)); }
    }
    for (let i = this.shots.length - 1; i >= 0; i--) { const s = this.shots[i]; s.t += dt; const f = s.t / s.ttl; if (f >= 1) { this.dyn.remove(s.m); this.shots.splice(i, 1); continue; } if (s.kind === 'ball') s.m.position.lerpVectors(s.a, s.b, f); else s.m.material.opacity = 1 - f; }
    if (this.tuppence) {
      const T = this.tuppence.userData.parts, ta = this.tupAnim;
      ta.jump = Math.max(0, ta.jump - dt * 1.2); ta.wince = Math.max(0, ta.wince - dt * 1.6); ta.sew = Math.max(0, ta.sew - dt * 2.2);
      const j = ta.jump > 0 ? Math.abs(Math.sin(ta.jump * 9)) * 0.35 * ta.jump : 0;
      this.tuppence.position.y = j; T.body.rotation.z = Math.sin(t * 1.8) * 0.04 + (ta.wince > 0 ? Math.sin(t * 40) * 0.12 * ta.wince : 0);
      T.body.scale.y = 1 + Math.sin(t * 2.2) * 0.012 - ta.wince * 0.08; T.needle.rotation.z = -0.3 + Math.sin(t * 2) * 0.05 + ta.sew * Math.sin(t * 30) * 0.6; T.needle.rotation.x = ta.jump > 0 ? -1.2 : 0;
      wiggleEyes(T.pupils, t, 0.5, 0.012);
    }
    if (this.sweaters) { this.sweaters.rotation.y = 0.4 + Math.sin(t * 0.7) * 0.03; const s = this.sweaters.userData.glow ? 0.85 + Math.sin(t * 4) * 0.05 : 0.85; this.sweaters.scale.setScalar(s); }
    for (const g of this.ghosts) { g.position.y = 0.14 + Math.sin((t - g.userData.t0) * 3) * 0.04; }
    if (this.badT > 0) { this.badT -= dt; this.bad.material.opacity = Math.max(0, this.badT) * 1.2; }
    this.selRing.rotation.z = t * 0.6; this.selRing.scale.setScalar(1 + Math.sin(t * 6) * 0.04);
    if (this.duchess) { animEnemy(this.duchess, t, 0, 0); this.duchess.position.y = 0.14 + (this.offer ? 0 : Math.sin(t) * 0.04); }
    if (this.flock) this.flock.forEach((m, i) => { const o = m.userData.orbit; o.a += dt * o.s; const q = this.sweaters.position;
      const cx = this.offer ? this.sweaters.position.x : this.quilt.position.x, cz = this.offer ? this.sweaters.position.z : this.quilt.position.z - 0.5;
      const rr = this.offer && this.offer.t > 1.8 ? 0.35 : o.r; m.position.set(cx + Math.cos(o.a) * rr, 0, cz + Math.sin(o.a) * rr * 0.8); m.rotation.y = -o.a + Math.PI; animEnemy(m, t, 0, i); if (this.offer && this.offer.t > 2.2) m.userData.parts.inner.position.y = 0.3 + Math.sin(t * 2 + i) * 0.03; });
    if (this.offer) { const o = this.offer; o.t += dt; const k = Math.min(1, o.t / 1.8), e = k * k * (3 - 2 * k); this.sweaters.position.lerpVectors(o.from, o.to, e); this.sweaters.position.y += Math.sin(k * Math.PI) * 0.8; if (o.t < 2.4 && Math.random() < 0.4) this.fx.burst(this.sweaters.position.x, 0.5, this.sweaters.position.z, '#ffd9a0', 2, 0.8, 1, 0.3, 1.2, 0.2); if (o.t > 2.2) { this.sun.intensity = 3.0; this.hemi.intensity = 1.5; } }
    this.blobObjs = this.blobObjs.filter((o) => o.parent); this.updateBlobs();
    this.fx.update(dt);
    this.renderer.render(this.scene, this.camera);
  }
  info() { return { calls: this.renderer.info.render.calls, tris: this.renderer.info.render.triangles }; }
}
const ENEMY_COL = { grub: '#f0e3c0', moth: '#c9b08a', beetle: '#7f8f70', dusty: '#d0d0d8', cocoon: '#f6f1e2', duchess: '#bfe3b0' };

// ---- extra scene methods (finale and housekeeping) ----
GameScene.prototype.clearEnemies = function () { for (const [id, o] of this.enm) { this.dyn.remove(o.g); if (o.bar) this.dyn.remove(o.bar); } this.enm.clear(); };
GameScene.prototype.endingScene = function () {
  this.clearEnemies(); this.setNight(false);
  const d = makeEnemy('duchess'); const q = this.quilt.position;
  d.position.set(q.x + (q.x > 0 ? -1.4 : 1.4), 0.14, q.z - 1.2); d.rotation.y = Math.PI; this.dyn.add(d); this.addBlob(d); this.duchess = d;
  this.flock = [];
  for (let i = 0; i < 7; i++) { const m = makeEnemy('moth'); m.userData.orbit = { a: i * 0.9, r: 1.0 + (i % 3) * 0.4, s: 0.5 + i * 0.07, rest: false }; this.dyn.add(m); this.addBlob(m); this.flock.push(m); }
};
GameScene.prototype.offerSweaters = function () {
  const q = this.quilt.position; this.offer = { t: 0, from: this.sweaters.position.clone(), to: new THREE.Vector3(q.x + (q.x > 0 ? -1.2 : 1.2), 0.1, q.z - 0.3) };
};
