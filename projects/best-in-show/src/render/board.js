// The quilt: plots, stones, a pond, stitched borders, the bees and the camera. The board owns the
// renderer and the quality governor. Input is ground-first: a tap is resolved to a plot by where it
// lands on the quilt's surface, never by a plant's silhouette (see docs/design.md § Input).
import * as THREE from 'three';
import { FeltMats, QUILT, COL } from './felt.js';
import { buildPlant } from './plants.js';
import { PLANTS } from '../logic/rules.js';

export const PITCH = 1.0;
const PLOT = 0.9;
const TOP = 0.07; // height of a plot's top surface

// Quality tiers. Low is its own look (Lambert, no shadows); High keeps shadows and full DPR.
export const TIERS = {
  low: { lit: 'lambert', dpr: 1.5, shadows: 0, label: 'Low' },
  medium: { lit: 'standard', dpr: 2, shadows: 1024, label: 'Medium' },
  high: { lit: 'standard', dpr: 2.75, shadows: 2048, label: 'High' },
};
const ORDER = ['low', 'medium', 'high'];

export class Board {
  constructor(canvas, { quality = 'high', reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.reducedMotion = reducedMotion;
    this.maxTier = quality === 'auto' ? 'high' : quality;
    this.tier = quality === 'auto' ? 'high' : quality;
    this.governorOn = quality === 'auto';
    this.frameEMA = 16;
    this.framesSinceChange = 0;
    this.slowFor = 0;
    this.fastFor = 0;
    this.startedAt = performance.now();

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    this.mats = new FeltMats({ lit: TIERS[this.tier].lit });

    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.tweens = [];
    this.particles = [];
    this.pulses = [];
    this.plants = new Map();
    this.cells = [];
    this.halos = [];
    this.ray = new THREE.Raycaster();
    this.ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP);

    this.buildLights();
    this.buildTable();
    this.addBees();
    this.applyTier(this.tier);
    this.resize();
    this.onResize = () => this.resize();
    window.addEventListener('resize', this.onResize);
    this.lastTick = performance.now();
    this.running = false;
  }

  buildLights() {
    this.hemi = new THREE.HemisphereLight(0xfff3dc, 0x5e7046, 1.15);
    this.scene.add(this.hemi);
    this.key = new THREE.DirectionalLight(0xffe2b0, 1.9);
    this.key.position.set(3.5, 9, 5.5);
    this.key.castShadow = false;
    this.scene.add(this.key);
    this.fill = new THREE.DirectionalLight(0xa7c4d9, 0.35);
    this.fill.position.set(-5, 4, -3);
    this.scene.add(this.fill);
  }

  // Quality setting from Settings: 'auto' turns the governor on, a tier name pins it.
  setQuality(q) {
    this.governorOn = q === 'auto';
    this.maxTier = q === 'auto' ? 'high' : q;
    this.applyTier(q === 'auto' ? this.tier : q);
  }

  applyTier(tier) {
    this.tier = tier;
    const t = TIERS[tier];
    this.mats = new FeltMats({ lit: t.lit });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, t.dpr));
    this.renderer.shadowMap.enabled = t.shadows > 0;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.key.castShadow = t.shadows > 0;
    if (t.shadows) {
      this.key.shadow.mapSize.set(t.shadows, t.shadows);
      this.key.shadow.camera.left = -7; this.key.shadow.camera.right = 7;
      this.key.shadow.camera.top = 7; this.key.shadow.camera.bottom = -7;
      this.key.shadow.camera.near = 1; this.key.shadow.camera.far = 30;
      this.key.shadow.bias = -0.0008;
      this.key.shadow.normalBias = 0.02;
      if (this.key.shadow.map) { this.key.shadow.map.dispose(); this.key.shadow.map = null; }
    }
    // Rebuild the quilt with the new materials and replay the last known state onto it.
    if (this.chapter) {
      this.setChapter(this.chapter);
      if (this.lastState) this.sync(this.lastState, { animate: false });
    }
    this.resize();
  }

  buildTable() {
    const table = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), this.mats.get(COL.table, { flat: true }));
    table.userData.felt = COL.table;
    table.userData.feltOpts = { flat: true };
    table.rotation.x = -Math.PI / 2;
    table.position.y = -0.09;
    table.receiveShadow = true;
    this.scene.add(table);
    this.table = table;
  }

  // Build a chapter's quilt. Replaces any previous board.
  setChapter(chapter) {
    this.clearBoard();
    this.chapter = chapter;
    const { W, H } = chapter;
    this.W = W; this.H = H;
    const tile = new THREE.BoxGeometry(PLOT, 0.1, PLOT);
    for (let i = 0; i < W * H; i++) {
      const x = i % W;
      const y = (i - x) / W;
      const p = this.cellPos(i);
      const isBlocked = chapter.blocked.includes(i);
      const col = QUILT[(x * 3 + y * 5 + (chapter.id === 'show' ? 2 : 0)) % QUILT.length];
      const cellGroup = new THREE.Group();
      cellGroup.position.copy(p);
      if (isBlocked) {
        this.addStone(cellGroup, chapter.id === 'shade' && i === 5);
      } else {
        const m = new THREE.Mesh(tile, this.mats.get(col));
        m.userData.felt = col; m.userData.casts = false;
        m.position.y = 0.0;
        m.receiveShadow = true;
        cellGroup.add(m);
        // Halo: a soft ring that tells the player where a seed can go.
        const halo = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.44, 28), new THREE.MeshBasicMaterial({ color: COL.stitch, transparent: true, opacity: 0, depthWrite: false }));
        halo.rotation.x = -Math.PI / 2;
        halo.position.y = TOP + 0.01;
        cellGroup.add(halo);
        this.halos[i] = halo;
      }
      this.root.add(cellGroup);
      this.cells[i] = { pos: p, blocked: isBlocked, group: cellGroup };
    }
    this.addStitches();
    this.addBinding();
    this.frame();
  }

  // A cream binding around the whole quilt: the frame that makes it read as a quilt, not a grid.
  addBinding() {
    const { W, H } = this;
    const w = W * PITCH + 0.34;
    const h = H * PITCH + 0.34;
    const mat = this.mats.get('#f6ecd4', { flat: true });
    const bar = (len, horizontal, x, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(horizontal ? len : 0.1, 0.05, horizontal ? 0.1 : len), mat);
      m.position.set(x, -0.03, z);
      m.userData.felt = '#f6ecd4'; m.userData.feltOpts = { flat: true };
      this.root.add(m);
    };
    bar(w, true, 0, -h / 2 + 0.05);
    bar(w, true, 0, h / 2 - 0.05);
    bar(h, false, -w / 2 + 0.05, 0);
    bar(h, false, w / 2 - 0.05, 0);
  }


  addStone(group, pond) {
    if (pond) {
      const water = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.06, 28), this.mats.get(COL.pond));
      water.position.y = 0.02;
      group.add(water);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.04, 8, 28), this.mats.get(COL.pondRim));
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.05;
      group.add(rim);
      return;
    }
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), this.mats.get(COL.stone));
    rock.scale.set(1.1, 0.75, 0.95);
    rock.position.y = 0.22;
    rock.rotation.y = 0.8;
    rock.castShadow = true;
    rock.userData.felt = COL.stone;
    group.add(rock);
    const cap = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), this.mats.get(COL.stoneLight));
    cap.scale.set(1.0, 0.45, 0.9);
    cap.position.set(-0.05, 0.42, 0.02);
    group.add(cap);
  }

  // Blanket-stitch borders: one instanced mesh for the whole quilt (one draw call).
  addStitches() {
    const dash = new THREE.BoxGeometry(0.035, 0.012, 0.075);
    const per = 8;
    const list = [];
    for (let i = 0; i < this.W * this.H; i++) {
      if (this.chapter.blocked.includes(i)) continue;
      const c = this.cells[i].pos;
      for (let e = 0; e < 4; e++) {
        for (let k = 0; k < per; k++) {
          const t = (k + 0.5) / per - 0.5;
          const off = 0.345;
          let x = c.x, z = c.z, ry = 0;
          if (e === 0) { x += t * 0.78; z += off; }
          if (e === 1) { x += t * 0.78; z -= off; }
          if (e === 2) { z += t * 0.78; x += off; ry = Math.PI / 2; }
          if (e === 3) { z += t * 0.78; x -= off; ry = Math.PI / 2; }
          list.push({ x, z, ry });
        }
      }
    }
    const mesh = new THREE.InstancedMesh(dash, this.mats.get('#f3e3b5', { flat: true }), list.length);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    list.forEach((d, n) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), d.ry);
      m4.compose(new THREE.Vector3(d.x, TOP + 0.005, d.z), q, new THREE.Vector3(1, 1, 1));
      mesh.setMatrixAt(n, m4);
    });
    mesh.instanceMatrix.needsUpdate = true;
    this.root.add(mesh);
    this.stitches = mesh;
  }

  addBees() {
    this.bees = [];
    const body = new THREE.SphereGeometry(0.09, 10, 8);
    const wing = new THREE.SphereGeometry(0.07, 8, 6);
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const b = new THREE.Mesh(body, this.mats.get('#e9c24a'));
      b.scale.set(1.5, 1, 1);
      g.add(b);
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 6, 12), this.mats.get('#3b2e26'));
      stripe.rotation.y = Math.PI / 2;
      g.add(stripe);
      const w1 = new THREE.Mesh(wing, this.mats.get('#fff8e8', { opacity: 0.8 }));
      w1.scale.set(1.2, 0.3, 0.6); w1.position.set(0, 0.11, 0);
      g.add(w1);
      g.userData.phase = i * 2.1;
      this.scene.add(g);
      this.bees.push(g);
    }
  }

  clearBoard() {
    this.plants.forEach((p) => this.root.remove(p.group));
    this.plants.clear();
    this.root.clear();
    this.cells = [];
    this.halos = [];
    this.stitches = null;
  }

  cellPos(i) {
    const x = i % this.W;
    const y = (i - x) / this.W;
    return new THREE.Vector3((x - (this.W - 1) / 2) * PITCH, 0, (y - (this.H - 1) / 2) * PITCH);
  }

  // Keep plants in step with the rules' state. Diffs by cell so undo and redo animate cleanly.
  sync(state, { animate = true } = {}) {
    this.lastState = state;
    for (let i = 0; i < state.cells.length; i++) {
      const c = state.cells[i];
      const cell = this.cells[i];
      if (!cell || cell.blocked) continue;
      const existing = this.plants.get(i);
      if (!c) {
        if (existing) this.removePlant(i, animate);
        continue;
      }
      if (!existing || existing.kind !== c.kind) {
        if (existing) this.removePlant(i, false);
        this.addPlant(i, c, animate);
        continue;
      }
      existing.update(c, animate, this);
    }
    this.halosFor(null);
  }

  addPlant(i, c, animate) {
    const built = buildPlant(c.kind, this.mats);
    const obj = {
      kind: c.kind,
      stage: -1,
      group: built.group,
      built,
      reskin: (m) => this.reskinGroup(built.group, m),
      update: (cc, anim, board) => {
        const ripe = PLANTS[cc.kind].ripe;
        const before = obj.stage;
        built.setStage(cc.stage, ripe);
        if (cc.stage > before && before >= 0 && anim) {
          board.wobble(built.group);
          if (before < ripe && cc.stage >= ripe) board.sparkle(built.group.position, cc.kind);
        }
        obj.stage = cc.stage;
      },
    };
    const { group } = built;
    group.position.copy(this.cells[i].pos);
    group.scale.setScalar(animate ? 0.001 : 1);
    this.root.add(group);
    this.plants.set(i, obj);
    obj.update(c, false, this);
    if (animate) this.popIn(group, 0.5);
    obj.stage = c.stage;
  }

  reskinGroup(group, mats) {
    group.traverse((o) => {
      if (o.isMesh && o.userData.felt) o.material = mats.get(o.userData.felt, o.userData.feltOpts || {});
      if (o.isMesh && o.material && o.material.userData && o.material.userData.key) {
        o.material = mats.get(o.material.userData.key);
      }
    });
  }

  removePlant(i, animate) {
    const p = this.plants.get(i);
    if (!p) return;
    this.plants.delete(i);
    if (!animate || this.reducedMotion) {
      this.root.remove(p.group);
      return;
    }
    this.tween(0.25, (t) => p.group.scale.setScalar(Math.max(0.001, 1 - t)), () => this.root.remove(p.group), 'easeIn');
  }

  popIn(obj, dur) {
    this.tween(dur, (t) => obj.scale.setScalar(easeOutBack(t) || 0.001), null, 'none');
  }

  wobble(obj) {
    if (this.reducedMotion) return;
    const base = obj.userData.baseScale || 1;
    this.tween(0.7, (t) => {
      obj.rotation.z = Math.sin(t * Math.PI * 3) * (1 - t) * 0.12;
      obj.scale.setScalar(base * (1 + Math.sin(t * Math.PI) * 0.12));
    }, () => { obj.rotation.z = 0; obj.scale.setScalar(base); });
  }

  sparkle(pos, kind) {
    if (this.reducedMotion) return;
    const colour = kind === 'marigold' ? '#ffd23d' : kind === 'marrow' ? '#e8d377' : kind === 'clover' ? '#fff6e4' : '#9fd36b';
    const g = new THREE.SphereGeometry(0.04, 6, 6);
    for (let n = 0; n < 12; n++) {
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 1 }));
      m.position.copy(pos).add(new THREE.Vector3(0, 0.35, 0));
      const a = (n / 12) * Math.PI * 2;
      this.scene.add(m);
      this.particles.push({ m, v: new THREE.Vector3(Math.cos(a) * 1.4, 1.6 + Math.random(), Math.sin(a) * 1.4), life: 0.9 });
    }
  }

  // A soft blink on a plot (the visual twin of a flinch, a plant, or a tap).
  pulse(cell, colour = 0xffe08a) {
    const h = this.halos[cell];
    if (!h) return;
    this.pulses.push({ h, t: 0, colour });
  }

  flinch(cell) {
    const c = this.cells[cell];
    if (!c || this.reducedMotion) return this.pulse(cell, 0xc2543b);
    this.tween(0.35, (t) => {
      c.group.position.x = c.pos.x + Math.sin(t * Math.PI * 6) * (1 - t) * 0.07;
    }, () => { c.group.position.x = c.pos.x; });
    this.pulse(cell, 0xc2543b);
  }

  // Halos on empty legal plots while a seed is selected.
  halosFor(cells) {
    this.haloSet = cells ? new Set(cells) : null;
  }

  tween(dur, fn, done, ease = 'out') {
    this.tweens.push({ t: 0, dur, fn, done, ease });
  }

  // Pointer → plot, ground-first with a fat-finger margin of 0.35 plots (docs/design.md § Input).
  cellAt(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (!this.ray.ray.intersectPlane(this.ground, hit)) return null;
    const fx = hit.x / PITCH + (this.W - 1) / 2;
    const fy = hit.z / PITCH + (this.H - 1) / 2;
    const col = Math.round(fx);
    const row = Math.round(fy);
    const margin = 0.5 + 0.35;
    if (Math.abs(fx - col) > margin || Math.abs(fy - row) > margin) return null;
    const cx = Math.min(this.W - 1, Math.max(0, col));
    const cy = Math.min(this.H - 1, Math.max(0, row));
    return cy * this.W + cx;
  }

  // Frame the quilt for the phone's aspect, leaving the bottom third for the HUD.
  frame() {
    const aspect = this.camera.aspect;
    const vfov = THREE.MathUtils.degToRad(this.camera.fov);
    const tilt = THREE.MathUtils.degToRad(58);
    const halfW = (this.W * PITCH) / 2 + 0.5;
    const halfH = (this.H * PITCH) / 2 + 0.5;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    const dH = halfW / Math.tan(hfov / 2);
    const dV = halfH / Math.tan(vfov / 2);
    const d = Math.max(dH, dV) * 1.02;
    const target = new THREE.Vector3(0, 0, 0.15);
    this.camera.position.set(target.x, target.y + Math.sin(tilt) * d, target.z + Math.cos(tilt) * d);
    this.camera.lookAt(target);
    this.camera.updateMatrixWorld();
    // Shift the rendered view so the quilt sits above the HUD.
    this.camera.clearViewOffset();
    // A positive offset moves the quilt up, into the space between the show list and the tray.
    this.camera.setViewOffset(this.canvas.width, this.canvas.height, 0, Math.round(this.canvas.height * (aspect < 0.6 ? 0.06 : 0.05)), this.canvas.width, this.canvas.height);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.frame();
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - this.lastTick) / 1000);
      this.lastTick = now;
      this.lastFrameMs = dt * 1000;
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
      this.governor();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
  }

  update(dt) {
    const now = performance.now();
    // Tweens
    for (const tw of this.tweens) {
      tw.t += dt / tw.dur;
      const t = Math.min(1, tw.t);
      const e = tw.ease === 'easeIn' ? t * t : t;
      tw.fn(e);
    }
    this.tweens = this.tweens.filter((tw) => {
      if (tw.t >= 1) { tw.done && tw.done(); return false; }
      return true;
    });
    // Halos: a gentle pulse on legal plots, a short blink on pulses.
    const pulse = 0.5 + 0.5 * Math.sin(now / 320);
    for (let i = 0; i < this.halos.length; i++) {
      const h = this.halos[i];
      if (!h) continue;
      const want = this.haloSet && this.haloSet.has(i) ? (this.reducedMotion ? 0.5 : 0.25 + pulse * 0.45) : 0;
      h.material.opacity += (want - h.material.opacity) * Math.min(1, dt * 10);
    }
    this.pulses = this.pulses.filter((p) => {
      p.t += dt / 0.55;
      p.h.material.color.setHex(p.colour);
      p.h.material.opacity = Math.max(0, (1 - p.t) * 0.9);
      return p.t < 1;
    });
    // Particles
    this.particles = this.particles.filter((p) => {
      p.life -= dt;
      p.v.y -= 6 * dt;
      p.m.position.addScaledVector(p.v, dt);
      p.m.material.opacity = Math.max(0, p.life / 0.9);
      if (p.life <= 0) { this.scene.remove(p.m); p.m.material.dispose(); return false; }
      return true;
    });
    // Bees: a slow orbit above the quilt; still under reduced motion.
    if (this.bees && !this.reducedMotion) {
      this.bees.forEach((b, i) => {
        const t = now / 1000 + b.userData.phase;
        // Orbit outside the quilt's rim so the bees never cover a plot.
        const r = Math.max(this.W, this.H) * 0.5 + 1.1 + i * 0.35;
        b.position.set(Math.cos(t * 0.5) * r, 1.25 + Math.sin(t * 1.3) * 0.15 + i * 0.12, Math.sin(t * 0.5) * r * 0.75 - 0.2);
        b.rotation.y = -t * 0.5 + Math.PI / 2;
        b.rotation.z = Math.sin(t * 3) * 0.2;
      });
    }
  }

  // Adaptive quality: drop a tier after sustained slow frames; climb back after sustained headroom.
  governor() {
    if (!this.governorOn) return;
    const frameMs = this.lastFrameMs ?? 16;
    this.frameEMA = this.frameEMA * 0.95 + frameMs * 0.05;
    this.framesSinceChange++;
    if (performance.now() - this.startedAt < 3000) return;
    const idx = ORDER.indexOf(this.tier);
    if (this.frameEMA > 24 && idx > 0) {
      this.slowFor++;
      if (this.slowFor > 120) { this.slowFor = 0; this.applyTier(ORDER[idx - 1]); this.frameEMA = 16; }
    } else {
      this.slowFor = 0;
    }
    if (this.frameEMA < 13 && ORDER.indexOf(this.maxTier) > idx) {
      this.fastFor++;
      if (this.fastFor > 600) { this.fastFor = 0; this.applyTier(ORDER[idx + 1]); }
    } else {
      this.fastFor = 0;
    }
  }

  dispose() {
    this.stop();
    window.removeEventListener('resize', this.onResize);
    this.renderer.dispose();
  }
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
