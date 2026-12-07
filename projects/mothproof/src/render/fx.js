import * as THREE from 'three';
import { puffTexture } from './materials.js';

// Pooled cotton-puff particles (one draw call) and expanding rings.
export class Fx {
  constructor(scene, max = 320) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.ttl = new Float32Array(max); this.s0 = new Float32Array(max); this.grav = new Float32Array(max);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4)); geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: puffTexture() }, scale: { value: 600 } }, transparent: true, depthWrite: false,
      vertexShader: 'attribute float size; attribute vec4 color; varying vec4 vC; uniform float scale; void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=size*scale/-mv.z; gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform sampler2D map; varying vec4 vC; void main(){ vec4 t=texture2D(map,gl_PointCoord); gl_FragColor=vec4(vC.rgb,vC.a*t.a); }',
    });
    this.points = new THREE.Points(geo, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5; scene.add(this.points);
    this.geo = geo; this.cursor = 0; this.rings = []; this.scene = scene;
    for (let i = 0; i < max; i++) { this.life[i] = 0; this.col[i * 4 + 3] = 0; }
  }
  burst(x, y, z, color, n = 8, spread = 1, up = 1, size = 0.22, ttl = 0.6, grav = 2.2) {
    const c = new THREE.Color(color);
    for (let k = 0; k < n; k++) {
      const i = this.cursor = (this.cursor + 1) % this.max;
      const a = Math.random() * 6.283, sp = (0.3 + Math.random()) * spread;
      this.pos.set([x, y, z], i * 3); this.vel.set([Math.cos(a) * sp, (0.6 + Math.random()) * up, Math.sin(a) * sp], i * 3);
      this.col.set([c.r, c.g, c.b, 0.95], i * 4); this.s0[i] = size * (0.7 + Math.random() * 0.6); this.size[i] = this.s0[i]; this.life[i] = this.ttl[i] = ttl * (0.7 + Math.random() * 0.5); this.grav[i] = grav;
    }
  }
  ring(x, z, radius, color, y = 0.17, ttl = 0.5) {
    const g = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    g.rotation.x = -Math.PI / 2; g.position.set(x, y, z); g.userData = { r: radius, t: 0, ttl }; g.scale.setScalar(0.05); g.renderOrder = 4; this.scene.add(g); this.rings.push(g);
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.col[i * 4 + 3] = 0; continue; }
      this.life[i] -= dt; const f = Math.max(0, this.life[i] / this.ttl[i]);
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.pos[i * 3 + 1] < 0.15) { this.pos[i * 3 + 1] = 0.15; this.vel[i * 3 + 1] *= -0.3; }
      this.col[i * 4 + 3] = f * 0.9; this.size[i] = this.s0[i] * (0.5 + f * 0.7);
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.color.needsUpdate = this.geo.attributes.size.needsUpdate = true;
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i], u = r.userData; u.t += dt; const f = u.t / u.ttl;
      if (f >= 1) { this.scene.remove(r); r.geometry.dispose(); r.material.dispose(); this.rings.splice(i, 1); continue; }
      r.scale.setScalar(Math.max(0.05, u.r * (1 - Math.pow(1 - f, 3)))); r.material.opacity = 0.8 * (1 - f);
    }
  }
}
