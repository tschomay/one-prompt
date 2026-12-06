// Geometry builder: accumulate coloured primitives, then merge into ONE BufferGeometry with
// position/normal/color. Whole rooms, whole characters become single draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpS = new THREE.Vector3();
const tmpP = new THREE.Vector3();

export class Builder {
  constructor() { this.parts = []; }
  add(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.deleteAttribute('uv');
    tmpE.set(rot[0], rot[1], rot[2]);
    tmpQ.setFromEuler(tmpE);
    tmpM.compose(tmpP.set(pos[0], pos[1], pos[2]), tmpQ, tmpS.set(scale[0], scale[1], scale[2]));
    g.applyMatrix4(tmpM);
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.parts.push(g);
    return this;
  }
  box(w, h, d, color, pos, rot) { return this.add(new THREE.BoxGeometry(w, h, d), color, pos, rot); }
  cyl(rt, rb, h, color, pos, rot, seg = 12) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, pos, rot); }
  sphere(r, color, pos, scale = [1, 1, 1], seg = 12) { return this.add(new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.75 | 0)), color, pos, [0, 0, 0], scale); }
  cone(r, h, color, pos, rot, seg = 10) { return this.add(new THREE.ConeGeometry(r, h, seg), color, pos, rot); }
  capsule(r, len, color, pos, rot, scale = [1, 1, 1]) { return this.add(new THREE.CapsuleGeometry(r, len, 4, 10), color, pos, rot, scale); }
  torus(r, t, color, pos, rot, arc = Math.PI * 2) { return this.add(new THREE.TorusGeometry(r, t, 6, 16, arc), color, pos, rot); }
  geometry() {
    if (!this.parts.length) return new THREE.BufferGeometry();
    const g = mergeGeometries(this.parts, false);
    g.computeBoundingSphere();
    return g;
  }
}
