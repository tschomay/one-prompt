// The Fathom renderer: turns sim state into a lit, glowing, top-down sea. It never changes the sim.
import * as THREE from 'three';
import { ARENA_R, ENEMY, PLAYER, DT } from '../logic/config.js';
import { hashSeed, makeRng } from '../logic/rng.js';
import { PALETTES, ENEMY_COLORS, hex } from './palettes.js';
import * as MD from './models.js';
import * as MT from './materials.js';

export const TIERS = {
  high:   { dpr: 2.0, fbm: 4, particles: 800, scenery: 1.0, snow: 90 },
  medium: { dpr: 1.6, fbm: 3, particles: 420, scenery: 0.7, snow: 50 },
  low:    { dpr: 1.35, fbm: 2, particles: 170, scenery: 0.45, snow: 22 },
};
const SHAPE = { drifter: 'bell', glasshell: 'bell', bloomer: 'bell', mama: 'bell', darter: 'squid', spitter: 'lantern', singer: 'lantern', swarmlet: 'fry', urchin: 'urchin' };
const MODEL_R = { bell: 0.5, squid: 0.42, lantern: 0.5, fry: 0.2, urchin: 0.7 };
const KIND = { bell: 0, squid: 1, lantern: 2, fry: 3, urchin: 4 };
const MAX_PER = 150;
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

/** One draw call of camera-facing quads. */
class Layer {
  constructor(max, additive) {
    this.max = max; this.n = 0;
    const base = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position);
    this.ps = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.col = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.kind = new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPosSize', this.ps); g.setAttribute('iCol', this.col); g.setAttribute('iKind', this.kind);
    g.instanceCount = 0; this.geo = g;
    this.mat = MT.billboardMaterial(additive);
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 10 : 5;
  }
  begin() { this.n = 0; }
  add(x, y, z, size, r, g, b, a = 1, kind = 0) {
    const i = this.n; if (i >= this.max) return; this.n++;
    this.ps.setXYZW(i, x, y, z, size); this.col.setXYZW(i, r, g, b, a); this.kind.setX(i, kind);
  }
  end() { this.geo.instanceCount = this.n; this.ps.needsUpdate = this.col.needsUpdate = this.kind.needsUpdate = true; }
}

export function createRenderer(canvas, opts = {}) {
  let tierName = opts.tier || 'high';
  let T = { ...TIERS[tierName] };
  let dprCap = opts.dprCap || 0;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: tierName !== 'low', alpha: false, powerPreference: 'high-performance', stencil: false });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 1, 160);
  const dummy = new THREE.Object3D();
  const cam = { x: 0, z: 0, d: 30, shake: 0, sx: 0, sz: 0, pull: 0 };
  const stats = { calls: 0, tris: 0 };
  let W = 1, H = 1, time = 0, palName = 'shallows', pal = PALETTES.shallows, reduced = !!opts.reduced;
  let depthDef = null, scenery = null, lastHurt = -9, flash = 0;

  // ── materials & statics ──
  const ground = MT.groundMaterial(T);
  const groundMesh = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 14, 64).rotateX(-Math.PI / 2), ground); groundMesh.frustumCulled = false; scene.add(groundMesh);
  const hushMat = MT.hushMaterial();
  const hushGeo = new THREE.TorusGeometry(21.5, 3.6, 14, 56).rotateX(Math.PI / 2);
  const hushMesh = new THREE.Mesh(hushGeo, hushMat); hushMesh.position.y = -1.6; hushMesh.visible = false; hushMesh.frustumCulled = false; scene.add(hushMesh);
  const hushHead = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12).scale(5.2, 3.8, 4.4), hushMat); hushHead.position.set(0, -1.2, -21.5); hushHead.visible = false; hushHead.frustumCulled = false; scene.add(hushHead);

  // ── creatures: one InstancedMesh per silhouette ──
  const geoms = { bell: MD.makeBell({ tents: 7, detail: tierName === 'low' ? 0 : 1 }), squid: MD.makeSquid(), lantern: MD.makeLantern(), fry: MD.makeFry(), urchin: MD.makeUrchin() };
  const bigBell = MD.makeBell({ tents: 11, len: 1.5, width: 0.07, detail: 1 });
  const groups = {};
  for (const sh of Object.keys(geoms)) {
    const geo = geoms[sh];
    const m = new THREE.InstancedMesh(geo, MT.creatureMaterial(T, KIND[sh]), MAX_PER);
    m.geometry = geo.clone();
    m.geometry.setAttribute('iColor', new THREE.InstancedBufferAttribute(new Float32Array(MAX_PER * 3), 3).setUsage(THREE.DynamicDrawUsage));
    m.geometry.setAttribute('iData', new THREE.InstancedBufferAttribute(new Float32Array(MAX_PER * 4), 4).setUsage(THREE.DynamicDrawUsage));
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; scene.add(m);
    groups[sh] = { mesh: m, n: 0 };
  }
  // Mama and the bloomers share the bell silhouette but get a richer geometry through their own mesh
  const bigMesh = new THREE.InstancedMesh(bigBell, MT.creatureMaterial(T, 0), 12);
  bigMesh.geometry = bigBell.clone();
  bigMesh.geometry.setAttribute('iColor', new THREE.InstancedBufferAttribute(new Float32Array(12 * 3), 3).setUsage(THREE.DynamicDrawUsage));
  bigMesh.geometry.setAttribute('iData', new THREE.InstancedBufferAttribute(new Float32Array(12 * 4), 4).setUsage(THREE.DynamicDrawUsage));
  bigMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); bigMesh.frustumCulled = false; bigMesh.count = 0; scene.add(bigMesh);
  groups.big = { mesh: bigMesh, n: 0 };

  // ── Plink and Dennis ──
  const toy = MT.toyMaterial();
  const plink = new THREE.Group(); scene.add(plink);
  const plinkGeo = MD.makePlink();
  const plinkBody = new THREE.Mesh(plinkGeo, toy); plinkBody.frustumCulled = false; plink.add(plinkBody);
  const olMat = MT.outlineMaterial(); olMat.uniforms.uTime = toy.uniforms.uTime; olMat.uniforms.uSpeed = toy.uniforms.uSpeed; olMat.uniforms.uHurt = toy.uniforms.uHurt;
  const plinkOutline = new THREE.Mesh(MD.makePlinkHull(), olMat); plinkOutline.frustumCulled = false; plink.add(plinkOutline);
  plink.scale.setScalar(1.25);
  const dennis = new THREE.Mesh(MD.makeDennis(), toy); dennis.position.set(0.34, 0.08, 0.0); dennis.rotation.z = -0.9; dennis.scale.setScalar(1.35); dennis.frustumCulled = false; plink.add(dennis);
  const pupilL = new THREE.Mesh(MD.makePupil(), toy), pupilR = new THREE.Mesh(MD.makePupil(), toy); dennis.add(pupilL, pupilR);
  pupilL.position.set(-0.075, 0.27, 0.12); pupilR.position.set(0.075, 0.27, 0.12);
  plink.position.y = 0.55;
  // Plink draws after every glow, so halos never wash the hero out
  toy.transparent = true; olMat.transparent = true;
  plinkOutline.renderOrder = 29; for (const m of [plinkBody, dennis, pupilL, pupilR]) m.renderOrder = 30;
  const P = { hd: 0, roll: 0, blink: 0, nextBlink: 2, spd: 0 };

  // ── decals (flat glows on the floor) ──
  const decalGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const mkDecal = (kind, y = 0.06) => { const m = new THREE.Mesh(decalGeo, MT.decalMaterial(kind)); m.position.y = y; m.visible = false; m.frustumCulled = false; m.renderOrder = 4; scene.add(m); return m; };
  const rings = Array.from({ length: 4 }, () => ({ mesh: mkDecal(0), age: 9, r: 3 }));
  const chargeRing = mkDecal(1, 0.08);
  const emberDecals = [0, 1, 2].map(() => mkDecal(2, 0.07));
  const aimLines = Array.from({ length: 12 }, () => mkDecal(3, 0.07));
  const sweepBands = Array.from({ length: 3 }, () => mkDecal(4, 0.075));
  const emberMeshes = [0, 1, 2].map(() => { const m = new THREE.Mesh(MD.makeEmber(), MT.emberMaterial()); m.visible = false; m.frustumCulled = false; scene.add(m); return m; });

  // ── billboard layers & particles ──
  const glow = new Layer(1100 + TIERS.high.particles, true); scene.add(glow.mesh);
  const parts = []; // CPU particles: {x,y,z,vx,vy,vz,life,max,size,grow,r,g,b,a,kind,drag,grav}
  const snow = Array.from({ length: TIERS.high.snow }, (_, i) => ({ x: (Math.random() - 0.5) * 30, y: Math.random() * 8 + 0.4, z: (Math.random() - 0.5) * 34, s: Math.random() * 0.1 + 0.05, ph: Math.random() * 6 }));

  function burst(x, z, n, col, speed, size, life, o = {}) {
    for (let i = 0; i < n; i++) {
      if (parts.length >= T.particles * (reduced ? 0.5 : 1)) return;
      const a = o.dir !== undefined ? o.dir + (Math.random() - 0.5) * (o.spread ?? 1) : Math.random() * TAU, sp = speed * (0.35 + Math.random() * 0.8);
      parts.push({ x, y: o.y ?? 0.6, z, vx: Math.cos(a) * sp, vy: (o.up ?? 0.6) * (Math.random() - 0.2), vz: Math.sin(a) * sp, life: life * (0.6 + Math.random() * 0.6), max: life, size: size * (0.7 + Math.random() * 0.6), grow: o.grow ?? -0.6, r: col[0], g: col[1], b: col[2], a: o.a ?? 0.9, kind: o.kind ?? 0, drag: o.drag ?? 2.2, grav: o.grav ?? 0 });
    }
  }

  // ── depth loading: palette, scenery ──
  function loadDepth(def, seedBump = 0) {
    depthDef = def; palName = def.palette; pal = PALETTES[palName] || PALETTES.shallows;
    const a = hex(pal.a), b = hex(pal.b), bg = hex(pal.bg);
    renderer.setClearColor(new THREE.Color(...bg));
    ground.uniforms.uA.value.setRGB(...a); ground.uniforms.uB.value.setRGB(...b); ground.uniforms.uBg.value.setRGB(...bg);
    ground.uniforms.uAmb.value = pal.amb; ground.uniforms.uCaustic.value = T.fbm > 2 ? pal.caustic : 0;
    ground.uniforms.uPool.value.set(...hex(pal.glowTint));
    if (scenery) { scene.remove(scenery.mesh); scenery.mesh.geometry.dispose(); scenery.mesh.material.dispose(); scenery = null; }
    const geo = (MD.SCENERY[def.props] || MD.makeKelp)().clone();
    const count = Math.round(86 * T.scenery);
    const mat = MT.sceneryMaterial(T);
    // scenery is muted toward the water colour so it never shares a hue family with the things that can hurt Plink
    const mute = (c) => c.map((v, i) => v * 0.52 + bg[i] * 0.48);
    mat.uniforms.uA.value.setRGB(...mute(hex(pal.propA))); mat.uniforms.uB.value.setRGB(...mute(hex(pal.propB))); mat.uniforms.uBg.value.setRGB(...bg); mat.uniforms.uAmb.value = pal.amb;
    mat.uniforms.uSway.value = def.props === 'kelp' ? 1.0 : def.props === 'bones' ? 0 : 0.35;
    mat.uniforms.uGlow.value = def.props === 'glass' || def.props === 'vents' ? 1.0 : 0.6;
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    const iData = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4); mesh.geometry.setAttribute('iData', iData);
    const rng = makeRng(hashSeed(def.n, 77 + seedBump));
    for (let i = 0; i < count; i++) {
      const edge = i < count * 0.8;
      const ang = rng.next() * TAU, r = edge ? ARENA_R + 0.4 + rng.next() * 3.2 : rng.range(3, ARENA_R - 1.5);
      const sc = (edge ? 1.0 + rng.next() * 1.5 : 0.35 + rng.next() * 0.45) * (def.props === 'bones' ? 1.4 : 1);
      dummy.position.set(Math.cos(ang) * r, 0, Math.sin(ang) * r); dummy.rotation.set(0, rng.next() * TAU, 0); dummy.scale.set(sc, sc * (0.8 + rng.next() * 0.6), sc); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      iData.setXYZW(i, rng.next() * 6.28, edge ? 0.5 + rng.next() * 0.5 : 0.9, 0, 0);
    }
    mesh.frustumCulled = false; scenery = { mesh, mat }; scene.add(mesh);
    for (const m of aimLines) m.visible = false;
    for (const m of sweepBands) m.visible = false;
    const hearth = def.mode === 'hearth';
    hushMesh.visible = hushHead.visible = hearth;
    emberMeshes.forEach((m) => { m.visible = hearth; }); emberDecals.forEach((m) => { m.visible = hearth; });
    parts.length = 0;
  }

  // ── camera ──
  function layoutCamera() {
    const aspect = W / H;
    camera.aspect = aspect;
    const fov = camera.fov * Math.PI / 180;
    // fit a ~11.5 unit wide strip of floor into the phone's width; never closer than 22 on wide screens
    const widthWanted = aspect < 1 ? 11 : 11 * Math.min(aspect, 1.6);
    cam.d = Math.max(22, widthWanted / (2 * Math.tan(fov / 2) * Math.min(aspect, 1)));
    camera.updateProjectionMatrix();
  }
  const PITCH = 64 * Math.PI / 180;
  function placeCamera(x, z, dt) {
    const lim = ARENA_R - 4.6, m = Math.hypot(x, z), k = m > lim ? lim / m : 1;
    const tx = x * k, tz = z * k - 1.2;
    cam.x += (tx - cam.x) * Math.min(1, dt * 5.5); cam.z += (tz - cam.z) * Math.min(1, dt * 5.5);
    cam.shake = Math.max(0, cam.shake - dt * 2.6);
    const s = reduced ? 0 : cam.shake;
    cam.sx = (Math.random() - 0.5) * s * 0.55; cam.sz = (Math.random() - 0.5) * s * 0.55;
    const dd = cam.d * (1 + cam.pull * 0.55); camera.position.set(cam.x + cam.sx, Math.sin(PITCH) * dd, cam.z + Math.cos(PITCH) * dd + cam.sz);
    camera.lookAt(cam.x + cam.sx, 0, cam.z + cam.sz);
  }

  function resize(w, h) {
    W = Math.max(1, w); H = Math.max(1, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap || T.dpr));
    renderer.setSize(W, H, false); layoutCamera();
  }

  // ── events → particles, rings, shake ──
  const C = (h) => hex(h);
  function fxEvent(ev, sim) {
    const p = sim.p;
    switch (ev.type) {
      case 'hit': burst(ev.x, ev.y, 3, [1, 0.8, 0.9], 3.2, 0.34, 0.35, { kind: 2, a: 1 }); break;
      case 'clink': burst(ev.x, ev.y, 4, [0.8, 0.97, 1], 4, 0.3, 0.3, { kind: 2 }); break;
      case 'shieldBreak': burst(ev.x, ev.y, 14, [0.75, 0.95, 1], 5.5, 0.4, 0.6, { kind: 2, grav: -3 }); cam.shake = Math.max(cam.shake, 0.35); break;
      case 'kill': {
        const col = C(ENEMY_COLORS[ev.what] || '#ff4fd0'); const big = ev.boss || ev.what === 'bloomer';
        burst(ev.x, ev.y, big ? 36 : 9, col, big ? 7 : 3.8, big ? 0.7 : 0.42, big ? 1.1 : 0.55, { kind: 0, a: 0.9 });
        burst(ev.x, ev.y, big ? 14 : 4, [1, 1, 1], 3, 0.22, 0.6, { kind: 2 });
        if (big) cam.shake = Math.max(cam.shake, 0.8);
        break; }
      case 'mote': burst(ev.x, ev.y, 2, [1, 0.92, 0.55], 1.6, 0.26, 0.5, { kind: 2, up: 1.4 }); break;
      case 'hurt': burst(p.x, p.y, 16, [1, 0.35, 0.4], 5.5, 0.5, 0.7, { kind: 0 }); cam.shake = 1.0; flash = 1; lastHurt = time; break;
      case 'pulse': { const r = rings.find((x) => x.age >= 1) || rings[0]; r.age = 0; r.r = ev.r; r.mesh.position.set(ev.x, 0.06, ev.y); burst(ev.x, ev.y, 26, [0.7, 0.95, 1], ev.r * 1.5, 0.5, 0.9, { kind: 0, drag: 2.6 }); cam.shake = Math.max(cam.shake, 0.3); break; }
      case 'levelup': for (let i = 0; i < 24; i++) burst(p.x, p.y, 1, [1, 0.9, 0.5], 4.5, 0.4, 0.9, { kind: 2, dir: (i / 24) * TAU, spread: 0.1, up: 0.2 }); break;
      case 'pick': burst(p.x, p.y, 18, [1, 0.8, 0.9], 3.5, 0.4, 0.8, { kind: 2 }); break;
      case 'ember': burst(ev.x, ev.y, 60, [1, 0.62, 0.25], 6, 0.9, 1.6, { kind: 0, grav: 1.5, up: 1.2 }); burst(ev.x, ev.y, 30, [1, 0.9, 0.6], 4, 0.45, 1.8, { kind: 2, up: 1.5 }); cam.shake = Math.max(cam.shake, 0.5); break;
      case 'split': burst(ev.x, ev.y, 10, [0.7, 0.45, 1], 3, 0.5, 0.5, { kind: 0 }); break;
      case 'spit': burst(ev.x, ev.y, 5, [0.8, 1, 0.4], 2.2, 0.38, 0.4, { kind: 0 }); break;
      case 'aim': burst(ev.x, ev.y, 6, [1, 1, 1], 2, 0.3, 0.35, { kind: 2 }); break;
      case 'dash': burst(ev.x, ev.y, 7, [1, 0.6, 0.3], 2.6, 0.42, 0.4, { kind: 0 }); break;
      case 'shotPop': burst(ev.x, ev.y, 5, [0.8, 1, 0.5], 2.8, 0.3, 0.35, { kind: 2 }); break;
      case 'clear': for (let i = 0; i < 70; i++) burst((Math.random() - 0.5) * 18 + p.x, (Math.random() - 0.5) * 22 + p.y, 1, [0.8, 0.95, 1], 0.6, 0.55, 2.4, { kind: 1, up: 3, grow: 0.2, a: 0.5, drag: 0.4 }); break;
      case 'dead': burst(p.x, p.y, 40, [1, 0.5, 0.55], 4, 0.6, 1.3, { kind: 0 }); cam.shake = 1.2; break;
      default: break;
    }
  }

  // ── per-frame sync ──
  const _c = new THREE.Color();
  function writeCreature(group, i, e, alpha, sim, big) {
    const g = groups[group]; const mesh = g.mesh;
    const ex = e.px === undefined ? e.x : lerp(e.px, e.x, alpha), ez = e.py === undefined ? e.y : lerp(e.py, e.y, alpha);
    const vx = e.vx, vy = e.vy; const sp = Math.hypot(vx, vy);
    if (e.type === 'darter' && (e.st === 1 || e.st === 2)) e._hd = Math.atan2(e.dx, e.dy);
    else if (e.type === 'singer' || e.type === 'spitter' || e.type === 'mama') e._hd = Math.atan2(sim.p.x - e.x, sim.p.y - e.y);
    else if (sp > 0.2) e._hd = Math.atan2(vx, vy);
    else if (e._hd === undefined) e._hd = e.ph;
    const fade = Math.min(1, e.age / 0.45 + 0.001), sh = SHAPE[e.type], base = MODEL_R[sh] * (big ? 1 : 1);
    const s = (e.r / base) * (0.35 + 0.65 * fade) * (e.type === 'glasshell' ? 1.05 : 1);
    const bob = Math.sin(time * 1.6 + e.ph) * 0.06;
    dummy.position.set(ex, 0.55 + bob + (e.type === 'urchin' ? -0.2 : 0), ez); dummy.rotation.set(0, e._hd, 0); dummy.scale.setScalar(s); dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    const col = hex(ENEMY_COLORS[e.type] || '#ff4fd0'); const ca = mesh.geometry.attributes.iColor, da = mesh.geometry.attributes.iData;
    ca.setXYZ(i, col[0], col[1], col[2]);
    da.setXYZW(i, e.ph, Math.min(1, Math.max(0, e.calm)), Math.max(0, e.flash), e.shield ? 1 + Math.min(1, (e.cracks || 0) / 5) : 0);
    return { x: ex, z: ez, col, s };
  }

  function sync(sim, alpha, dt, view = {}) {
    time += dt; reduced = !!view.reduced;
    const st = sim.stats, p = sim.p;
    const px = p.px === undefined ? p.x : lerp(p.px, p.x, alpha), pz = p.py === undefined ? p.y : lerp(p.py, p.y, alpha);
    // Plink's light radius is her Glow (pips): the light is the health bar
    const frac = st.maxPips ? p.pips / st.maxPips : 1;
    const poolR = (3.4 + 3.6 * Math.sqrt(Math.max(0.05, frac))) * pal.pool * (view.titleDim ? 1.2 : 1);
    ground.uniforms.uTime.value = time; ground.uniforms.uPlayer.value.set(px, pz); ground.uniforms.uPoolR.value = poolR; ground.uniforms.uArena.value = ARENA_R;
    ground.uniforms.uFlash.value = flash * 0.5; flash = Math.max(0, flash - dt * 2.5);
    if (scenery) { const u = scenery.mat.uniforms; u.uTime.value = time; u.uPlayer.value.set(px, pz); u.uPoolR.value = poolR; }
    for (const g of Object.values(groups)) { g.n = 0; }
    for (const sh of Object.values(groups)) { const u = sh.mesh.material.uniforms; u.uTime.value = time; }
    toy.uniforms.uTime.value = time;

    glow.begin();
    // enemies
    const haloCol = [];
    for (const e of sim.enemies) {
      if (e.dead) continue;
      const sh = SHAPE[e.type]; const big = e.type === 'bloomer' || e.type === 'mama';
      const key = big ? 'big' : sh; const g = groups[key]; if (g.n >= (big ? 12 : MAX_PER)) continue;
      const w = writeCreature(key, g.n++, e, alpha, sim, big);
      const calm = Math.min(1, e.calm), col = w.col;
      const hr = e.r * (e.type === 'swarmlet' ? 5 : 4.2);
      glow.add(w.x, 0.3, w.z, hr, lerp(col[0], 0.5, calm), lerp(col[1], 0.85, calm), lerp(col[2], 1, calm), 0.34 + Math.max(0, e.flash) * 0.45, 0);
      if (e.type === 'darter' && e.st === 1) glow.add(w.x, 0.8, w.z, 1.7, 1, 1, 1, 0.6 + 0.4 * Math.sin(time * 30), 0);
    }
    for (const g of Object.values(groups)) { g.mesh.count = g.n; g.mesh.instanceMatrix.needsUpdate = true; g.mesh.geometry.attributes.iColor.needsUpdate = true; g.mesh.geometry.attributes.iData.needsUpdate = true; }

    // telegraph lines for darters in their aim state, sweep bands
    let li = 0; aimLines.forEach((m) => { m.visible = false; });
    for (const e of sim.enemies) {
      if (e.type === 'darter' && e.st === 1 && !e.dead && li < aimLines.length) {
        const m = aimLines[li++]; const len = 8.5, a = Math.atan2(-e.dy, e.dx);
        const ex = e.px === undefined ? e.x : lerp(e.px, e.x, alpha), ez = e.py === undefined ? e.y : lerp(e.py, e.y, alpha);
        m.position.set(ex + e.dx * len / 2, 0.07, ez + e.dy * len / 2); m.rotation.set(0, a, 0); m.scale.set(len, 1, 1.2);
        m.material.uniforms.uA.value = Math.min(1, Math.max(0, 1 - e.tm / 0.95)); m.material.uniforms.uColor.value.setRGB(1, 0.5, 0.35); m.material.uniforms.uTime.value = time; m.visible = true;
      }
    }
    sweepBands.forEach((m) => { m.visible = false; });
    sim.sweeps.forEach((w, i) => { if (i > 2) return; const m = sweepBands[i]; m.position.set(w.x, 0.075, w.y); m.rotation.set(0, Math.atan2(-Math.sin(w.a), Math.cos(w.a)), 0); m.scale.set(70, 1, w.w); m.material.uniforms.uA.value = w.state === 2 ? 1 : 0; m.material.uniforms.uTime.value = time; m.material.uniforms.uColor.value.setRGB(w.state === 2 ? 1.0 : 0.38, w.state === 2 ? 0.5 : 0.28, w.state === 2 ? 0.35 : 0.85); m.visible = true; });

    // Plink
    const hdTarget = Math.atan2(p.vx, p.vy);
    const spd = Math.hypot(p.vx, p.vy);
    P.spd += (Math.min(1, spd / 6) - P.spd) * Math.min(1, dt * 8);
    if (spd > 0.5) { let d = hdTarget - P.hd; d = Math.atan2(Math.sin(d), Math.cos(d)); P.hd += d * Math.min(1, dt * 10); P.roll += (-d * 0.7 - P.roll) * Math.min(1, dt * 8); } else P.roll *= 0.9;
    plink.position.set(px, 0.62 + Math.sin(time * 2.2) * 0.04, pz); plink.rotation.set(0, P.hd, P.roll);
    const hurtFlash = p.iframes > 0 ? (Math.sin(time * 40) > 0 ? 1 : 0.3) : 0;
    toy.uniforms.uHurt.value = Math.max(0, hurtFlash * (time - lastHurt < 1.2 ? 1 : 0)); toy.uniforms.uSpeed.value = P.spd; toy.uniforms.uGlow.value = 0.55 + 0.45 * frac;
    // Dennis looks at the nearest enemy and blinks
    let nearest = null, nd = 1e9; for (const e of sim.enemies) { if (e.dead) continue; const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2; if (d < nd) { nd = d; nearest = e; } }
    P.nextBlink -= dt; if (P.nextBlink < 0) { P.blink = 0.14; P.nextBlink = 1.5 + Math.random() * 3; } P.blink = Math.max(0, P.blink - dt);
    let lx = 0, lz = 0.7; if (nearest) { const dx = nearest.x - p.x, dz = nearest.y - p.y, m = Math.hypot(dx, dz) || 1; const ca = Math.cos(-P.hd), sa = Math.sin(-P.hd); lx = (dx / m) * ca - (dz / m) * sa; lz = (dx / m) * sa + (dz / m) * ca; }
    for (const [pp, sx] of [[pupilL, -1], [pupilR, 1]]) { pp.position.set(sx * 0.07 + lx * 0.03, 0.27 + 0.02, 0.1 + lz * 0.03); pp.scale.y = P.blink > 0 ? 0.15 : 1; }
    // lure glow and Plink's aura
    const lureX = px + Math.sin(P.hd) * 0.95, lureZ = pz + Math.cos(P.hd) * 0.95;
    const pcol = hex(pal.glowTint);
    glow.add(lureX, 1.0, lureZ, 1.5 + Math.sin(time * 3) * 0.15, 1, 0.92, 0.55, 0.6, 0);
    glow.add(px, 0.7, pz, poolR * 0.5, pcol[0], pcol[1] * 0.92, pcol[2] * 0.84, 0.07, 0);

    // bolts, orbs, sparks, motes
    for (const b of sim.bolts) { const x = b.px === undefined ? b.x : lerp(b.px, b.x, alpha), z = b.py === undefined ? b.y : lerp(b.py, b.y, alpha);
      glow.add(x, 0.8, z, 0.36, 1, 0.95, 0.75, 1, 1); glow.add(x, 0.8, z, 1.0, 1, 0.78, 0.5, 0.6, 0);
      glow.add(x - b.vx * 0.03, 0.8, z - b.vy * 0.03, 0.34, 1, 0.8, 0.6, 0.7, 1); glow.add(x - b.vx * 0.06, 0.8, z - b.vy * 0.06, 0.24, 1, 0.7, 0.5, 0.5, 1); }
    for (const s of sim.shots) { const x = s.px === undefined ? s.x : lerp(s.px, s.x, alpha), z = s.py === undefined ? s.y : lerp(s.py, s.y, alpha);
      // hostile shots are hollow lime RINGS with a dim core (never white): Plink's own bolts are small solid white-gold dots
      const pulse = 0.85 + 0.15 * Math.sin(time * 12 + s.id); glow.add(x, 0.8, z, 1.1 * pulse, 0.62, 1, 0.12, 1, 3); glow.add(x, 0.8, z, 0.55, 0.5, 0.95, 0.1, 0.55, 0); glow.add(x, 0.8, z, 2.0, 0.45, 0.95, 0.1, 0.4, 0); }
    if (st.orbs) for (let i = 0; i < st.orbs; i++) { const a = p.orbA - (1 - alpha) * PLAYER.orbitSpeed * DT + (i / st.orbs) * TAU; const x = px + Math.cos(a) * PLAYER.orbitR, z = pz + Math.sin(a) * PLAYER.orbitR;
      glow.add(x, 0.8, z, 0.5, 1, 0.9, 0.55, 1, 1); glow.add(x, 0.8, z, 1.4, 1, 0.7, 0.4, 0.55, 0); }
    for (const m of sim.motes) { const x = m.px === undefined ? m.x : lerp(m.px, m.x, alpha), z = m.py === undefined ? m.y : lerp(m.py, m.y, alpha);
      if (m.v <= 0) continue; const tw = 0.75 + 0.25 * Math.sin(time * 7 + m.id); glow.add(x, 0.6, z, 0.46 * tw + Math.min(0.3, m.v * 0.1), 1, 0.9, 0.5, 1, 2); glow.add(x, 0.5, z, 1.0, 1, 0.78, 0.35, 0.35, 0); }

    // embers and the Hush
    if (depthDef && depthDef.mode === 'hearth') {
      let lit = 0;
      sim.embers.forEach((em, i) => { if (em.lit) lit++;
        const mesh = emberMeshes[i], dec = emberDecals[i];
        mesh.position.set(em.x, 0.05, em.y); mesh.scale.setScalar(1.2); mesh.material.uniforms.uTime.value = time; mesh.material.uniforms.uLit.value = em.lit ? 1 : 0; mesh.material.uniforms.uProg.value = em.p;
        dec.position.set(em.x, 0.07, em.y); dec.scale.set(5, 1, 5); dec.material.uniforms.uA.value = em.lit ? 1 : em.p; dec.material.uniforms.uB.value = em.lit ? 1 : (em.near ? 0.35 : 0); dec.material.uniforms.uColor.value.setRGB(1, 0.62, 0.28);
        ground.uniforms.uEmber.value[i].set(em.x, em.y, 0, em.lit ? 1 : em.p * 0.5);
        glow.add(em.x, 0.9, em.y, em.lit ? 5.5 : 2.4 + em.p * 2, 1, 0.55, 0.22, em.lit ? 0.85 : 0.12 + em.p * 0.6, 0);
        if (em.lit && Math.random() < 0.5) parts.push({ x: em.x + (Math.random() - 0.5), y: 0.5, z: em.y + (Math.random() - 0.5), vx: (Math.random() - 0.5) * 0.4, vy: 1.4, vz: (Math.random() - 0.5) * 0.4, life: 1.6, max: 1.6, size: 0.4, grow: -0.1, r: 1, g: 0.7, b: 0.3, a: 0.8, kind: 2, drag: 0.5, grav: 0 });
      });
      const warm = lit / 3 + (sim.result === 'clear' ? 0.2 : 0);
      hushMat.uniforms.uWarm.value = Math.min(1, warm); hushMat.uniforms.uTime.value = time;
      const breathe = 1 + Math.sin(time * 0.55) * 0.025; hushMesh.scale.set(breathe, 1 + Math.sin(time * 0.55) * 0.05, breathe); hushHead.scale.setScalar(breathe);
      if (lit >= 2) { const o = 0.5 + 0.4 * Math.sin(time * 0.9); glow.add(-2.2, 1.6, -22.6, 2.4, 1, 0.75, 0.4, o, 0); glow.add(2.2, 1.6, -22.6, 2.4, 1, 0.75, 0.4, o, 0); }
    }

    // pulse rings, charge ring
    rings.forEach((r) => { if (r.age < 1) { r.age += dt / 0.7; const m = r.mesh; m.visible = r.age < 1; m.scale.set(r.r * 2.2, 1, r.r * 2.2); m.material.uniforms.uA.value = Math.min(1, r.age); m.material.uniforms.uColor.value.setRGB(0.55, 0.9, 1); } else r.mesh.visible = false; });
    const showCharge = st.pulseOn && p.charge > 0.03 && !sim.result;
    chargeRing.visible = showCharge || (depthDef && depthDef.mode === 'hearth' && p.still);
    if (chargeRing.visible) { chargeRing.position.set(px, 0.08, pz); chargeRing.scale.set(3.2, 1, 3.2); chargeRing.material.uniforms.uA.value = p.charge; chargeRing.material.uniforms.uB.value = p.charge > 0.93 ? 1 : 0; chargeRing.material.uniforms.uColor.value.setRGB(0.6, 0.95, 1); }

    // particles and snow
    const snowCol = hex(pal.snow);
    const drift = sim.flow;
    for (let si = 0; si < T.snow; si++) { const s = snow[si]; s.x += (drift.x * 0.35 + Math.sin(time * 0.3 + s.ph) * 0.12) * dt; s.z += (drift.y * 0.35 + 0.3 * s.s) * dt; s.y += Math.sin(time * 0.5 + s.ph) * 0.05 * dt;
      const dx = s.x - cam.x, dz = s.z - cam.z; if (dx > 15) s.x -= 30; else if (dx < -15) s.x += 30; if (dz > 17) s.z -= 34; else if (dz < -17) s.z += 34;
      glow.add(s.x, s.y, s.z, s.s * 1.6, snowCol[0], snowCol[1], snowCol[2], 0.45, 0); }
    for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.life -= dt; if (q.life <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
      const k = Math.exp(-q.drag * dt); q.vx *= k; q.vz *= k; q.vy = q.vy * k + q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < 0.05) { q.y = 0.05; q.vy = 0; }
      const t = q.life / q.max; glow.add(q.x, q.y, q.z, Math.max(0.05, q.size * (1 + q.grow * (1 - t))), q.r, q.g, q.b, q.a * Math.min(1, t * 2.2), q.kind); }
    glow.end();
    const endK = view.ending || 0; cam.pull += (endK - cam.pull) * Math.min(1, dt * 0.8);
    if (endK > 0) { const n = Math.random() < 0.5 ? 2 : 1; for (let i = 0; i < n; i++) parts.push({ x: (Math.random() - 0.5) * 30, y: 0.3, z: (Math.random() - 0.5) * 30, vx: 0, vy: 1.2 + Math.random(), vz: 0, life: 3, max: 3, size: 0.5, grow: -0.3, r: 1, g: 0.78, b: 0.42, a: 0.8, kind: 2, drag: 0.1, grav: 0 }); }
    placeCamera(px, pz, dt);
  }

  const _v = new THREE.Vector3();
  /** world (x, z) → CSS pixels; behind is true when the point is behind the camera */
  function project(x, z) { _v.set(x, 0.5, z).project(camera); return { x: (_v.x * 0.5 + 0.5) * W, y: (-_v.y * 0.5 + 0.5) * H, behind: _v.z > 1 }; }
  function setTier(name) {
    if (!TIERS[name]) return; tierName = name; T = { ...TIERS[name] };
    ground.defines.FBM_OCT = T.fbm; ground.needsUpdate = true; ground.uniforms.uCaustic.value = T.fbm > 2 && pal ? pal.caustic : 0;
    if (depthDef) loadDepth(depthDef); resize(W, H);
  }
  function setDprCap(c) { dprCap = c; resize(W, H); }
  function render() { renderer.render(scene, camera); stats.calls = renderer.info.render.calls; stats.tris = renderer.info.render.triangles; }
  function dispose() { renderer.dispose(); }
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';

  resize(canvas.clientWidth || 390, canvas.clientHeight || 664);
  return { renderer, scene, camera, project, setTier, setDprCap, loadDepth, sync, render, resize, fxEvent, dispose, stats, gpu, tier: tierName, shake: (m) => { cam.shake = Math.max(cam.shake, m); }, setReduced: (r) => { reduced = r; }, get time() { return time; } };
}
