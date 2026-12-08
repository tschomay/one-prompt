import * as THREE from 'three';
import { clayMaterial, makeClay } from './clay.js';
import { COLOR } from './room-view.js';

// The finger-sculpt ending (docs/design.md § Ending). Wedge sits on the last shelf and the kiln glows behind
// it. A drag pulls the clay out at the touch point, and each distance pulled unlocks a form: arms, then a
// mouth, then a second thumbprint. The countdown is 25 s. There is no fail state: when it ends, the door
// closes on whatever Wedge became.

export const SCULPT = Object.freeze({ seconds: 25, armsAt: 1.2, mouthAt: 2.6, printAt: 4.2, reach: 0.55, maxOffset: 0.55 });

const CENTRE = new THREE.Vector3(0, 0.2, 0); // Wedge's centre: the sphere sits on the shelf

// Reduced motion: forms appear at once, and the kiln does not pulse.
let calm = false;
const RADIUS = 0.9;
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const DOOR_OPEN_Y = 6.2;
const DOOR_SHUT_Y = 1.0;

export function createSculpt() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2d211b');
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight('#fff1de', '#4a3428', 2.0));
  const key = new THREE.DirectionalLight('#ffe7c8', 2.2);
  key.position.set(-4, 7, 5);
  scene.add(key);

  // The kiln behind Wedge: a dark box with the ember mouth glowing through it, and the door that comes down
  // over it at the end.
  const kiln = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.2, 0.4), makeClay(COLOR.kiln));
  kiln.position.set(0, 1.0, -1.6);
  scene.add(kiln);
  const kilnMat = makeClay(COLOR.ember, { emissive: COLOR.ember, emissiveIntensity: 0.8 });
  const mouth = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.0), kilnMat);
  mouth.position.set(0, 1.0, -1.39);
  scene.add(mouth);
  const door = new THREE.Mesh(new THREE.BoxGeometry(4.0, 3.0, 0.3), clayMaterial(COLOR.shelf));
  door.position.set(0, DOOR_OPEN_Y, -1.2);
  scene.add(door);

  // The shelf Wedge sits on.
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.3, 2.2), clayMaterial(COLOR.shelf));
  shelf.position.set(0, -0.85, 0);
  scene.add(shelf);

  // Wedge: a sphere whose rest positions are kept, so every drag is measured against them.
  const geo = new THREE.SphereGeometry(RADIUS, 80, 60);
  const pos = geo.attributes.position;
  const rest = Float32Array.from(pos.array);
  const wedge = new THREE.Mesh(geo, makeClay(COLOR.greenware, { bump: 0.05 }));
  wedge.position.copy(CENTRE);
  scene.add(wedge);

  // Forms: each one grows in over a moment when its pull distance is reached.
  const forms = { arms: null, mouth: null, print: null };
  const growing = [];
  const grow = (obj, dur = 0.7) => {
    if (calm) {
      obj.scale.setScalar(1);
      return;
    }
    obj.scale.setScalar(0.001);
    growing.push({ obj, t: 0, dur });
  };
  function spawnArms() {
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.95, 16), makeClay(COLOR.greenware, { bump: 0.05 }));
      arm.position.set(s * 0.92, 0.12, 0.05);
      arm.rotation.z = -s * 1.0;
      g.add(arm);
    }
    wedge.add(g);
    forms.arms = g;
    grow(g);
  }
  function spawnMouth() {
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 12, 30, Math.PI), clayMaterial('#4a3426'));
    m.rotation.z = Math.PI; // the lower half: a smile
    m.position.set(0, -0.12, 0.86);
    wedge.add(m);
    forms.mouth = m;
    grow(m, 0.6);
  }
  function spawnPrint(worldPoint) {
    const n = worldPoint.clone().sub(CENTRE).normalize();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), clayMaterial(COLOR.blush));
    disc.quaternion.setFromUnitVectors(Z_AXIS, n);
    disc.position.copy(n).multiplyScalar(RADIUS + 0.01);
    const ridge = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.16, 26), clayMaterial('#c98a70'));
    ridge.position.z = 0.004;
    disc.add(ridge);
    wedge.add(disc);
    forms.print = disc;
    grow(disc, 0.5);
  }

  // Dragging: the pointer's ray meets a plane through Wedge's centre, facing the camera. The movement on
  // that plane pulls the vertices near the touch point, outward along the drag, and never past maxOffset.
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane();
  const hitV = new THREE.Vector3();
  const local = new THREE.Vector3();
  const camDir = new THREE.Vector3();
  let drag = null; // { last: Vector3 on the plane, surface: Vector3 on the sphere }
  let pulled = 0;
  let left = SCULPT.seconds;
  let running = false;
  let expired = false;
  let doorT = -1; // -1: the door is up; 0 to 1: closing; 1: shut
  let clock = 0;

  const toNdc = (clientX, clientY, rect) => {
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  };

  function pullAt(at, vec) {
    local.copy(at).sub(CENTRE);
    const reach2 = SCULPT.reach * SCULPT.reach;
    const arr = pos.array;
    for (let i = 0; i < pos.count; i++) {
      const cx = arr[i * 3];
      const cy = arr[i * 3 + 1];
      const cz = arr[i * 3 + 2];
      const dx = cx - local.x;
      const dy = cy - local.y;
      const dz = cz - local.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > reach2) continue;
      const f = (1 - Math.sqrt(d2) / SCULPT.reach) ** 2 * 0.9;
      let nx = cx + vec.x * f;
      let ny = cy + vec.y * f;
      let nz = cz + vec.z * f;
      const ox = nx - rest[i * 3];
      const oy = ny - rest[i * 3 + 1];
      const oz = nz - rest[i * 3 + 2];
      const ol = Math.hypot(ox, oy, oz);
      if (ol > SCULPT.maxOffset) {
        const s = SCULPT.maxOffset / ol;
        nx = rest[i * 3] + ox * s;
        ny = rest[i * 3 + 1] + oy * s;
        nz = rest[i * 3 + 2] + oz * s;
      }
      arr[i * 3] = nx;
      arr[i * 3 + 1] = ny;
      arr[i * 3 + 2] = nz;
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }

  function checkForms(at) {
    if (!forms.arms && pulled >= SCULPT.armsAt) spawnArms();
    if (!forms.mouth && pulled >= SCULPT.mouthAt) spawnMouth();
    if (!forms.print && pulled >= SCULPT.printAt) spawnPrint(at);
  }

  function pointerDown(clientX, clientY, rect) {
    if (!running || expired) return false;
    toNdc(clientX, clientY, rect);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObject(wedge, false);
    if (hits.length === 0) return false;
    camera.getWorldDirection(camDir);
    plane.setFromNormalAndCoplanarPoint(camDir.negate(), CENTRE);
    drag = { last: hits[0].point.clone(), surface: hits[0].point.clone() };
    return true;
  }

  function pointerMove(clientX, clientY, rect) {
    if (!drag) return;
    toNdc(clientX, clientY, rect);
    ray.setFromCamera(ndc, camera);
    if (!ray.ray.intersectPlane(plane, hitV)) return;
    const delta = hitV.clone().sub(drag.last);
    drag.last.copy(hitV);
    const d = delta.length();
    if (d < 1e-5) return;
    const hits = ray.intersectObject(wedge, false);
    if (hits.length > 0) drag.surface.copy(hits[0].point);
    pullAt(drag.surface, delta);
    pulled += d;
    checkForms(drag.surface);
  }

  function pointerUp() {
    drag = null;
  }

  function setCalm(on) {
    calm = !!on;
  }

  function resize(aspect) {
    // width-limited on a phone: step the camera back until the shelf fits
    const dist = Math.max(6.2, 2.1 / (Math.tan(THREE.MathUtils.degToRad(15)) * aspect));
    camera.aspect = aspect;
    camera.position.set(0, 1.2, dist);
    camera.lookAt(0, 0.2, 0);
    applyLift();
  }

  // Raise the figure up the frame by a share of the frame's height (0 centres it), without tilting the camera. The
  // title and credits sheets cover the lower half of the screen, so they lift the figure into the upper half; the
  // ending keeps it centred so that it can be dragged. The offset keeps the camera's own aspect (setViewOffset sets it).
  let lift = 0;
  function applyLift() {
    if (lift) camera.setViewOffset(camera.aspect, 1, 0, lift, camera.aspect, 1);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  function setLift(share) {
    lift = share;
    applyLift();
  }

  function start() {
    for (const k of Object.keys(forms)) {
      if (forms[k]) {
        forms[k].removeFromParent();
        forms[k] = null;
      }
    }
    growing.length = 0;
    pos.array.set(rest);
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    pulled = 0;
    left = SCULPT.seconds;
    running = false;
    expired = false;
    doorT = -1;
    drag = null;
    door.position.y = DOOR_OPEN_Y;
  }

  function begin() {
    running = true;
  }

  function closeDoor() {
    doorT = 0;
  }

  function update(dt) {
    clock += dt;
    for (let i = growing.length - 1; i >= 0; i--) {
      const gr = growing[i];
      gr.t += dt;
      const k = Math.min(1, gr.t / gr.dur);
      gr.obj.scale.setScalar(Math.max(0.001, 1 - (1 - k) ** 3));
      if (k >= 1) growing.splice(i, 1);
    }
    if (running && !expired) {
      left = Math.max(0, left - dt);
      if (left <= 0) {
        expired = true;
        running = false;
      }
    }
    if (doorT >= 0 && doorT < 1) doorT = Math.min(1, doorT + dt / 1.6);
    door.position.y = doorT < 0 ? DOOR_OPEN_Y : DOOR_OPEN_Y + (DOOR_SHUT_Y - DOOR_OPEN_Y) * (1 - (1 - doorT) ** 2);
    kilnMat.emissiveIntensity = calm ? 0.8 : 0.8 + 0.12 * Math.sin(clock * 4);
  }

  function render(renderer) {
    renderer.render(scene, camera);
  }

  return {
    scene,
    camera,
    resize,
    setLift,
    setCalm,
    start,
    begin,
    update,
    render,
    closeDoor,
    pointerDown,
    pointerMove,
    pointerUp,
    doorShut: () => doorT >= 1,
    get left() {
      return left;
    },
    get expired() {
      return expired;
    },
    get running() {
      return running;
    },
    get pulled() {
      return pulled;
    },
  };
}
