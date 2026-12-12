// The renderer reads the simulation and draws it. It never changes the sim.
// Layers (camera looks down -z): the ground far below (z −1600), cloud billboards (z −1200…−120), the play layer (z 0).
import * as THREE from 'three';
import { W, H, COGS, STEAM } from '../logic/config.js';
import { BK, beamHarmEnd } from '../logic/sim.js';
import { BULLET_COLS, OUTLINE, ACT_PAL, HOME_PAL, hex } from './palettes.js';
import { groundCanvas, cloudCanvas } from './textures.js';
import { kettleGeometry, cogGeometry, enemyGeometry, brassMaterial } from './models.js';

const TIERS = {
  low: { dpr: 1.5, clouds: 12, confetti: 260, aa: false },
  medium: { dpr: 2, clouds: 22, confetti: 420, aa: false },
  high: { dpr: 2.5, clouds: 34, confetti: 640, aa: true },
};
const MAXB = 2400, MAXBEAM = 48, MAXBOLT = 120, MAXLOOT = 160;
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
      // a cable: dark line, the sharp part glints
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
  void main() { if (dot(vUv, vUv) > 1.0) discard; gl_FragColor = vec4(vC.rgb, vC.a); }`;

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

// cog loot: a gold gear with a dark rim, spinning
const LOOT_VS = /* glsl */`
  attribute vec2 corner; attribute vec4 iA;   // x, y, spin, alpha
  varying vec2 vUv; varying float vSpin; varying float vA;
  void main() { vUv = corner; vSpin = iA.z; vA = iA.w; gl_Position = projectionMatrix * viewMatrix * vec4(iA.xy + corner * 6.5, 2.5, 1.0); }`;
const LOOT_FS = /* glsl */`
  varying vec2 vUv; varying float vSpin; varying float vA;
  void main() {
    float r = length(vUv), a = atan(vUv.y, vUv.x) + vSpin;
    float d = r - (0.66 + 0.2 * smoothstep(-0.3, 0.3, cos(a * 8.0)));
    if (d > 0.03 || r < 0.2) discard;
    vec3 c = mix(vec3(0.2, 0.12, 0.05), vec3(1.0, 0.8, 0.3), smoothstep(0.02, -0.1, d));
    c = mix(c, vec3(1.0, 0.97, 0.8), smoothstep(0.42, 0.36, r) * smoothstep(0.24, 0.3, r) * 0.7);
    gl_FragColor = vec4(c, vA);
  }`;
// a ring quad: the steam gauge (an arc that fills) and the burst wave
const RING_VS = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RING_FS = /* glsl */`
  uniform float uFill; uniform float uAlpha; uniform vec3 uCol; uniform float uWidth;
  varying vec2 vUv;
  void main() {
    float r = length(vUv);
    float band = smoothstep(1.0, 1.0 - 0.02, r) * smoothstep(1.0 - uWidth - 0.02, 1.0 - uWidth, r);
    if (band < 0.01) discard;
    float a = fract(atan(vUv.x, vUv.y) / 6.28318);   // clockwise from the top
    float filled = step(a, uFill);
    gl_FragColor = vec4(mix(uCol * 0.55, uCol, filled), band * uAlpha * mix(0.3, 1.0, filled));
  }`;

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
    // the Kettle's bolts: the bullet shader again, in brass
    const pb = instGeo(MAXBOLT, [['iA', 4], ['iB', 4]]);
    this.boltIG = pb.g; this.boltA = pb.a;
    const boltCols = colArr(); boltCols[0] = new THREE.Color(...hex('#ffcf4a'));
    this.boltMat = new THREE.ShaderMaterial({ vertexShader: BULLET_VS, fragmentShader: BULLET_FS, transparent: true, depthTest: false, depthWrite: false, uniforms: { uCols: { value: boltCols }, uOutline: { value: new THREE.Color('#6a3f12') } } });
    this.bolts = new THREE.Mesh(this.boltIG, this.boltMat);
    this.bolts.frustumCulled = false; this.bolts.renderOrder = 22;
    s.add(this.bolts);
    // cog loot
    const lg = instGeo(MAXLOOT, [['iA', 4]]);
    this.lootIG = lg.g; this.lootA = lg.a;
    this.loot = new THREE.Mesh(this.lootIG, new THREE.ShaderMaterial({ vertexShader: LOOT_VS, fragmentShader: LOOT_FS, transparent: true, depthTest: false, depthWrite: false }));
    this.loot.frustumCulled = false; this.loot.renderOrder = 24;
    s.add(this.loot);
    // the steam gauge round the Kettle and the burst wave
    const ring = (col, width, order) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: RING_VS, fragmentShader: RING_FS, transparent: true, depthTest: false, depthWrite: false,
        uniforms: { uFill: { value: 1 }, uAlpha: { value: 1 }, uCol: { value: new THREE.Color(col) }, uWidth: { value: width } } }));
      m.renderOrder = order; m.visible = false; s.add(m);
      return m;
    };
    this.gauge = ring('#fff3d6', 0.05, 26);
    this.waves = [0, 1, 2].map(() => ring('#ffffff', 0.14, 41));
    this.waveT = [9, 9, 9];
    this.cogMeshes = [];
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
    // the Kettle is rebuilt in the act's light
    if (this.kettle) { this.scene.remove(this.kettle); this.kettle.geometry.dispose(); }
    this.kettleMat = brassMaterial(pal, { back: 0.35, shade: '#7a7088' });
    this.kettle = new THREE.Mesh(kettleGeometry(pal), this.kettleMat);
    this.kettle.renderOrder = 50;
    this.kettle.scale.setScalar(1.15);
    this.kettle.material.depthTest = false;
    this.scene.add(this.kettle);
    for (const c of this.cogMeshes) this.scene.remove(c);
    this.cogMat = brassMaterial(pal, { shade: '#7a6a58' });
    const cg = cogGeometry();
    this.cogMeshes = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(cg, this.cogMat); m.renderOrder = 48; m.visible = false; this.scene.add(m); return m; });
    this.outlineMat = new THREE.MeshBasicMaterial({ color: 0x1b1530, side: THREE.BackSide });
    this.enemyMat = brassMaterial(pal, { shade: pal.name === 'festival' || pal.name === 'aurora' || pal.name === 'thunder' ? '#6a6390' : '#8f86a0' });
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
    this.updateWaves(dt);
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
    // the mooring mast's guy line, down to the hill
    for (const e of sim.enemies) if (e.alive && e.kind === 'mooring' && m < MAXBEAM) { BA.set([wx(e.x), wy(e.y - 17), wx(W / 2), wy(-60)], m * 4); BB.set([2.5, 1, 8, 1], m * 4); m++; }
    this.beamIG.instanceCount = m;
    this.beamA.iA.needsUpdate = true; this.beamA.iB.needsUpdate = true;
    // the Kettle
    const k = sim.ship;
    const kt = this.kettle;
    kt.position.set(wx(k.x), wy(k.y), 6);
    kt.scale.setScalar(1.15);
    const tilt = Math.max(-0.5, Math.min(0.5, -k.vx / 900));
    kt.rotation.set(Math.max(-0.3, Math.min(0.3, k.vy / 1600)), tilt * 0.9, tilt * 0.25 + Math.sin(this.time * 2.1) * 0.03);
    const blink = k.inv > 0 && !sim.done && Math.floor(this.time * 14) % 2 === 0;
    this.kettleMat.uniforms.uAlpha.value = blink ? 0.35 : 1;
    this.kettleMat.transparent = true;
    this.drawShip(sim);
    this.drawEnemies(sim, dt);
  }

  drawShip(sim) {
    const k = sim.ship, st = sim.stats;
    // bolts
    const A = this.boltA.iA.array, B = this.boltA.iB.array;
    let n = 0;
    for (const b of sim.bolts) {
      if (n >= MAXBOLT) break;
      if (b.life <= 0) continue;
      A[n * 4] = wx(b.x); A[n * 4 + 1] = wy(b.y); A[n * 4 + 2] = Math.atan2(b.vy, b.vx); A[n * 4 + 3] = 2.4 + (b.dmg - 1) * 0.8;
      B[n * 4] = 2; B[n * 4 + 1] = 0; B[n * 4 + 2] = 0.95; B[n * 4 + 3] = 0;
      n++;
    }
    this.boltIG.instanceCount = n;
    this.boltA.iA.needsUpdate = true; this.boltA.iB.needsUpdate = true;
    // cog loot: blinks before it rusts away
    const L = this.lootA.iA.array;
    n = 0;
    for (const m of sim.loot) {
      if (n >= MAXLOOT) break;
      L[n * 4] = wx(m.x); L[n * 4 + 1] = wy(m.y); L[n * 4 + 2] = m.age * 3 + n; L[n * 4 + 3] = m.age > 11 && Math.floor(m.age * 8) % 2 ? 0.35 : 1;
      n++;
    }
    this.lootIG.instanceCount = n;
    this.lootA.iA.needsUpdate = true;
    // orbiting cogs
    const nc = st ? st.cogs : 0;
    this.cogMeshes.forEach((c, i) => {
      c.visible = i < nc && !sim.done;
      if (!c.visible) return;
      const a = k.cogA + (i / nc) * Math.PI * 2;
      c.position.set(wx(k.x + Math.cos(a) * COGS.r), wy(k.y + Math.sin(a) * COGS.r), 8);
      c.rotation.z = -k.cogA * 3;
    });
    // the steam gauge: an arc at the burst radius that fills while the Kettle holds still
    const g = this.gauge;
    // a cold boiler (just vented) shows a faint arc that fills as the Kettle flies to stoke it again
    const cold = k.stoke > 0, stoked = cold ? 1 - k.stoke / STEAM.restoke : 0;
    const show = st && !sim.done && (cold ? stoked > 0.02 : k.charge > 0.02);
    g.visible = !!show;
    if (show) {
      g.position.set(wx(k.x), wy(k.y), 7);
      g.scale.set(st.radius, st.radius, 1);
      g.material.uniforms.uFill.value = cold ? stoked : k.charge;
      g.material.uniforms.uAlpha.value = cold ? 0.22 : Math.min(1, k.charge * 4) * (k.still ? 0.9 : 0.45);
    }
  }

  wave(x, y, r) {
    let i = this.waveT.indexOf(Math.max(...this.waveT));
    this.waveT[i] = 0;
    const w = this.waves[i];
    w.position.set(wx(x), wy(y), 7); w.userData.r = r; w.visible = true;
  }
  updateWaves(dt) {
    for (let i = 0; i < this.waves.length; i++) {
      const w = this.waves[i];
      if (!w.visible) continue;
      this.waveT[i] += dt;
      const f = this.waveT[i] / 0.45;
      if (f >= 1) { w.visible = false; continue; }
      const r = w.userData.r * (0.35 + 0.75 * (1 - Math.pow(1 - f, 3)));
      w.scale.set(r, r, 1);
      w.material.uniforms.uAlpha.value = 1 - f * f;
    }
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
      case 'burst':   // the steam burst: a white wave and the cleared bullets turned to steam
        this.wave(ev.x, ev.y, ev.r);
        this.addPuffs(ev.puffs);
        this.shake = Math.max(this.shake, rm ? 0 : 0.3);
        break;
      case 'mercy': case 'won': case 'bossdown': case 'phase':
        this.addPuffs(ev.puffs);
        if (ev.type === 'mercy') this.wave(ev.x, ev.y, 95);
        if (ev.type === 'bossdown') { this.shake = 1; this.burst(ev.x, ev.y, 80); }
        break;
      case 'hit': this.shake = 1; break;
      case 'kill': this.burst(ev.x, ev.y, ev.boss ? 60 : 14 + Math.min(16, (ev.r || 10))); break;
      case 'split': case 'firework': this.burst(ev.x, ev.y, 8); break;
      case 'spark': this.spark(ev.x, ev.y, '#ffe9a8', 2); break;
      case 'pop': this.spark(ev.x, ev.y, '#ffffff', 3); break;
      case 'cog': this.spark(ev.x, ev.y, '#ffd66b', 3); break;
      case 'beamfire': this.flash = Math.max(this.flash, 0.25); break;
      default:
    }
  }

  // cleared bullets become little grey-white puffs of steam
  addPuffs(list) {
    if (!list) return;
    const max = this.T.confetti;
    for (let i = 0; i < list.length; i += 3) {
      if (this.conf.length >= max) this.conf.shift();
      const a = Math.random() * Math.PI * 2, sp = 15 + Math.random() * 45, v = 0.82 + Math.random() * 0.18;
      this.conf.push({ x: list[i], y: list[i + 1], vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 45, r: 0, vr: 0, size: 3.5 + Math.random() * 3.5, c: [v, v, v * 0.96], life: 0.6 + Math.random() * 0.5, t: 0 });
    }
  }
  spark(x, y, col, n) {
    if (this.conf.length > this.T.confetti - n) return;
    const c = hex(col);
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = 40 + Math.random() * 60; this.conf.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 0, vr: 0, size: 1.6 + Math.random(), c, life: 0.25 + Math.random() * 0.15, t: 0 }); }
  }
  burst(x, y, n) {
    const cols = ['#ffffff', '#ffcf4a', '#d8a640', '#c8693a', '#97a2b0'].map(hex);   // brass, copper and steel shrapnel
    const max = this.T.confetti;
    for (let i = 0; i < n; i++) {
      if (this.conf.length >= max) this.conf.shift();
      const a = Math.random() * Math.PI * 2, sp = (20 + Math.random() * 60) * 1.8;
      this.conf.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 20, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, size: 3 + Math.random() * 2.5, c: cols[i % cols.length], life: 0.9 + Math.random() * 0.6, t: 0 });
    }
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

  clearEffects() {
    this.conf.length = 0;
    for (const rec of this.enemyMeshes.values()) { this.scene.remove(rec.mesh); for (const pm of rec.parts) this.scene.remove(pm); }
    this.enemyMeshes.clear();
    this.bulletIG.instanceCount = 0; this.beamIG.instanceCount = 0;
    this.boltIG.instanceCount = 0; this.lootIG.instanceCount = 0;
    this.gauge.visible = false;
    for (const w of this.waves) w.visible = false;
    for (const c of this.cogMeshes) c.visible = false;
  }

  // A title-screen pose: the Kettle drifting, its screws turning.
  drawTitle(dt) {
    const t = this.time;
    const k = this.kettle;
    k.position.set(Math.sin(t * 0.6) * 40, 40 + Math.sin(t * 0.9) * 18, 6);
    k.scale.setScalar(2.1);
    k.rotation.set(0.15, Math.sin(t * 0.6) * 0.35, Math.sin(t * 0.8) * 0.08);
    this.kettleMat.uniforms.uAlpha.value = 1;
    this.boltIG.instanceCount = 0; this.lootIG.instanceCount = 0; this.gauge.visible = false;
    for (const c of this.cogMeshes) c.visible = false;
    this.render(null, dt, { calm: true });
  }
}
