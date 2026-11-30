// The stage: renderer, camera, lights, sky and post. Owns the frame loop and adaptive quality.
import * as THREE from 'three';
import { Post } from './post.js';
import { Sky, SKY_KEYS } from './sky.js';

const tmpC = new THREE.Color();
function mix3(a, b, t, out) { return out.copy(a).lerp(b, t); }

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.autoClear = false;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.5, 120);
    this.camera.layers.set(0);
    this.sky = new Sky();
    this.scene.add(this.sky.mesh);

    // sun light — shadows come only from layer-1 proxies (ADR 0002)
    this.sun = new THREE.DirectionalLight('#fff1d6', 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.02;
    this.sun.shadow.radius = 3;
    this.sun.shadow.camera.layers.set(1);
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight('#a99cff', '#6b5a9a', 1.2);
    this.scene.add(this.hemi);
    this.fill = new THREE.DirectionalLight('#c9c0ff', 0.35);
    this.fill.position.set(0, 6, 12);
    this.scene.add(this.fill);

    this.post = new Post(this.renderer);
    this.quality = 'high';
    this.reduced = false;
    this.frameTimes = [];
    this.govTimer = 0;
    this.sunUv = new THREE.Vector2(0.2, 0.8);
    this.sunScreen = { t: 0, below: 0 };
    this.cameraShake = 0;
    this.camBase = new THREE.Vector3();
    this.camTarget = new THREE.Vector3();
    this.focusOffset = new THREE.Vector3();
    this.focusGoal = new THREE.Vector3();
    this.zoom = 0;
    this.zoomGoal = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize());
  }

  setQuality(q) {
    this.quality = q;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pr = q === 'high' ? Math.min(dpr, 2) : q === 'medium' ? Math.min(dpr, 1.5) : 1;
    this.renderer.setPixelRatio(pr);
    this.sun.shadow.mapSize.setScalar(q === 'low' ? 1024 : 2048);
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    this.post.setQuality({ msaa: q === 'high' ? 4 : 0, blur: q !== 'low', bloom: q !== 'low' });
    this.resize();
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    const s = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.post.resize(s.x, s.y);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.sky.u.uAspect.value = w / h;
    this.size = { w, h };
    if (this.world) this.frame(this.world);
  }

  /** Frame a diorama: fixed pitch, fit its bounds into the middle band of a portrait screen. */
  frame(world) {
    this.world = world;
    const b = world.bounds;
    const pts = [];
    for (const x of [b.x0, b.x1]) for (const z of [b.z0, b.z1]) for (const y of [-0.3, 1.6]) pts.push(new THREE.Vector3(x, y, z));
    const pitch = THREE.MathUtils.degToRad(52);
    const dir = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch)); // from target toward camera
    const center = new THREE.Vector3((b.x0 + b.x1) / 2, 0.2, (b.z0 + b.z1) / 2);
    const cam = this.camera;
    // target screen band (NDC): leave sky at top for the sun, room at the bottom for the UI
    const portrait = this.size.h / this.size.w > 1.2;
    const band = portrait ? { x: 0.94, yTop: 0.42, yBot: -0.5 } : { x: 0.8, yTop: 0.55, yBot: -0.55 };
    let dist = 20;
    let shiftY = 0;
    for (let it = 0; it < 30; it++) {
      const target = center.clone().add(new THREE.Vector3(0, 0, 0)).addScaledVector(new THREE.Vector3(0, Math.cos(pitch), -Math.sin(pitch)), shiftY);
      cam.position.copy(target).addScaledVector(dir, dist);
      cam.lookAt(target);
      cam.updateMatrixWorld();
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      for (const p of pts) {
        const q = p.clone().project(cam);
        minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x); minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y);
      }
      const sx = (maxX - minX) / (2 * band.x);
      const sy = (maxY - minY) / (band.yTop - band.yBot);
      const s = Math.max(sx, sy);
      dist *= 0.5 + 0.5 * s;
      const midY = (minY + maxY) / 2;
      const wantMid = (band.yTop + band.yBot) / 2;
      shiftY += (midY - wantMid) * dist * 0.18;
      this.camTarget.copy(target);
    }
    this.camBase.copy(cam.position);
    // shadow camera covers the island
    const half = Math.max(b.x1 - b.x0, b.z1 - b.z0) / 2 + 2.5;
    const sc = this.sun.shadow.camera;
    sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.near = 0.5; sc.far = 60;
    sc.updateProjectionMatrix();
    this.post.u.uFocusY.value = 0.5 + ((band.yTop + band.yBot) / 2) * 0.5;
    this.post.u.uFocusW.value = portrait ? 0.17 : 0.2;
  }

  /**
   * Update sun light + sky for a fractional sun position.
   * s: fractional stop (0..6; < 0 below the left horizon, > 6 below the right), dir: [x,y,z] toward sun.
   */
  setSun(s, dir, { chapter = 1, eclipse = 0, night = 0, angry = 0, moon = null } = {}) {
    const n = 6;
    const tn = s / n;
    const h = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, tn))));
    const belowL = Math.max(0, -s) / 0.8;
    const belowR = Math.max(0, s - n) / 0.8;
    const below = Math.min(1, Math.max(belowL, belowR));
    // sun position on the sky arc (screen uv)
    const x = 0.1 + 0.8 * Math.min(1.08, Math.max(-0.08, tn));
    const y = 0.8 + 0.1 * Math.sin(Math.PI * Math.min(1, Math.max(0, tn))) - below * 0.12;
    this.sky.u.uSunUv.value.set(x, y);
    this.sky.u.uSunAlpha.value = 1 - below;
    this.sunUv.set(x, y);
    // palette
    const K = SKY_KEYS;
    const morning = tn < 0.5;
    const edge = morning ? K.dawn : K.dusk;
    const mid = chapter === 3 ? K.winter : K.day;
    const k = Math.pow(h, 0.7);
    const u = this.sky.u;
    mix3(edge.top, mid.top, k, u.uTop.value); mix3(edge.mid, mid.mid, k, u.uMid.value); mix3(edge.bottom, mid.bottom, k, u.uBottom.value);
    mix3(edge.cloud, mid.cloud, k, u.uCloud.value); mix3(edge.shade, mid.shade, k, u.uCloudShade.value); mix3(edge.sun, mid.sun, k, u.uSunColor.value);
    if (chapter === 4) { u.uTop.value.lerp(K.dusk.top, 0.25); u.uMid.value.lerp(K.dusk.mid, 0.2); }
    const dark = Math.max(night, below * 0.9, eclipse);
    const nk = eclipse > night ? K.eclipse : K.night;
    for (const [key, uni] of [['top', 'uTop'], ['mid', 'uMid'], ['bottom', 'uBottom'], ['cloud', 'uCloud'], ['shade', 'uCloudShade']]) u[uni].value.lerp(nk[key], dark);
    u.uStars.value = Math.max(dark, 0);
    u.uEclipse.value = eclipse;
    u.uAngry.value = angry;
    if (moon) { u.uMoonUv.value.set(moon.x, moon.y); u.uMoonAmt.value = moon.amt; } else u.uMoonAmt.value = 0;
    // light
    const L = new THREE.Vector3(...dir);
    const c = this.world ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3();
    this.sun.position.copy(c).addScaledVector(L, 25);
    this.sun.target.position.copy(c);
    tmpC.copy(u.uSunColor.value);
    this.sun.color.copy(tmpC).lerp(new THREE.Color('#ffffff'), 0.35);
    const lit = (1 - below) * (1 - eclipse * 0.97) * (1 - night);
    this.sun.intensity = 2.7 * lit * (0.75 + 0.25 * h);
    this.hemi.intensity = 1.1 - dark * 0.55;
    this.hemi.color.set('#a99cff').lerp(new THREE.Color('#5a4fb0'), dark);
    this.hemi.groundColor.set(chapter === 3 ? '#8a86b8' : '#6a5a8a').lerp(new THREE.Color('#231d45'), dark);
    this.fill.intensity = 0.35 + dark * 0.25;
    this.post.u.uExposure.value = 1.0 + dark * 0.15;
    this.sunScreen = { t: tn, below };
  }

  /** Smoothly pan the camera toward a world point (or back home with null). */
  focus(point, zoom = 0.22) {
    if (!point) { this.focusGoal.set(0, 0, 0); this.zoomGoal = 0; }
    else {
      const off = point.clone().sub(this.camTarget);
      off.y = 0;
      this.focusGoal.copy(off.multiplyScalar(0.45));
      this.zoomGoal = zoom;
    }
  }

  render(dt, t) {
    this.focusOffset.lerp(this.focusGoal, 1 - Math.exp(-dt * 2.5));
    this.zoom += (this.zoomGoal - this.zoom) * (1 - Math.exp(-dt * 2.5));
    const sway = this.reduced ? 0 : 1;
    const cam = this.camera;
    cam.position.copy(this.camBase).lerp(this.camTarget, this.zoom).add(this.focusOffset);
    cam.position.x += Math.sin(t * 0.21) * 0.12 * sway;
    cam.position.y += Math.sin(t * 0.17) * 0.06 * sway;
    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2);
      cam.position.x += Math.sin(t * 57) * 0.05 * this.cameraShake * sway;
    }
    cam.lookAt(this.camTarget.clone().add(this.focusOffset));
    this.sky.u.uTime.value = t;
    this.post.render(this.scene, cam, t);
    this.governor(dt);
  }

  /** Drop quality if frames are slow for a sustained stretch; never climbs back on its own mid-scene. */
  governor(dt) {
    if (this.qualityLocked) return;
    this.frameTimes.push(dt);
    if (this.frameTimes.length > 90) this.frameTimes.shift();
    this.govTimer += dt;
    if (this.govTimer < 3 || this.frameTimes.length < 60) return;
    const sorted = [...this.frameTimes].sort((a, b) => a - b);
    const p50 = sorted[Math.floor(sorted.length / 2)];
    if (p50 > 1 / 45 && this.quality !== 'low') {
      this.setQuality(this.quality === 'high' ? 'medium' : 'low');
      this.govTimer = 0;
      this.frameTimes = [];
      this.onQualityDrop?.(this.quality);
    }
  }

  worldToScreen(v) {
    const p = v.clone().project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * this.size.w, y: (-p.y * 0.5 + 0.5) * this.size.h, behind: p.z > 1 };
  }

  pickGround(clientX, clientY) {
    const ndc = new THREE.Vector2((clientX / this.size.w) * 2 - 1, -(clientY / this.size.h) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    return ray;
  }
}
