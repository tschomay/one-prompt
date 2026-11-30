// Builds and animates one diorama from a parsed level. Logic coordinates (tile units, origin at the
// grid corner) map to world coordinates by centring the grid on the origin.
import * as THREE from 'three';
import { SHAPES, xz } from '../logic/level.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { THEMES, toon, rng, basic } from './materials.js';
import * as P from './props.js';
import { makeDot, animateDot, makeHorace, animateHorace, makeGloria, animateFlower, makeAmbrose, animateAmbrose, makeSprout } from './characters.js';

const PROXY_LAYER = 1;

/**
 * Merge every static mesh into one mesh per (material, attribute layout, shadow flags, layers).
 * Cuts draw calls by ~4x; dynamic things (Dot, sprouts, ice, friends, the goal) stay separate.
 */
function mergeStatic(root, target) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  root.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone());
    g.applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    g.clearGroups();
    const attrs = Object.keys(g.attributes).sort().join(',');
    const key = `${o.material.uuid}|${attrs}|${o.castShadow}|${o.receiveShadow}|${o.layers.mask}`;
    if (!buckets.has(key)) buckets.set(key, { mat: o.material, list: [], cast: o.castShadow, receive: o.receiveShadow, layers: o.layers.mask });
    buckets.get(key).list.push(g);
  });
  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.list, false);
    b.list.forEach((g) => g.dispose());
    if (!merged) continue;
    const m = new THREE.Mesh(merged, b.mat);
    m.castShadow = b.cast;
    m.receiveShadow = b.receive;
    m.layers.mask = b.layers;
    target.add(m);
  }
  root.traverse((o) => o.geometry?.dispose());
}

let groundTex = new Map();
/** Soft blotchy noise so the lawn isn't a flat colour (multiplied with the theme colour). */
function groundTexture(theme) {
  if (groundTex.has(theme.name)) return groundTex.get(theme.name);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 256, 256);
  const r = rng(theme.name.length * 97 + 3);
  for (let i = 0; i < 420; i++) {
    const x = r() * 256, y = r() * 256, rad = 4 + r() * 22;
    const light = r() < 0.5;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, light ? 'rgba(255,255,220,0.14)' : 'rgba(40,80,40,0.07)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(30,70,30,0.07)' : 'rgba(255,255,220,0.1)';
    g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 2 + r() * 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.25, 0.25);
  t.colorSpace = THREE.SRGBColorSpace;
  groundTex.set(theme.name, t);
  return t;
}

let crescentTex = null;
function crescentTexture() {
  if (crescentTex) return crescentTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.shadowColor = 'rgba(180,160,255,0.9)';
  g.shadowBlur = 8;
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(32, 32, 20, 0, Math.PI * 2);
  g.fill();
  g.globalCompositeOperation = 'destination-out';
  g.shadowBlur = 0;
  g.beginPath();
  g.arc(42, 26, 18, 0, Math.PI * 2);
  g.fill();
  crescentTex = new THREE.CanvasTexture(c);
  crescentTex.colorSpace = THREE.SRGBColorSpace;
  return crescentTex;
}

const MOTE_VERT = /* glsl */ `
  uniform float uTime; uniform float uSize; attribute float aSeed;
  varying float vA;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.3 + aSeed * 6.0) * 0.4;
    p.y += mod(uTime * 0.08 + aSeed * 3.0, 2.4);
    p.z += cos(uTime * 0.25 + aSeed * 5.0) * 0.4;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vA = (0.5 + 0.5 * sin(uTime * 2.0 + aSeed * 20.0)) * smoothstep(0.0, 0.4, mod(uTime * 0.08 + aSeed * 3.0, 2.4)) * (1.0 - smoothstep(1.8, 2.4, mod(uTime * 0.08 + aSeed * 3.0, 2.4)));
    gl_PointSize = uSize * (8.0 / -mv.z) * (0.6 + aSeed);
    gl_Position = projectionMatrix * mv;
  }
`;
const MOTE_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform float uAmt; varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d) * vA * uAmt;
    gl_FragColor = vec4(uColor * a, a);
  }
`;
const proxyMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/** Invisible shadow-casting mesh for one logic shape (in logic coordinates). */
function proxyFor(shape, ox, oz) {
  let g;
  if (shape.type === 'box') {
    g = new THREE.BoxGeometry(shape.x1 - shape.x0, shape.y1 - shape.y0, shape.z1 - shape.z0);
    g.translate((shape.x0 + shape.x1) / 2 + ox, (shape.y0 + shape.y1) / 2, (shape.z0 + shape.z1) / 2 + oz);
  } else if (shape.type === 'cyl') {
    g = new THREE.CylinderGeometry(shape.r, shape.r, shape.y1 - shape.y0, 16);
    g.translate(shape.cx + ox, (shape.y0 + shape.y1) / 2, shape.cz + oz);
  } else {
    g = new THREE.SphereGeometry(1, 20, 14);
    g.scale(shape.rx, shape.ry, shape.rz);
    g.translate(shape.cx + ox, shape.cy, shape.cz + oz);
  }
  const m = new THREE.Mesh(g, proxyMat);
  m.castShadow = true;
  m.receiveShadow = false;
  m.layers.set(PROXY_LAYER);
  return m;
}

const OVERLAY_FRAG = /* glsl */ `
  uniform sampler2D tState; uniform vec2 uGrid; uniform float uTime; uniform float uNight; uniform float uAmb;
  varying vec2 vUv;
  float rbox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main() {
    vec2 g = vUv * uGrid;
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;
    vec4 s = texture2D(tState, (cell + 0.5) / uGrid);
    float d = rbox(f, vec2(0.44), 0.16);
    float inside = smoothstep(0.012, -0.012, d);
    float border = smoothstep(0.05, 0.0, abs(d + 0.025)) * inside;
    float shade = s.r * (1.0 - uNight);
    vec3 col = vec3(0.36, 0.24, 0.95);
    float glow = smoothstep(-0.44, 0.0, d);
    float a = inside * shade * 0.1 * glow + border * shade * 0.55;
    // sparkle inside shade (Dot's world)
    float sp = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
    float tw = smoothstep(0.92, 1.0, sin(uTime * 1.7 + sp * 40.0)) * step(0.5, sp);
    a += inside * shade * tw * smoothstep(0.08, 0.0, length(f - vec2(sp - 0.5, fract(sp * 7.0) - 0.5) * 0.6)) * 0.9;
    // reachable tiles: soft glow ring
    a += border * s.g * mix(0.3, 0.95, uAmb) * (1.0 - uNight);
    col = mix(col, mix(vec3(0.7, 0.62, 1.0), vec3(1.0, 0.78, 0.3), uAmb), s.g * border);
    a += inside * s.g * uAmb * 0.18 * (0.75 + 0.25 * sin(uTime * 4.0));
    col = mix(col, vec3(1.0, 0.85, 0.4), s.g * uAmb * inside * (1.0 - border));
    // hint / target pulse
    float pulse = 0.5 + 0.5 * sin(uTime * 6.0);
    col = mix(col, vec3(1.0, 0.85, 0.45), s.b);
    a = max(a, (border * 1.2 + inside * 0.25 * pulse) * s.b);
    // path preview
    col = mix(col, vec3(0.85, 0.8, 1.0), s.a);
    a = max(a, inside * s.a * 0.45);
    a *= 1.0 - uNight * 0.85;
    // faint tile corners everywhere for legibility
    vec2 c = abs(f);
    float corner = step(0.47, max(c.x, c.y)) * step(0.4, min(c.x, c.y)) * 0.08;
    gl_FragColor = vec4(col, clamp(a + corner * (1.0 - uNight), 0.0, 0.9));
  }
`;
// Fill pass: multiplies shaded tiles toward deep violet (so shade gets richer, not paler).
const TINT_FRAG = /* glsl */ `
  uniform sampler2D tState; uniform vec2 uGrid; uniform float uNight;
  varying vec2 vUv;
  float rbox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main() {
    vec2 g = vUv * uGrid;
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;
    vec4 s = texture2D(tState, (cell + 0.5) / uGrid);
    float d = rbox(f, vec2(0.45), 0.18);
    float inside = 1.0 - smoothstep(-0.02, 0.01, d);
    float k = inside * s.r * (1.0 - uNight);
    vec3 tint = mix(vec3(1.0), vec3(0.62, 0.5, 1.0), k * 0.85);
    gl_FragColor = vec4(tint, 1.0);
  }
`;
const OVERLAY_VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = vec2(uv.x, 1.0 - uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const WATER_FRAG = /* glsl */ `
  uniform float uTime; uniform vec3 uColor; varying vec2 vUv; varying vec3 vW;
  void main() {
    float w = sin(vW.x * 6.0 + uTime * 1.3) * sin(vW.z * 7.0 - uTime * 1.1);
    float glint = smoothstep(0.75, 0.95, w);
    vec3 c = mix(uColor * 0.8, uColor * 1.15, 0.5 + 0.5 * w) + glint * 0.35;
    gl_FragColor = vec4(c, 0.92);
  }
`;
const WATER_VERT = /* glsl */ `varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

export class World {
  constructor() {
    this.group = new THREE.Group();
    this.anims = [];
  }

  dispose() {
    this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.group.clear();
    this.anims = [];
  }

  /** Logic tile index → world-space centre. */
  tileCenter(i, y = 0) {
    const [x, z] = xz(this.L, i);
    return new THREE.Vector3(x + 0.5 + this.ox, y, z + 0.5 + this.oz);
  }

  build(L, chapter, opts = {}) {
    this.dispose();
    this.hideTrees = opts.hideTrees || [];
    this.L = L;
    this.chapter = chapter;
    const theme = (this.theme = THEMES[chapter] || THEMES[1]);
    this.ox = -L.W / 2;
    this.oz = -L.H / 2;
    const r = rng(L.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
    const G = this.group;
    const S = (this.staticGroup = new THREE.Group()); // merged into a few meshes at the end
    const margin = { l: 0.7, r: 0.7, back: 1.2, front: 1.2 };
    this.margin = margin;
    this.bounds = { x0: this.ox - margin.l, x1: -this.ox + margin.r, z0: this.oz - margin.back, z1: -this.oz + margin.front };

    // ---- island body
    const w = L.W + margin.l + margin.r;
    const d = L.H + margin.back + margin.front;
    const cx = this.ox - margin.l + w / 2;
    const cz = this.oz - margin.back + d / 2;
    const shape = new THREE.Shape();
    const rr = 0.7;
    const hw = w / 2, hd = d / 2;
    shape.moveTo(-hw + rr, -hd);
    shape.lineTo(hw - rr, -hd); shape.quadraticCurveTo(hw, -hd, hw, -hd + rr);
    shape.lineTo(hw, hd - rr); shape.quadraticCurveTo(hw, hd, hw - rr, hd);
    shape.lineTo(-hw + rr, hd); shape.quadraticCurveTo(-hw, hd, -hw, hd - rr);
    shape.lineTo(-hw, -hd + rr); shape.quadraticCurveTo(-hw, -hd, -hw + rr, -hd);
    const body = new THREE.ExtrudeGeometry(shape, { depth: 1.3, steps: 16, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2, curveSegments: 6 });
    body.rotateX(Math.PI / 2);
    body.computeBoundingBox();
    body.translate(cx, -0.012 - body.boundingBox.max.y, cz);
    body.computeBoundingBox();
    // strata colours: grass lip → soil → dark soil
    const pos = body.attributes.position;
    const col = new Float32Array(pos.count * 3);
    const cGrass = new THREE.Color(theme.grass2), cSoil = new THREE.Color(theme.soil), cDark = new THREE.Color(theme.soilDark), tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y > -0.1) tmp.copy(cGrass);
      else if (y > -0.2) tmp.copy(cGrass).lerp(cSoil, 0.65);
      else tmp.copy(cSoil).lerp(cDark, Math.min(1, (-y - 0.2) / 1.0)).offsetHSL(0, 0, Math.floor(-y * 6) % 2 ? 0.035 : -0.02);
      col.set([tmp.r, tmp.g, tmp.b], i * 3);
    }
    body.setAttribute('color', new THREE.BufferAttribute(col, 3));
    S.add(P.mesh(body, toon('#ffffff', { vertexColors: true })));
    // hanging rocks under the floating island
    for (let i = 0; i < 9; i++) {
      const c = new THREE.ConeGeometry(0.25 + r() * 0.45, 0.6 + r() * 1.3, 6);
      c.rotateX(Math.PI);
      c.translate(cx + (r() - 0.5) * (w - 1.2), -1.4 - r() * 0.4, cz + (r() - 0.5) * (d - 1.2));
      S.add(P.mesh(c, toon(i % 2 ? theme.soilDark : theme.soil)));
    }

    // ---- ground tiles (checker of two greens; soil, path, water handled per tile)
    const ground = new THREE.ShapeGeometry(shape, 8);
    ground.rotateX(Math.PI / 2);
    ground.scale(1.012, 1, 1.012);
    ground.translate(cx, 0.001, cz);
    // the shape's normals point down after the flip; turn them up
    ground.index && ground.setIndex(Array.from(ground.index.array).reduce((a, v, i, arr) => (i % 3 === 0 ? a.concat([arr[i], arr[i + 2], arr[i + 1]]) : a), []));
    ground.computeVertexNormals();
    S.add(P.mesh(ground, toon(theme.grass, { map: groundTexture(theme) })));
    const tileGeo = new THREE.PlaneGeometry(1, 1);
    tileGeo.rotateX(-Math.PI / 2);
    const alt = toon(theme.grass2);
    const water = [];
    L.tiles.forEach((t, i) => {
      const p = this.tileCenter(i, 0.003);
      if (t.kind === 'water') { water.push(p); return; }
      if ((t.x + t.z) % 2 === 0 && t.deco !== 'path') {
        const m = P.mesh(tileGeo, alt);
        m.position.copy(p);
        S.add(m);
      }
    });
    if (water.length) {
      this.waterMat = new THREE.ShaderMaterial({ vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(theme.water) } }, transparent: true });
      for (const p of water) {
        const wg = new THREE.PlaneGeometry(1.0, 1.0);
        wg.rotateX(-Math.PI / 2);
        const wm = new THREE.Mesh(wg, this.waterMat);
        wm.position.set(p.x, -0.06, p.z);
        wm.receiveShadow = true;
        S.add(wm);
        const bank = new THREE.BoxGeometry(1.0, 0.07, 1.0);
        const bm = P.mesh(bank, toon(theme.soilDark));
        bm.position.set(p.x, -0.1, p.z);
        S.add(bm);
      }
    }

    // ---- static props + their exact shadow proxies
    L.tiles.forEach((t, i) => {
      const p = this.tileCenter(i);
      let obj = null;
      switch (t.deco) {
        case 'hedge': case 'stone': obj = P.block(theme, t.h ?? 1, i * 13 + 3); break;
        case 'tree': obj = P.tree(theme, i * 7 + 1); break;
        case 'parasol': obj = P.parasol(i); break;
        case 'bench': obj = P.bench(); break;
        case 'path': obj = P.pathStone(i); break;
        case 'flowers': obj = P.flowers(theme, i); break;
        case 'goal': {
          obj = P.goalStone();
          this.goalMesh = obj;
          const mk = new THREE.Sprite(new THREE.SpriteMaterial({ map: crescentTexture(), color: '#e8dcff', transparent: true, depthWrite: false, depthTest: false }));
          mk.scale.setScalar(0.42);
          mk.position.y = 1.15;
          mk.renderOrder = 6;
          mk.name = 'marker';
          obj.add(mk);
          break;
        }
        default:
          if (t.kind === 'ground' && r() < 0.3) obj = r() < 0.75 || theme.name === 'hollow' ? P.grassTuft(theme.name === 'hollow' ? '#c9d6f0' : theme.grass2, i) : P.flowers(theme, i * 3 + 1);
          if (obj) { obj.position.x += (r() - 0.5) * 0.5; obj.position.z += (r() - 0.5) * 0.5; obj.scale.setScalar(0.7); }
      }
      if (obj) { obj.position.add(p); (t.deco === 'goal' ? G : S).add(obj); }
    });
    for (const s of L.staticShapes) S.add(proxyFor(s, this.ox, this.oz));

    // ---- decor in the margins (front/back can cast: their shadows never reach the grid)
    this.decorate(theme, r, margin);
    mergeStatic(S, G);

    // ---- dynamic objects
    this.seedViews = L.seeds.map((ti, k) => {
      const mound = P.seedMound();
      mound.position.copy(this.tileCenter(ti));
      G.add(mound);
      const flower = makeSprout(k + 3);
      flower.root.position.copy(this.tileCenter(ti));
      flower.root.scale.setScalar(0.001);
      flower.root.visible = false;
      G.add(flower.root);
      const [x, z] = xz(L, ti);
      const proxies = SHAPES.sunflower(x, z).map((s) => proxyFor(s, this.ox, this.oz));
      proxies.forEach((pm) => { pm.visible = false; G.add(pm); });
      return { mound, flower, proxies, grown: false };
    });
    this.iceViews = L.ice.map((ic, k) => {
      const v = P.iceBlock(ic.h, k * 5 + 2);
      v.position.copy(this.tileCenter(ic.i));
      G.add(v);
      const [x, z] = xz(L, ic.i);
      const proxies = (ic.drift ? SHAPES.drift(x, z) : SHAPES.ice(x, z)).map((s) => proxyFor(s, this.ox, this.oz));
      proxies.forEach((pm) => G.add(pm));
      return { mesh: v, proxies, melted: false };
    });
    this.gloria = null;
    if (L.gloria >= 0) {
      const gl = makeGloria();
      gl.root.position.copy(this.tileCenter(L.gloria));
      if (L.lean) gl.leanDir.set(L.lean.dx, 0, L.lean.dz);
      G.add(gl.root);
      const [x, z] = xz(L, L.gloria);
      gl.proxies = SHAPES.gloria(x, z, null).map((s) => proxyFor(s, this.ox, this.oz));
      gl.proxiesLean = L.lean ? SHAPES.gloria(x, z, L.lean).map((s) => proxyFor(s, this.ox, this.oz)) : [];
      gl.proxiesLean.forEach((pm) => { pm.visible = false; G.add(pm); });
      gl.proxies.forEach((pm) => G.add(pm));
      gl.pick = this.pickBox(gl.root.position, 0.5, 2.2);
      this.gloria = gl;
    }
    this.ambrose = null;
    if (L.start.amb >= 0) {
      const a = makeAmbrose();
      a.root.position.copy(this.tileCenter(L.start.amb));
      G.add(a.root);
      a.proxy = proxyFor(SHAPES.ambrose(0, 0)[0], -0.5, -0.5);
      a.root.add(a.proxy);
      a.pick = this.pickBox(new THREE.Vector3(), 0.55, 1.0);
      a.root.add(a.pick);
      this.ambrose = a;
    }

    // ---- Dot
    this.dot = makeDot();
    this.dot.root.scale.setScalar(1.3);
    this.dot.root.position.copy(this.tileCenter(L.start.dot));
    G.add(this.dot.root);

    // ---- overlay
    this.ovData = new Uint8Array(L.W * L.H * 4);
    this.ovCur = new Float32Array(L.W * L.H * 4);
    this.ovTarget = new Float32Array(L.W * L.H * 4);
    this.ovTex = new THREE.DataTexture(this.ovData, L.W, L.H, THREE.RGBAFormat);
    this.ovTex.minFilter = this.ovTex.magFilter = THREE.NearestFilter;
    this.ovTex.needsUpdate = true;
    this.ovU = { tState: { value: this.ovTex }, uGrid: { value: new THREE.Vector2(L.W, L.H) }, uTime: { value: 0 }, uNight: { value: 0 }, uAmb: { value: 0 } };
    const og = new THREE.PlaneGeometry(L.W, L.H);
    og.rotateX(-Math.PI / 2);
    this.overlay = new THREE.Mesh(og, new THREE.ShaderMaterial({ vertexShader: OVERLAY_VERT, fragmentShader: OVERLAY_FRAG, uniforms: this.ovU, transparent: true, depthWrite: false }));
    this.overlay.position.set(0, 0.012, 0);
    this.overlay.renderOrder = 3;
    G.add(this.overlay);
    const tintMat = new THREE.ShaderMaterial({
      vertexShader: OVERLAY_VERT, fragmentShader: TINT_FRAG, uniforms: this.ovU, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendEquation: THREE.AddEquation,
    });
    this.tint = new THREE.Mesh(og, tintMat);
    this.tint.position.set(0, 0.008, 0);
    this.tint.renderOrder = 2;
    G.add(this.tint);

    // ---- drifting motes: pollen in daylight, fireflies at night
    const nM = 46;
    const mp = new Float32Array(nM * 3);
    const ms = new Float32Array(nM);
    for (let i = 0; i < nM; i++) {
      mp.set([this.bounds.x0 + r() * (this.bounds.x1 - this.bounds.x0), 0.1 + r() * 0.4, this.bounds.z0 + r() * (this.bounds.z1 - this.bounds.z0)], i * 3);
      ms[i] = r();
    }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
    mg.setAttribute('aSeed', new THREE.BufferAttribute(ms, 1));
    this.moteU = { uTime: { value: 0 }, uSize: { value: 22 }, uColor: { value: new THREE.Color('#fff1b8') }, uAmt: { value: 0.9 } };
    this.motes = new THREE.Points(mg, new THREE.ShaderMaterial({ vertexShader: MOTE_VERT, fragmentShader: MOTE_FRAG, uniforms: this.moteU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.motes.frustumCulled = false;
    G.add(this.motes);

    // ---- ground pick plane
    this.pickPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    return this;
  }

  pickBox(pos, r, h) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(r * 2, h, r * 2), new THREE.MeshBasicMaterial({ visible: false }));
    m.position.copy(pos);
    m.position.y += h / 2;
    this.group.add(m);
    return m;
  }

  decorate(theme, r, margin) {
    const G = this.staticGroup;
    const L = this.L;
    const zBack = this.oz - margin.back * 0.55;
    const zFront = -this.oz + 0.45;
    const add = (obj, x, z, cast) => {
      obj.position.set(x, 0, z);
      if (cast) obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.layers.enable(PROXY_LAYER); } });
      G.add(obj);
    };
    // back row: little things along the far edge
    for (let x = this.ox + 0.3; x < -this.ox - 0.2; x += 0.55 + r() * 0.5) {
      const k = r();
      if (theme.name === 'garden') add(k < 0.5 ? P.flowers(theme, x * 9) : P.grassTuft(theme.grass2, x * 7), x, zBack + (r() - 0.5) * 0.2, false);
      else if (theme.name === 'patch') { const post = P.mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.5, 6), toon('#9c6b3a')); post.geometry.translate(0, 0.25, 0); add(post, x, zBack, false); }
      else if (theme.name === 'hollow') { const s = P.mesh(new THREE.SphereGeometry(0.18 + r() * 0.12, 8, 5), toon('#f4f8ff')); s.scale.y = 0.45; add(s, x, zBack, false); }
      else add(P.grassTuft(theme.grass2, x * 13), x, zBack, false);
    }
    if (theme.name === 'patch') {
      const rail = P.mesh(new THREE.BoxGeometry(L.W + 0.6, 0.05, 0.04), toon('#b9864f'));
      rail.position.set(0, 0.38, zBack);
      G.add(rail);
    }
    // front margin: a few tufts/flowers (characters stand here too)
    for (let i = 0; i < 6; i++) {
      const x = this.ox + r() * L.W;
      const z = zFront + 0.2 + r() * (margin.front - 0.6);
      add(theme.name === 'hollow' ? P.mesh(new THREE.SphereGeometry(0.12, 6, 4), toon('#f4f8ff')) : P.grassTuft(theme.grass2, i * 31), x, z, false);
    }
    // a couple of back-corner trees frame the scene
    this.backTrees = [];
    for (const s of [-1, 1]) {
      if ((this.hideTrees || []).includes(s < 0 ? 'left' : 'right')) continue;
      const t = P.tree(theme, s > 0 ? 91 : 37);
      t.scale.setScalar(0.85);
      add(t, s * (-this.ox + margin.l * 0.35), this.oz - margin.back * 0.5, true);
      this.backTrees.push(t);
    }
  }

  /** Place a story character (e.g. Horace) in the front margin. */
  placeHorace() {
    const h = makeHorace();
    // back-left corner, where captions never cover him; his shadow stays in the back margin
    h.root.position.set(this.ox - this.margin.l * 0.2, 0, this.oz - this.margin.back * 0.45);
    h.root.scale.setScalar(1.3);
    h.root.rotation.y = 0.35;
    h.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.layers.enable(PROXY_LAYER); } });
    this.group.add(h.root);
    this.horace = h;
    return h;
  }

  // ------------------------------------------------------------------ state sync

  /** Snap or animate visuals to a logic state. */
  sync(state, { animate = true } = {}) {
    const L = this.L;
    this.seedViews.forEach((v, k) => {
      const grown = ((state.grown >>> k) & 1) === 1;
      if (grown === v.grown) return;
      v.grown = grown;
      v.proxies.forEach((p) => (p.visible = grown));
      v.flower.root.visible = true;
      if (grown && animate) {
        this.tween(0.9, (t) => {
          v.flower.root.scale.set(easeOutBack(t), easeOutBack(Math.min(1, t * 1.2)), easeOutBack(t));
          v.mound.scale.setScalar(1 - t * 0.6);
        });
      } else {
        v.flower.root.scale.setScalar(grown ? 1 : 0.001);
        v.flower.root.visible = grown;
        v.mound.scale.setScalar(grown ? 0.4 : 1);
      }
    });
    this.iceViews.forEach((v, k) => {
      const melted = ((state.melted >>> k) & 1) === 1;
      if (melted === v.melted) return;
      v.melted = melted;
      v.proxies.forEach((p) => (p.visible = !melted));
      if (melted && animate) {
        this.tween(1.1, (t) => {
          const e = easeInOut(t);
          v.mesh.scale.set(1 - e * 0.3, Math.max(0.02, 1 - e), 1 - e * 0.3);
          v.mesh.visible = t < 1;
        });
      } else {
        v.mesh.scale.setScalar(1);
        v.mesh.visible = !melted;
      }
    });
    if (this.gloria) {
      this.gloria.leanTarget = state.lean ? 1 : 0;
      this.gloria.proxies.forEach((p) => (p.visible = !state.lean));
      this.gloria.proxiesLean.forEach((p) => (p.visible = !!state.lean));
      if (!animate) this.gloria.leanAmt = this.gloria.leanTarget;
    }
    if (this.ambrose && !animate) this.ambrose.root.position.copy(this.tileCenter(state.amb));
    if (!animate) this.dot.root.position.copy(this.tileCenter(state.dot));
  }

  /** Overlay targets: shade (R), reachable (G), hint (B), path (A); values 0..1. */
  setOverlay({ shade, reachable, hint, path }) {
    const n = this.L.W * this.L.H;
    for (let i = 0; i < n; i++) {
      const [x, z] = xz(this.L, i);
      const j = (z * this.L.W + x) * 4;
      if (shade) this.ovTarget[j] = shade[i] ? 1 : 0;
      if (reachable) this.ovTarget[j + 1] = reachable.has(i) ? 1 : 0;
      if (hint !== undefined) this.ovTarget[j + 2] = hint === i ? 1 : 0;
      if (path !== undefined) this.ovTarget[j + 3] = path && path.includes(i) ? 1 : 0;
    }
  }

  /** A little burst of sparkles (solves, sprouts). */
  burst(pos, color = '#ffe9a8', n = 20) {
    if (!this.sparkTex) {
      const c = document.createElement('canvas');
      c.width = c.height = 32;
      const g = c.getContext('2d');
      const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      grd.addColorStop(0, 'rgba(255,255,255,1)');
      grd.addColorStop(0.4, 'rgba(255,255,255,0.6)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 32, 32);
      this.sparkTex = new THREE.CanvasTexture(c);
    }
    const mat = new THREE.SpriteMaterial({ map: this.sparkTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const parts = [];
    for (let i = 0; i < n; i++) {
      const sp = new THREE.Sprite(mat);
      sp.position.copy(pos);
      sp.scale.setScalar(0.12 + Math.random() * 0.12);
      const a = Math.random() * Math.PI * 2;
      const v = new THREE.Vector3(Math.cos(a) * (0.6 + Math.random()), 1.5 + Math.random() * 2, Math.sin(a) * (0.6 + Math.random()));
      parts.push({ sp, v });
      this.group.add(sp);
    }
    this.tween(1.3, (k) => {
      for (const p of parts) {
        p.sp.position.addScaledVector(p.v, 0.016);
        p.v.y -= 0.06;
      }
      mat.opacity = 1 - k;
    }, () => { parts.forEach((p) => this.group.remove(p.sp)); mat.dispose(); });
  }

  tween(dur, fn, done) {
    this.anims.push({ t: 0, dur, fn, done });
  }

  update(dt, t, sunDir, reduced) {
    for (let i = this.anims.length - 1; i >= 0; i--) {
      const a = this.anims[i];
      a.t += dt;
      const k = Math.min(1, a.t / a.dur);
      a.fn(k);
      if (k >= 1) { this.anims.splice(i, 1); a.done?.(); }
    }
    // overlay easing
    const n = this.ovCur.length;
    const kk = 1 - Math.exp(-dt * 10);
    for (let i = 0; i < n; i++) {
      this.ovCur[i] += (this.ovTarget[i] - this.ovCur[i]) * kk;
      this.ovData[i] = Math.round(this.ovCur[i] * 255);
    }
    this.ovTex.needsUpdate = true;
    this.ovU.uTime.value = t;
    if (this.moteU) {
      this.moteU.uTime.value = t;
      const night = this.ovU.uNight.value;
      this.moteU.uColor.value.set(night > 0.5 ? '#c8ff8a' : '#fff1b8');
      this.moteU.uAmt.value = reduced ? 0.4 : 0.9;
    }
    if (this.waterMat) this.waterMat.uniforms.uTime.value = t;
    animateDot(this.dot, dt, t, reduced);
    if (this.horace) animateHorace(this.horace, dt, t, reduced);
    const sd = new THREE.Vector3(...sunDir);
    if (this.gloria) animateFlower(this.gloria, dt, t, sd, reduced);
    for (const v of this.seedViews) if (v.grown || v.flower.root.visible) animateFlower(v.flower, dt, t, sd, reduced);
    if (this.ambrose) animateAmbrose(this.ambrose, dt, t, reduced);
    if (this.goalMesh) {
      const inlay = this.goalMesh.getObjectByName('inlay');
      inlay.material.opacity = 0.75 + 0.25 * Math.sin(t * 2.5);
      const mk = this.goalMesh.getObjectByName('marker');
      if (mk) { mk.position.y = 1.0 + (reduced ? 0 : Math.sin(t * 2.2) * 0.08); mk.material.opacity = 1 - this.ovU.uNight.value; }
    }
  }
}
