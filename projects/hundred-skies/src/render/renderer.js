// The renderer reads the simulation and draws it. It never changes the sim.
// Layers (camera looks down -z): the ground far below (z −1600), cloud billboards (z −1200…−120), the play layer (z 0).
import * as THREE from 'three';
import { W, H } from '../logic/config.js';
import { tailLength, BK, beamHarmEnd } from '../logic/sim.js';
import { BULLET_COLS, OUTLINE, ACT_PAL, HOME_PAL, hex } from './palettes.js';
import { groundCanvas, cloudCanvas } from './textures.js';
import { kiteGeometry, enemyGeometry, paperMaterial } from './models.js';

const TIERS = {
  low: { dpr: 1.5, clouds: 12, confetti: 260, aa: false },
  medium: { dpr: 2, clouds: 22, confetti: 420, aa: false },
  high: { dpr: 2.5, clouds: 34, confetti: 640, aa: true },
};
const MAXB = 2400, MAXBEAM = 48, MAXTAIL = 300;
const wx = (x) => x - W / 2, wy = (y) => y - H / 2;

// ---------- shaders ----------
const BULLET_VS = /* glsl */`
  attribute vec2 corner; attribute vec4 iA; attribute vec4 iB;   // iA: x, y, angle, radius · iB: kind, colour, alpha, spin
  varying vec2 vUv; varying float vKind; varying float vCol; varying float vAlpha;
  void main() {
    float r = iA.w * 2.1 * 1.5;   // drawn half again bigger than the hit radius
    float c = cos(iA.z), s = sin(iA.z);
    vec2 q = corner * r;
    vec2 p = vec2(q.x * c - q.y * s, q.x * s + q.y * c) + iA.xy;
    vUv = corner; vKind = iB.x; vCol = iB.y; vAlpha = iB.z;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 2.0, 1.0);
  }`;
const BULLET_FS = /* glsl */`
  uniform vec3 uCols[10]; uniform vec3 uOutline;
  varying vec2 vUv; varying float vKind; varying float vCol; varying float vAlpha;
  float sdCircle(vec2 p, float r) { return length(p) - r; }
  float sdHex(vec2 p, float r) { p = abs(p); return max(p.x * 0.866 + p.y * 0.5, p.y) - r; }
  float sdCapsule(vec2 p, float a, float r) { p.x = abs(p.x); p.x = max(p.x - a, 0.0); return length(p) - r; }
  float sdStar(vec2 p, float r) { float a = atan(p.y, p.x); float k = 0.65 + 0.35 * cos(a * 4.0); return length(p) - r * k; }
  float sdDrop(vec2 p, float r) { float d = length(p) - r; if (p.x > 0.0) d = max(abs(p.y) - r * (1.0 - p.x / (r * 1.9)), length(p) - r * 1.9); return d; }
  float sdDiamond(vec2 p, float r) { p = abs(p); return (p.x * 0.7 + p.y) - r; }
  void main() {
    int k = int(vKind + 0.5);
    vec2 p = vUv;   // −1..1 of a quad 2.1 radii wide
    float d;
    if (k == 1) d = sdDrop(p, 0.42);
    else if (k == 2) d = sdCapsule(p, 0.3, 0.26);
    else if (k == 3) d = sdHex(p, 0.42);
    else if (k == 4) d = sdStar(p, 0.5);
    else if (k == 7) d = sdDiamond(p, 0.42);
    else d = sdCircle(p, 0.46);
    if (d > 0.04) discard;
    vec3 col = uCols[int(vCol + 0.5)];
    float aa = 0.035;
    // outline (dark) → body (colour) → core (white)
    vec3 c = uOutline;
    float body = smoothstep(aa, -aa, d + 0.11);
    c = mix(c, col, body);
    float core = smoothstep(aa, -aa, d + (k == 5 ? 0.3 : 0.26));
    c = mix(c, vec3(1.0), core * (k == 6 ? 0.55 : 0.92));
    float a = smoothstep(aa, -aa, d - 0.02) * vAlpha;
    gl_FragColor = vec4(c, a);
  }`;

const BEAM_VS = /* glsl */`
  attribute vec2 corner; attribute vec4 iA; attribute vec4 iB;   // iA: x1,y1,x2,y2 · iB: width, active(0..1), colour, kind
  varying vec2 vUv; varying float vActive; varying float vCol; varying float vKind; varying float vLen;
  void main() {
    vec2 a = iA.xy, b = iA.zw;
    vec2 d = b - a; float L = max(length(d), 0.001); vec2 t = d / L; vec2 n = vec2(-t.y, t.x);
    float w = iB.x * (iB.y > 0.5 ? 1.0 : 0.35) + 3.0;
    vec2 p = a + t * (corner.x * 0.5 + 0.5) * L + n * corner.y * w * 0.5;
    vUv = corner; vActive = iB.y; vCol = iB.z; vKind = iB.w; vLen = L;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.5, 1.0);
  }`;
const BEAM_FS = /* glsl */`
  uniform vec3 uCols[10]; uniform vec3 uOutline; uniform float uTime;
  varying vec2 vUv; varying float vActive; varying float vCol; varying float vKind; varying float vLen;
  void main() {
    vec3 col = uCols[int(vCol + 0.5)];
    float y = abs(vUv.y);
    if (vActive < 0.5) {
      // telegraph: a thin dashed line that flickers faster as it arms
      float dash = step(0.5, fract((vUv.x * 0.5 + 0.5) * vLen / 14.0 - uTime * 3.0));
      float a = (1.0 - smoothstep(0.5, 1.0, y)) * (0.35 + 0.45 * dash) * (0.6 + 0.4 * sin(uTime * (10.0 + vActive * 30.0)));
      gl_FragColor = vec4(mix(col, vec3(1.0), 0.3), a);
      return;
    }
    if (vKind > 0.5 && vKind < 1.5) {
      // a kite string: dark line, sharp part glints
      vec3 c = mix(uOutline, col, 0.35);
      gl_FragColor = vec4(c, 1.0 - smoothstep(0.6, 1.0, y));
      return;
    }
    vec3 c = mix(uOutline, col, smoothstep(0.95, 0.7, y));
    c = mix(c, vec3(1.0), smoothstep(0.45, 0.1, y));
    gl_FragColor = vec4(c, 1.0 - smoothstep(0.9, 1.0, y));
  }`;

const CONF_VS = /* glsl */`
  attribute vec2 corner; attribute vec4 iA; attribute vec4 iB;   // iA: x,y,rot,size · iB: r,g,b,alpha
  varying vec4 vC; varying vec2 vUv;
  void main() {
    float c = cos(iA.z), s = sin(iA.z);
    vec2 q = corner * vec2(iA.w, iA.w * 0.6 * (0.4 + 0.6 * abs(sin(iA.z * 1.7))));
    vec2 p = vec2(q.x * c - q.y * s, q.x * s + q.y * c) + iA.xy;
    vC = iB; vUv = corner;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 3.0, 1.0);
  }`;
const CONF_FS = /* glsl */`
  varying vec4 vC; varying vec2 vUv;
  void main() { gl_FragColor = vec4(vC.rgb, vC.a); }`;

const CLOUD_VS = /* glsl */`
  attribute vec2 corner; attribute vec4 iA;   // x, y, z, size
  attribute float iShade;
  varying vec2 vUv; varying float vShade; varying float vDepth;
  void main() {
    vUv = corner * 0.5 + 0.5; vShade = iShade; vDepth = iA.z;
    vec4 mv = viewMatrix * vec4(iA.xyz, 1.0);
    mv.xy += corner * iA.w;
    gl_Position = projectionMatrix * mv;
  }`;
const CLOUD_FS = /* glsl */`
  uniform sampler2D uMap; uniform vec3 uCloud; uniform vec3 uShadeCol; uniform vec3 uHaze; uniform float uOpacity;
  varying vec2 vUv; varying float vShade; varying float vDepth;
  void main() {
    float a = texture2D(uMap, vUv).r;
    if (a < 0.03) discard;   // most of each quad is empty sky: skip the blend there
    float top = texture2D(uMap, vUv + vec2(-0.04, 0.05)).r;
    vec3 c = mix(uShadeCol, uCloud, clamp(0.4 + (a - top) * 2.5 + vShade * 0.3, 0.0, 1.0));
    float far = clamp(-vDepth / 1300.0, 0.0, 1.0);
    c = mix(c, uHaze, far * 0.55);
    gl_FragColor = vec4(c, a * uOpacity * (1.0 - far * 0.35));
  }`;

const GROUND_FS = /* glsl */`
  uniform sampler2D uMap; uniform vec3 uHaze; uniform vec3 uTop; uniform float uScroll; uniform float uFlash; uniform float uHazeAmt;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(uMap, vec2(vUv.x * 4.0, vUv.y * 8.0 + uScroll * 4.0)).rgb;
    c = mix(c, uHaze, uHazeAmt);
    c = mix(c, uTop, smoothstep(0.55, 1.0, vUv.y) * 0.35);
    c += uFlash * vec3(0.5, 0.5, 0.7);
    gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
  }`;
const GROUND_VS = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const TAIL_VS = /* glsl */`
  attribute vec3 color; attribute float side;
  varying vec3 vC; varying float vSide;
  void main() { vC = color; vSide = side; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const TAIL_FS = /* glsl */`
  varying vec3 vC; varying float vSide;
  void main() { float e = abs(vSide); vec3 c = mix(vC, vC * 0.55, smoothstep(0.55, 1.0, e)); gl_FragColor = vec4(c, 1.0); }`;

function quadCorners() {
  return new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]);
}
function instGeo(max, attrs) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('corner', new THREE.BufferAttribute(quadCorners(), 2));
  // three.js reads the vertex count from `position`, so the quad carries one too
  const c = quadCorners(), p3 = new Float32Array(18);
  for (let i = 0; i < 6; i++) { p3[i * 3] = c[i * 2]; p3[i * 3 + 1] = c[i * 2 + 1]; }
  g.setAttribute('position', new THREE.BufferAttribute(p3, 3));
  const out = {};
  for (const [name, size] of attrs) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(max * size), size);
    a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(name, a);
    out[name] = a;
  }
  g.instanceCount = 0;
  return { g, a: out };
}
const colArr = () => BULLET_COLS.map((c) => new THREE.Color(...hex(c)));

export class Renderer {
  constructor(canvas, tier = 'medium') {
    this.canvas = canvas;
    this.tierName = tier;
    this.T = TIERS[tier];
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: this.T.aa, alpha: false, powerPreference: 'high-performance' });
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.T.dpr));
    this.gl.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1, 10, 5000);
    this.time = 0;
    this.shake = 0;
    this.flash = 0;
    this.reducedMotion = false;
    this.actIdx = -1;
    this.enemyMeshes = new Map();
    this.extraMeshes = [];
    this.loops = [];
    this.sparks = [];
    this.build();
    this.resize();
  }

  setTier(t) {
    if (t === this.tierName) return;
    this.tierName = t; this.T = TIERS[t];
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.T.dpr));
    this.cloudsIG.instanceCount = this.T.clouds;
    this.resize();
  }

  build() {
    const s = this.scene;
    // ground
    this.groundMat = new THREE.ShaderMaterial({
      vertexShader: GROUND_VS, fragmentShader: GROUND_FS,
      uniforms: { uMap: { value: null }, uHaze: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uScroll: { value: 0 }, uFlash: { value: 0 }, uHazeAmt: { value: 0.6 } },
      depthWrite: false,
    });
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(3400, 6800), this.groundMat);
    this.ground.position.set(0, 600, -1700);
    this.ground.renderOrder = -10;
    s.add(this.ground);
    // clouds
    const tex = new THREE.CanvasTexture(cloudCanvas());
    const cg = instGeo(48, [['iA', 4], ['iShade', 1]]);
    this.cloudsIG = cg.g; this.cloudsA = cg.a;
    this.cloudMat = new THREE.ShaderMaterial({
      vertexShader: CLOUD_VS, fragmentShader: CLOUD_FS, transparent: true, depthWrite: false,
      uniforms: { uMap: { value: tex }, uCloud: { value: new THREE.Color() }, uShadeCol: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uOpacity: { value: 0.9 } },
    });
    this.clouds = new THREE.Mesh(this.cloudsIG, this.cloudMat);
    this.clouds.frustumCulled = false; this.clouds.renderOrder = -5;
    s.add(this.clouds);
    this.cloudState = [];
    for (let i = 0; i < 48; i++) this.cloudState.push(this.newCloud(true, i));
    this.cloudsIG.instanceCount = this.T.clouds;

    const cols = colArr();
    const outline = new THREE.Color(...hex(OUTLINE));
    // bullets
    const bg = instGeo(MAXB, [['iA', 4], ['iB', 4]]);
    this.bulletIG = bg.g; this.bulletA = bg.a;
    this.bulletMat = new THREE.ShaderMaterial({ vertexShader: BULLET_VS, fragmentShader: BULLET_FS, transparent: true, depthTest: false, depthWrite: false, uniforms: { uCols: { value: cols }, uOutline: { value: outline } } });
    this.bullets = new THREE.Mesh(this.bulletIG, this.bulletMat);
    this.bullets.frustumCulled = false; this.bullets.renderOrder = 30;
    s.add(this.bullets);
    // beams
    const bm = instGeo(MAXBEAM, [['iA', 4], ['iB', 4]]);
    this.beamIG = bm.g; this.beamA = bm.a;
    this.beamMat = new THREE.ShaderMaterial({ vertexShader: BEAM_VS, fragmentShader: BEAM_FS, transparent: true, depthTest: false, depthWrite: false, uniforms: { uCols: { value: cols }, uOutline: { value: outline }, uTime: { value: 0 } } });
    this.beams = new THREE.Mesh(this.beamIG, this.beamMat);
    this.beams.frustumCulled = false; this.beams.renderOrder = 25;
    s.add(this.beams);
    // confetti
    const cf = instGeo(TIERS.high.confetti, [['iA', 4], ['iB', 4]]);
    this.confIG = cf.g; this.confA = cf.a;
    this.confMat = new THREE.ShaderMaterial({ vertexShader: CONF_VS, fragmentShader: CONF_FS, transparent: true, depthTest: false, depthWrite: false });
    this.confMesh = new THREE.Mesh(this.confIG, this.confMat);
    this.confMesh.frustumCulled = false; this.confMesh.renderOrder = 40;
    s.add(this.confMesh);
    this.conf = [];
    // tail ribbon
    const tg = new THREE.BufferGeometry();
    this.tailPos = new Float32Array(MAXTAIL * 2 * 3);
    this.tailCol = new Float32Array(MAXTAIL * 2 * 3);
    this.tailSide = new Float32Array(MAXTAIL * 2);
    const idx = [];
    for (let i = 0; i < MAXTAIL - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    tg.setIndex(idx);
    tg.setAttribute('position', new THREE.BufferAttribute(this.tailPos, 3).setUsage(THREE.DynamicDrawUsage));
    tg.setAttribute('color', new THREE.BufferAttribute(this.tailCol, 3).setUsage(THREE.DynamicDrawUsage));
    tg.setAttribute('side', new THREE.BufferAttribute(this.tailSide, 1));
    for (let i = 0; i < MAXTAIL; i++) { this.tailSide[i * 2] = -1; this.tailSide[i * 2 + 1] = 1; }
    this.tailGeo = tg;
    this.tail = new THREE.Mesh(tg, new THREE.ShaderMaterial({ vertexShader: TAIL_VS, fragmentShader: TAIL_FS, side: THREE.DoubleSide, depthTest: false }));
    this.tail.frustumCulled = false; this.tail.renderOrder = 20;
    s.add(this.tail);
    // loop flashes (a ribbon that pulls tight to a knot)
    this.loopMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, side: THREE.DoubleSide });
  }

  newCloud(initial, i = 0) {
    const r = Math.random;
    const z = -150 - Math.pow(r(), 0.8) * 1050;
    const scale = 1 + -z / 520;
    return { x: (r() - 0.5) * 520 * scale, y: initial ? (r() - 0.5) * 1100 * scale : 700 * scale + r() * 300, z, size: (70 + r() * 110) * Math.min(scale, 2.6), shade: r(), i };
  }

  setAct(actIdx, home = false) {
    const key = home ? 'home' : actIdx;
    if (this.actKey === key) return;
    this.actKey = key;
    const pal = home ? HOME_PAL : ACT_PAL[actIdx];
    this.pal = pal;
    const tex = new THREE.CanvasTexture(groundCanvas(pal.ground, actIdx + 1));
    tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping;   // painted grounds are not seamless: mirroring hides every tile edge
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    if (this.groundMat.uniforms.uMap.value) this.groundMat.uniforms.uMap.value.dispose();
    this.groundMat.uniforms.uMap.value = tex;
    this.groundMat.uniforms.uHaze.value.set(pal.haze);
    this.groundMat.uniforms.uTop.value.set(pal.skyTop);
    this.groundMat.uniforms.uHazeAmt.value = pal.hazeAmt ?? 0.6;
    // on dark skies bullets get a light outline instead of a dark one
    const ol = pal.dark ? '#fff4dc' : OUTLINE;
    this.bulletMat.uniforms.uOutline.value.set(ol);
    this.cloudMat.uniforms.uCloud.value.set(pal.cloud);
    this.cloudMat.uniforms.uShadeCol.value.set(pal.cloudShade);
    this.cloudMat.uniforms.uHaze.value.set(pal.haze);
    this.scene.background = new THREE.Color(pal.skyBot);
    // the kite is rebuilt in the act's light
    if (this.kite) { this.scene.remove(this.kite); this.kite.geometry.dispose(); }
    this.kiteMat = paperMaterial(pal, { back: 0.4, shade: '#8a86a8' });
    this.kite = new THREE.Mesh(kiteGeometry(pal), this.kiteMat);
    this.kite.renderOrder = 50;
    this.kite.scale.setScalar(1.2);
    this.kite.material.depthTest = false;
    this.scene.add(this.kite);
    this.outlineMat = new THREE.MeshBasicMaterial({ color: 0x1b1530, side: THREE.BackSide });
    this.enemyMat = paperMaterial(pal, { shade: pal.name === 'festival' || pal.name === 'aurora' || pal.name === 'thunder' ? '#6a6390' : '#8f86a0' });
    for (const m of this.enemyMeshes.values()) this.scene.remove(m.mesh);
    this.enemyMeshes.clear();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.gl.setSize(w, h, false);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    const cam = this.camera;
    cam.aspect = w / h;
    // Fit the 360 × 640 field: the full width, and the full height plus room for the HUD.
    const vfov = (cam.fov * Math.PI) / 180;
    // HUD space above the field: ~118 px; a sliver below
    const topPx = 118, botPx = 8;
    const needW = (W * 1.02) / cam.aspect;
    const needH = Math.max(needW, H * h / Math.max(1, h - topPx - botPx));
    this.dist = needH / 2 / Math.tan(vfov / 2);
    const upp = needH / h;
    // shift so the field's top edge sits topPx down (and the rest centres in what is left)
    const spare = needH - H;
    const topU = Math.max(topPx * upp, spare / 2), shiftY = (topU - spare / 2);
    this.camY = shiftY;
    cam.position.set(0, shiftY - 10, this.dist);
    cam.lookAt(0, shiftY, 0);
    cam.updateProjectionMatrix();
    // world units per CSS pixel at the play layer (for the relative drag)
    this.unitsPerPx = needH / h;
    this.viewH = needH;
  }

  // sim coordinates → CSS pixels (tests and screenshots)
  project(x, y) {
    const v = new THREE.Vector3(wx(x), wy(y), 0).project(this.camera);
    return { x: (v.x + 1) / 2 * window.innerWidth, y: (1 - v.y) / 2 * window.innerHeight };
  }

  // ---------- per-frame ----------
  render(sim, dt, ui = {}) {
    this.time += dt;
    const rm = this.reducedMotion;
    if (sim) this.drawSim(sim, dt);
    // scroll the world below: we are always flying "up"
    const speed = ui.calm ? 8 : 26;
    this.groundMat.uniforms.uScroll.value = (this.groundMat.uniforms.uScroll.value + dt * speed / 3400) % 1;
    this.flash = Math.max(0, this.flash - dt * 3);
    this.groundMat.uniforms.uFlash.value = rm ? 0 : this.flash;
    this.updateClouds(dt, speed);
    this.updateConfetti(dt);
    this.updateLoops(dt);
    this.beamMat.uniforms.uTime.value = this.time;
    // shake
    const cam = this.camera;
    this.shake = Math.max(0, this.shake - dt * 2.5);
    const sh = rm ? 0 : this.shake * 6;
    cam.position.x = (Math.random() - 0.5) * sh;
    cam.position.y = (this.camY || 0) - 10 + (Math.random() - 0.5) * sh;
    this.gl.render(this.scene, cam);
  }

  updateClouds(dt, speed) {
    const a = this.cloudsA.iA.array, sh = this.cloudsA.iShade.array;
    const n = this.cloudsIG.instanceCount;
    for (let i = 0; i < n; i++) {
      const c = this.cloudState[i];
      const par = 1 / (1 + -c.z / 400);
      c.y -= dt * speed * 3.2 * par;
      if (c.y < -800 * (1 + -c.z / 520)) this.cloudState[i] = this.newCloud(false, i);
      const cc = this.cloudState[i];
      a[i * 4] = cc.x; a[i * 4 + 1] = cc.y; a[i * 4 + 2] = cc.z; a[i * 4 + 3] = cc.size;
      sh[i] = cc.shade;
    }
    this.cloudsA.iA.needsUpdate = true; this.cloudsA.iShade.needsUpdate = true;
  }

  drawSim(sim, dt) {
    // bullets
    const b = sim.bullets, A = this.bulletA.iA.array, B = this.bulletA.iB.array;
    const n = Math.min(b.n, MAXB);
    for (let i = 0; i < n; i++) {
      const k = b.kind[i];
      const ang = (k === BK.drop || k === BK.peg || k === BK.seed) ? Math.atan2(b.vy[i], b.vx[i]) : (k === BK.spark || k === BK.hail ? b.age[i] * 3 : 0);
      A[i * 4] = wx(b.x[i]); A[i * 4 + 1] = wy(b.y[i]); A[i * 4 + 2] = ang; A[i * 4 + 3] = b.r[i];
      const arm = Math.min(1, b.age[i] / 0.2);
      B[i * 4] = k; B[i * 4 + 1] = b.col[i]; B[i * 4 + 2] = 0.3 + 0.7 * arm; B[i * 4 + 3] = 0;
    }
    this.bulletIG.instanceCount = n;
    this.bulletA.iA.needsUpdate = true; this.bulletA.iB.needsUpdate = true;
    // beams
    const BA = this.beamA.iA.array, BB = this.beamA.iB.array;
    let m = 0;
    for (const bm of sim.beams) {
      if (m >= MAXBEAM) break;
      const active = bm.t >= bm.tele;
      if (bm.kind === 'string') {
        // the whole line (plain), then the sharp part on top
        BA.set([wx(bm.x1), wy(bm.y1), wx(bm.x2), wy(bm.y2)], m * 4); BB.set([1.5, active ? 1 : 0, 7, 1], m * 4); m++;
        if (active && m < MAXBEAM) { const [hx, hy] = beamHarmEnd(bm); BA.set([wx(bm.x1), wy(bm.y1), wx(hx), wy(hy)], m * 4); BB.set([bm.w, 1, bm.col, 1], m * 4); m++; }
        continue;
      }
      BA.set([wx(bm.x1), wy(bm.y1), wx(bm.x2), wy(bm.y2)], m * 4);
      BB.set([bm.w, active ? 1 : bm.t / bm.tele * 0.49, bm.col, 0], m * 4);
      // lightning lights the whole sky for a moment
      if (bm.kind === 'bolt' && active && !bm.flashed) { bm.flashed = true; this.flash = Math.max(this.flash, this.pal.dark ? 0.35 : 0.18); this.onBolt && this.onBolt(); }
      m++;
    }
    // Pim's string: a plain line from its end down to the hill
    for (const e of sim.enemies) if (e.alive && e.kind === 'pimstring' && m < MAXBEAM) { BA.set([wx(e.x), wy(e.y), wx(W / 2), wy(-60)], m * 4); BB.set([2.5, 1, 6, 1], m * 4); m++; }
    this.beamIG.instanceCount = m;
    this.beamA.iA.needsUpdate = true; this.beamA.iB.needsUpdate = true;
    // kite
    const k = sim.kite;
    const kt = this.kite;
    kt.position.set(wx(k.x), wy(k.y), 6);
    const tilt = Math.max(-0.5, Math.min(0.5, -k.vx / 900));
    kt.rotation.set(Math.max(-0.4, Math.min(0.4, k.vy / 1400)), tilt * 0.8, tilt * 0.5 + Math.sin(this.time * 2.3) * 0.05);
    const blink = k.inv > 0 && !sim.done && Math.floor(this.time * 14) % 2 === 0;
    this.kiteMat.uniforms.uAlpha.value = blink ? 0.35 : 1;
    this.kiteMat.transparent = true;
    this.drawTail(sim);
    this.drawEnemies(sim, dt);
  }

  drawTail(sim) {
    const pts = sim.tail.pts, k = sim.kite;
    const P = this.tailPos, C = this.tailCol;
    const n = Math.min(pts.length + 1, MAXTAIL);
    const pal = this.pal;
    const cA = hex(pal.kiteA), cB = hex('#ffd23f'), cC = hex(pal.patch);
    // walk from the kite back along the tail
    const list = [{ x: k.x, y: k.y }];
    for (let i = pts.length - 1; i >= 0 && list.length < MAXTAIL; i--) list.push(pts[i]);
    let acc = 0;
    const L = tailLength(sim);
    for (let i = 0; i < list.length; i++) {
      const p = list[i], q = list[Math.min(list.length - 1, i + 1)], o = list[Math.max(0, i - 1)];
      let tx = q.x - o.x, ty = q.y - o.y; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      if (i > 0) acc += Math.hypot(p.x - o.x, p.y - o.y);
      const f = acc / L;
      const w = 4.2 * (1 - f * 0.65) + (Math.floor(acc / 26) % 2 === 0 && acc % 26 < 5 ? 2.4 : 0);   // bows every 26 units
      const nx = -ty * w, ny = tx * w;
      P[i * 6] = wx(p.x) + nx; P[i * 6 + 1] = wy(p.y) + ny; P[i * 6 + 2] = 4;
      P[i * 6 + 3] = wx(p.x) - nx; P[i * 6 + 4] = wy(p.y) - ny; P[i * 6 + 5] = 4;
      const band = Math.floor(acc / 26) % 3;
      const c = band === 0 ? cA : band === 1 ? cB : cC;
      C.set(c, i * 6); C.set(c, i * 6 + 3);
    }
    this.tailGeo.setDrawRange(0, Math.max(0, (list.length - 1) * 6));
    this.tailGeo.attributes.position.needsUpdate = true;
    this.tailGeo.attributes.color.needsUpdate = true;
    void n;
  }

  enemyMesh(e) {
    let rec = this.enemyMeshes.get(e.id);
    if (rec) return rec;
    const geoKind = e.kind === 'twins' ? 'twin' : e.kind;
    const mat = this.enemyMat.clone();
    mat.uniforms = THREE.UniformsUtils.clone(this.enemyMat.uniforms);
    const mesh = new THREE.Mesh(enemyGeometry(geoKind), mat);
    mesh.renderOrder = 10;
    // ink outline: the same shape, a little bigger, flat dark, just behind
    const ol = new THREE.Mesh(enemyGeometry(geoKind), this.outlineMat);
    ol.scale.setScalar(1.1); ol.position.z = -3; ol.renderOrder = 9;
    mesh.add(ol);
    this.scene.add(mesh);
    rec = { mesh, mat, parts: [] };
    // extra parts: twin clouds, ferris cars, serpent segments
    const addPart = (kind, count) => { for (let i = 0; i < count; i++) { const pm = new THREE.Mesh(enemyGeometry(kind), mat); pm.renderOrder = 9; this.scene.add(pm); rec.parts.push(pm); } };
    if (e.kind === 'twins') addPart('twin', 1);
    if (e.kind === 'ferris') addPart('ferrisCar', 8);
    if (e.kind === 'centipede') addPart('centSeg', 8);
    if (e.kind === 'longwind') addPart('windSeg', 12);
    this.enemyMeshes.set(e.id, rec);
    return rec;
  }

  drawEnemies(sim, dt) {
    const seen = new Set();
    for (const e of sim.enemies) {
      if (!e.alive) continue;
      seen.add(e.id);
      const rec = this.enemyMesh(e);
      const { mesh, mat } = rec;
      const bob = Math.sin(this.time * 3 + e.id) * 1.5;
      mesh.position.set(wx(e.x), wy(e.y) + bob, 0);
      mat.uniforms.uFlash.value = Math.max(0, e.flash) * 3;
      const warn = e.d.warn ? (Math.floor(this.time * 10) % 2 ? 0.5 : 0) : 0;
      if (warn) mat.uniforms.uFlash.value = Math.max(mat.uniforms.uFlash.value, warn);
      const kind = e.kind;
      if (kind === 'pinwheel' || kind === 'catwheel' || kind === 'umbrella' || kind === 'catherine') mesh.rotation.z = e.ang;
      else if (kind === 'plane' || kind === 'contrail') mesh.rotation.z = e.ang;
      else if (kind === 'leaf') mesh.rotation.z = e.ang;
      else if (kind === 'laundry') mesh.rotation.z = e.ang || 0;
      else if (kind === 'weathervane') mesh.rotation.z = Math.sin(e.ang) * 0.3;
      else mesh.rotation.z = Math.sin(this.time * 1.3 + e.id) * 0.06;
      const squash = 1 + Math.max(0, e.flash) * 0.6;
      const vs = e.boss ? 1.4 : 1.35;
      mesh.scale.set(squash * vs, (2 - squash) * vs, vs);
      if (e.untouchable) mat.uniforms.uAlpha.value = 0.75; else mat.uniforms.uAlpha.value = 1;
      mat.transparent = !!e.untouchable;
      if (kind === 'twins') {
        mesh.position.x = wx(e.x + e.pts[0][0]);
        rec.parts[0].position.set(wx(e.x + e.pts[1][0]), wy(e.y + e.pts[1][1]) - bob, 0);
      }
      if (kind === 'ferris') {
        mesh.rotation.z = e.ang;
        rec.parts.forEach((pm, i) => { const a = e.ang + (i * Math.PI * 2) / 8; pm.position.set(wx(e.x + Math.cos(a) * 92), wy(e.y + Math.sin(a) * 92) - 7, 2); });
      }
      if ((kind === 'centipede' || kind === 'longwind') && e.d.segs) {
        rec.parts.forEach((pm, i) => { const q = e.d.segs[i]; if (q) pm.position.set(wx(q[0]), wy(q[1]), -1 - i * 0.1); });
      }
    }
    for (const [id, rec] of this.enemyMeshes) {
      if (seen.has(id)) continue;
      this.scene.remove(rec.mesh);
      for (const pm of rec.parts) this.scene.remove(pm);
      rec.mat.dispose();
      this.enemyMeshes.delete(id);
    }
  }

  // ---------- effects from sim events ----------
  onEvent(ev) {
    const rm = this.reducedMotion;
    switch (ev.type) {
      case 'loop':
        this.addLoop(ev.poly, ev.hit > 0);
        this.addConfetti(ev.confetti, 1);
        if (ev.hit) this.shake = Math.max(this.shake, rm ? 0 : 0.25);
        break;
      case 'mercy': case 'won': case 'bossdown': case 'phase':
        this.addConfetti(ev.confetti, ev.type === 'bossdown' ? 1.6 : 1.1);
        if (ev.type === 'bossdown') { this.shake = 1; this.burst(ev.x, ev.y, 80); }
        break;
      case 'hit': this.shake = 1; break;
      case 'kill': this.burst(ev.x, ev.y, ev.boss ? 60 : 22); break;
      case 'burst': case 'firework': this.burst(ev.x, ev.y, 10); break;
      case 'cut': this.burst(ev.x, ev.y, 16); break;
      case 'beamfire': this.flash = Math.max(this.flash, 0.25); break;
      default:
    }
  }

  addConfetti(list, speed = 1) {
    if (!list) return;
    const max = this.T.confetti;
    for (let i = 0; i < list.length; i += 3) {
      if (this.conf.length >= max) this.conf.shift();
      const c = hex(BULLET_COLS[list[i + 2]] || '#ffffff');
      const a = Math.random() * Math.PI * 2, s = (20 + Math.random() * 60) * speed;
      this.conf.push({ x: list[i], y: list[i + 1], vx: Math.cos(a) * s, vy: Math.sin(a) * s + 20, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, size: 3 + Math.random() * 2.5, c, life: 0.9 + Math.random() * 0.6, t: 0 });
    }
  }
  burst(x, y, n) {
    const cols = ['#ffffff', '#ffd23f', '#ff4f8b', '#27d3ff', '#9be22e'];
    const list = [];
    for (let i = 0; i < n; i++) list.push(x, y, 0);
    const start = this.conf.length;
    this.addConfetti(list, 1.8);
    for (let i = start; i < this.conf.length; i++) this.conf[i].c = hex(cols[i % cols.length]);
  }
  updateConfetti(dt) {
    const A = this.confA.iA.array, B = this.confA.iB.array;
    let n = 0;
    for (let i = this.conf.length - 1; i >= 0; i--) {
      const p = this.conf[i];
      p.t += dt;
      if (p.t > p.life) { this.conf.splice(i, 1); continue; }
      p.vx *= 1 - dt * 1.6; p.vy = p.vy * (1 - dt * 1.6) - 40 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
    }
    for (const p of this.conf) {
      if (n >= TIERS.high.confetti) break;
      A[n * 4] = wx(p.x); A[n * 4 + 1] = wy(p.y); A[n * 4 + 2] = p.r; A[n * 4 + 3] = p.size;
      B[n * 4] = p.c[0]; B[n * 4 + 1] = p.c[1]; B[n * 4 + 2] = p.c[2]; B[n * 4 + 3] = 1 - Math.pow(p.t / p.life, 3);
      n++;
    }
    this.confIG.instanceCount = n;
    this.confA.iA.needsUpdate = true; this.confA.iB.needsUpdate = true;
  }

  addLoop(poly, hit) {
    // a ribbon along the loop that pulls tight to its centre
    let cx = 0, cy = 0;
    for (const p of poly) { cx += p.x; cy += p.y; }
    cx /= poly.length; cy /= poly.length;
    const shape = new THREE.Shape();
    const pos = [];
    const w = 3.2;
    for (let i = 0; i <= poly.length; i++) {
      const p = poly[i % poly.length];
      const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy) || 1;
      pos.push(dx + (dx / d) * w, dy + (dy / d) * w, 0, dx - (dx / d) * w, dy - (dy / d) * w, 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const idx = [];
    for (let i = 0; i < poly.length; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    const mat = this.loopMat.clone();
    mat.color.set(hit ? '#ffd23f' : '#ffffff');
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(wx(cx), wy(cy), 5);
    mesh.renderOrder = 45;
    this.scene.add(mesh);
    this.loops.push({ mesh, t: 0 });
    void shape;
  }
  updateLoops(dt) {
    for (let i = this.loops.length - 1; i >= 0; i--) {
      const l = this.loops[i];
      l.t += dt;
      const f = l.t / 0.5;
      if (f >= 1) { this.scene.remove(l.mesh); l.mesh.geometry.dispose(); l.mesh.material.dispose(); this.loops.splice(i, 1); continue; }
      const s = 1 - Math.pow(f, 2) * 0.9;
      l.mesh.scale.set(s, s, 1);
      l.mesh.rotation.z = f * 0.6;
      l.mesh.material.opacity = 1 - f * f;
    }
  }

  clearEffects() {
    this.conf.length = 0;
    for (const l of this.loops) this.scene.remove(l.mesh);
    this.loops.length = 0;
    for (const rec of this.enemyMeshes.values()) { this.scene.remove(rec.mesh); for (const pm of rec.parts) this.scene.remove(pm); }
    this.enemyMeshes.clear();
    this.bulletIG.instanceCount = 0; this.beamIG.instanceCount = 0;
    this.tailGeo.setDrawRange(0, 0);
  }

  // A title-screen pose: the kite drifting, its tail curling behind.
  drawTitle(dt) {
    const t = this.time;
    const k = this.kite;
    k.position.set(Math.sin(t * 0.6) * 40, 40 + Math.sin(t * 0.9) * 18, 6);
    k.rotation.set(0.1, Math.sin(t * 0.6) * 0.3, Math.sin(t * 0.8) * 0.15);
    this.kiteMat.uniforms.uAlpha.value = 1;
    // a fake tail for the pose
    const pts = [];
    for (let i = 60; i >= 0; i--) { const tt = t - i * 0.03; pts.push({ x: W / 2 + Math.sin(tt * 0.6) * 40 + Math.sin(tt * 3) * 8 - 0 , y: H / 2 + 40 + Math.sin(tt * 0.9) * 18 - i * 3.2 }); }
    const fake = { tail: { pts: pts.slice(0, -1), base: 300, bonus: 0 }, kite: { x: pts[pts.length - 1].x, y: pts[pts.length - 1].y } };
    this.drawTail(fake);
    this.render(null, dt, { calm: true });
  }
}
