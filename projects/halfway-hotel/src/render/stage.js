// Renderer, camera rig, picking, screen projection and the adaptive quality governor.
import * as THREE from 'three';
import { shared } from './ink.js';
import { W, H, TERRACE_Y } from './hotel.js';
import { ROOM } from '../logic/rules.js';

export class Stage {
  constructor(canvas, quality) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor('#0d1030');
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#2a2f60', 40, 95);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
    this.target = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
    this.look = new THREE.Vector3();
    this.quality = quality;
    this.forced = +new URLSearchParams(location.search).get('dpr') || 0; // tests only
    this.dprCap = quality === 'low' ? 1.5 : 2.5;
    this.dpr = this.forced || Math.min(window.devicePixelRatio || 1, this.dprCap);
    this.raycaster = new THREE.Raycaster();
    this.frameTimes = [];
    this.sinceChange = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }
  setQuality(q) {
    this.quality = q;
    this.dprCap = q === 'low' ? 1.5 : 2.5;
    this.dpr = this.forced || Math.min(window.devicePixelRatio || 1, this.dprCap);
    this.resize();
  }
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    shared.uHatch.value = 5.5 * this.dpr;
    this.w = w; this.h = h;
    if (this.lastShot) this.frame(this.lastShot, true);
  }
  // Camera shots. "overview" frames the whole hotel + terrace with room for UI below.
  shotFor(name) {
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const aspect = this.camera.aspect;
    const fitWidth = (width, height) => {
      const dW = width / 2 / (Math.tan(fov / 2) * aspect);
      const dH = height / 2 / Math.tan(fov / 2);
      return Math.max(dW, dH);
    };
    if (name === 'overview') {
      // roof peak near the top (under the HUD), ground floor ending ~60% down, ledger below
      const hVis = Math.max(10.6 / 0.5, 11.2 / aspect);
      const cy = 10.4 - 0.38 * hVis;
      const d = hVis / 2 / Math.tan(fov / 2);
      return { pos: new THREE.Vector3(0, cy + 0.9, d), look: new THREE.Vector3(0, cy, 0) };
    }
    if (name === 'title') {
      const d = fitWidth(3 * W + 6, 3 * H + 10);
      return { pos: new THREE.Vector3(-1.5, 6.5, d * 0.95), look: new THREE.Vector3(0, 6.2, 0) };
    }
    if (name === 'terrace') {
      const d = fitWidth(3 * W + 1, 5);
      return { pos: new THREE.Vector3(0, TERRACE_Y + 2.4, d + 2), look: new THREE.Vector3(0, TERRACE_Y + 1.1, 1.5) };
    }
    const r = ROOM[name];
    if (r) {
      const d = fitWidth(W + 0.5, H + 0.5);
      const cx = (r.col - 1) * W, cy = r.floor * H + H / 2;
      // leave the bottom third for dialogue: aim a little low
      return { pos: new THREE.Vector3(cx, cy + 0.2, d + 1.0), look: new THREE.Vector3(cx, cy - H * 0.42, 0) };
    }
    throw new Error('unknown shot ' + name);
  }
  frame(name, instant = false) {
    this.lastShot = name;
    const s = this.shotFor(name);
    this.target.pos.copy(s.pos); this.target.look.copy(s.look);
    if (instant) { this.camera.position.copy(s.pos); this.look.copy(s.look); this.camera.lookAt(this.look); }
  }
  update(dt, reduced) {
    const k = reduced ? 1 : 1 - Math.exp(-dt * 3.2);
    this.camera.position.lerp(this.target.pos, k);
    this.look.lerp(this.target.look, k);
    this.camera.lookAt(this.look);
  }
  // screen point (CSS px) of a world position
  project(v) {
    const p = v.clone().project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * this.w, y: (-p.y * 0.5 + 0.5) * this.h, behind: p.z > 1 };
  }
  pick(x, y, objects) {
    const ndc = new THREE.Vector2((x / this.w) * 2 - 1, -(y / this.h) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(objects, false);
    return hits[0] || null;
  }
  render() { this.renderer.render(this.scene, this.camera); }
  // Governor: step DPR down under sustained load, back up with headroom; ignores the first
  // 2 s after a scene change (load hitches).
  govern(dt) {
    this.sinceChange += dt;
    if (this.sinceChange < 2 || this.forced) return;
    this.frameTimes.push(dt);
    if (this.frameTimes.length < 90) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.frameTimes.length = 0;
    const min = 1, max = Math.min(window.devicePixelRatio || 1, this.dprCap);
    if (avg > 1 / 45 && this.dpr > min) { this.dpr = Math.max(min, this.dpr - 0.25); this.resize(); this.sinceChange = 0; }
    else if (avg < 1 / 58 && this.dpr < max) { this.dpr = Math.min(max, this.dpr + 0.25); this.resize(); this.sinceChange = 0; }
  }
  info() {
    const gl = this.renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return { dpr: this.dpr, quality: this.quality, gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'n/a', calls: this.renderer.info.render.calls, tris: this.renderer.info.render.triangles };
  }
}
