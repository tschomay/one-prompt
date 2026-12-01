// Renderer, side-elevation camera, lights, quality tiers and the adaptive governor.
// No float render targets anywhere (ADR 0001): the scene renders straight to the MSAA canvas with
// ACES tone mapping; the grade lives in the glaze material; the vignette is CSS.
import * as THREE from 'three';
import { shared } from './materials.js';

export const TIERS = {
  high: { dpr: 2.5, shadows: true, shadowSize: 2048, decor: 1 },
  medium: { dpr: 2, shadows: true, shadowSize: 1024, decor: 1 },
  low: { dpr: 1.5, shadows: false, shadowSize: 0, decor: 0.6 },
};

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#cddcec');
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
    this.hemi = new THREE.HemisphereLight('#e8f0ff', '#d9c6a6', 1.35);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#fff3df', 2.2);
    this.sun.position.set(-6, 10, 9);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    this.fill = new THREE.DirectionalLight('#bcd2ff', 0.5);
    this.fill.position.set(8, 2, 6);
    this.scene.add(this.fill);
    this.tierName = null;
    this.camPos = new THREE.Vector3(0, 0, 20);
    this.camLook = new THREE.Vector3();
    this.camGoal = { pos: new THREE.Vector3(0, 0, 20), look: new THREE.Vector3() };
    this.frameTimes = [];
    this.sinceBuild = 0;
    this.auto = true;
    this.onTierChange = null;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  setTier(name, { auto = this.auto } = {}) {
    const t = TIERS[name];
    this.tierName = name;
    this.tier = t;
    this.auto = auto;
    const dpr = Math.min(window.devicePixelRatio || 1, t.dpr);
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = t.shadows;
    this.sun.castShadow = t.shadows;
    if (t.shadows) {
      this.sun.shadow.mapSize.set(t.shadowSize, t.shadowSize);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    }
    this.scene.traverse((o) => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { m.needsUpdate = true; }); } });
    this.resize();
    this.frameTimes.length = 0;
    this.sinceBuild = 0;
    if (this.onTierChange) this.onTierChange(name);
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.frameBounds) this.frame(this.frameBounds, this.frameOpts, true);
  }

  // Frame a world-space box (x0..x1, y0..y1) so it fits between the HUD bands.
  frame(bounds, { top = 0.12, bottom = 0.14, side = 0.03, snap = false, pitch = 0.08 } = {}, now = false) {
    this.frameBounds = bounds;
    this.frameOpts = { top, bottom, side, pitch };
    const cam = this.camera;
    const vfov = (cam.fov * Math.PI) / 180;
    const bw = bounds.x1 - bounds.x0;
    const bh = bounds.y1 - bounds.y0;
    const usableH = 1 - top - bottom;
    const usableW = 1 - side * 2;
    // distance so that the box fits both ways
    const distH = bh / usableH / (2 * Math.tan(vfov / 2));
    const distW = bw / usableW / (2 * Math.tan(vfov / 2) * cam.aspect);
    const dist = Math.max(distH, distW);
    const visH = 2 * Math.tan(vfov / 2) * dist;
    // shift so the box sits in the usable band (top/bottom margins differ)
    const cy = (bounds.y0 + bounds.y1) / 2 + ((bottom - top) / 2) * visH;
    const cx = (bounds.x0 + bounds.x1) / 2;
    this.camGoal.look.set(cx, cy, 0);
    this.camGoal.pos.set(cx, cy + dist * Math.sin(pitch), dist * Math.cos(pitch));
    this.baseGoal = { pos: this.camGoal.pos.clone(), look: this.camGoal.look.clone(), dist };
    if (snap || now) { this.camPos.copy(this.camGoal.pos); this.camLook.copy(this.camGoal.look); }
    // shadow camera covers the board
    const s = this.sun.shadow.camera;
    const r = Math.max(bw, bh) * 0.75 + 2;
    s.left = -r; s.right = r; s.top = r; s.bottom = -r; s.near = 1; s.far = 60;
    s.updateProjectionMatrix();
    this.sun.target.position.set(cx, (bounds.y0 + bounds.y1) / 2, 0);
    this.sun.position.set(cx - 7, (bounds.y0 + bounds.y1) / 2 + 11, 12);
  }

  // Ease the camera toward a point of interest (dialogue), or back home with focus(null).
  focus(point, push = 0.22) {
    if (!this.baseGoal) return;
    if (!point) { this.camGoal.pos.copy(this.baseGoal.pos); this.camGoal.look.copy(this.baseGoal.look); return; }
    const look = this.baseGoal.look.clone().lerp(new THREE.Vector3(point.x, point.y, 0), 0.35);
    const dir = this.baseGoal.pos.clone().sub(this.baseGoal.look);
    this.camGoal.look.copy(look);
    this.camGoal.pos.copy(look).add(dir.multiplyScalar(1 - push));
  }

  update(dt, reducedMotion) {
    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 4);
    this.camPos.lerp(this.camGoal.pos, k);
    this.camLook.lerp(this.camGoal.look, k);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    shared.uTime.value += dt;
    this.govern(dt);
  }

  // Adaptive quality: watch the median frame time; step down under ~45 fps, back up with headroom.
  govern(dt) {
    if (!this.auto) return;
    this.sinceBuild += dt;
    if (this.sinceBuild < 2.5 || document.hidden) return; // ignore load hitches
    this.frameTimes.push(dt);
    if (this.frameTimes.length < 120) return;
    const sorted = [...this.frameTimes].sort((a, b) => a - b);
    const med = sorted[Math.floor(sorted.length / 2)];
    this.frameTimes.length = 0;
    const order = ['low', 'medium', 'high'];
    const i = order.indexOf(this.tierName);
    if (med > 1 / 45 && i > 0) this.setTier(order[i - 1], { auto: true });
    else if (med < 1 / 58 && i < 2 && (this.upChecks = (this.upChecks || 0) + 1) > 4) { this.upChecks = 0; this.setTier(order[i + 1], { auto: true }); }
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  project(v) {
    const p = v.clone().project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * window.innerWidth, y: (-p.y * 0.5 + 0.5) * window.innerHeight, z: p.z };
  }

  // Ray from a screen point to the board plane z = zPlane.
  unproject(sx, sy, zPlane = 0) {
    const ndc = new THREE.Vector3((sx / window.innerWidth) * 2 - 1, -(sy / window.innerHeight) * 2 + 1, 0.5);
    ndc.unproject(this.camera);
    const dir = ndc.sub(this.camera.position).normalize();
    const t = (zPlane - this.camera.position.z) / dir.z;
    return this.camera.position.clone().addScaledVector(dir, t);
  }

  debugInfo() {
    const gl = this.renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
    return { tier: this.tierName, dpr: this.renderer.getPixelRatio(), gpu, calls: this.renderer.info.render.calls, tris: this.renderer.info.render.triangles };
  }
}

// Pick the starting tier from the device: flagships get High. Uses the renderer's own context
// (creating a second WebGL context just to read the GPU name costs real time on a phone).
export function pickTier(renderer) {
  const dpr = window.devicePixelRatio || 1;
  const mem = navigator.deviceMemory || 4;
  const cores = navigator.hardwareConcurrency || 4;
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    if (/SwiftShader|llvmpipe/i.test(gpu)) return 'medium';
    if (/Apple|Adreno \(TM\) (7[3-9]\d|8\d\d)|Mali-G7[1-9]|Mali-G[7-9]\d\d|Immortalis|Xclipse/i.test(gpu)) return 'high';
  } catch { /* ignore */ }
  if (mem >= 6 && cores >= 8 && dpr >= 2.5) return 'high';
  if (mem <= 2 || cores <= 4) return 'low';
  return 'medium';
}
