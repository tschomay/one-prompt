// The cast, built from primitives, with their personalities in their idle and emote animations.
import * as THREE from 'three';
import { toon, canvasTexture } from './materials.js';
import { mesh, sunflower } from './props.js';

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ease = (t) => t * t * (3 - 2 * t);

// ---------------------------------------------------------------- Dot

const DOT_VERT = /* glsl */ `
  varying vec3 vN; varying vec3 vV; varying vec3 vP;
  void main() {
    vP = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const DOT_FRAG = /* glsl */ `
  uniform float uTime; uniform float uGlow; uniform float uFade;
  varying vec3 vN; varying vec3 vV; varying vec3 vP;
  float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  void main() {
    float f = 1.0 - max(dot(vN, vV), 0.0);
    vec3 base = mix(vec3(0.10, 0.07, 0.22), vec3(0.20, 0.15, 0.40), clamp(vP.y * 2.0 + 0.6, 0.0, 1.0));
    vec3 col = base;
    // stars inside: a 3D cell field sampled along the view ray (cheap parallax)
    float stars = 0.0;
    for (int k = 0; k < 3; k++) {
      vec3 q = vP * (9.0 + float(k) * 5.0) - vV * float(k) * 0.9;
      vec3 id = floor(q); vec3 fr = fract(q) - 0.5;
      float h = hash(id + float(k) * 17.0);
      float tw = 0.55 + 0.45 * sin(uTime * (1.5 + 3.0 * fract(h * 9.0)) + h * 30.0);
      stars += step(0.86, h) * smoothstep(0.17, 0.0, length(fr)) * tw;
    }
    col += vec3(0.95, 0.9, 1.0) * stars * 0.9;
    col += vec3(0.72, 0.62, 1.0) * pow(f, 2.4) * (0.9 + uGlow);
    gl_FragColor = vec4(col, 1.0 - uFade);
  }
`;

export function makeDot() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const u = { uTime: { value: 0 }, uGlow: { value: 0 }, uFade: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ vertexShader: DOT_VERT, fragmentShader: DOT_FRAG, uniforms: u, transparent: true });
  const geo = new THREE.SphereGeometry(0.27, 28, 20);
  const blob = new THREE.Mesh(geo, mat);
  blob.position.y = 0.25;
  blob.scale.set(1, 0.9, 1);
  body.add(blob);

  // eyes look toward +z (the camera side)
  const eyes = new THREE.Group();
  eyes.position.set(0, 0.31, 0.2);
  body.add(eyes);
  const eyeWhite = new THREE.SphereGeometry(0.088, 14, 10);
  eyeWhite.scale(0.85, 1.12, 0.45);
  const pupilGeo = new THREE.SphereGeometry(0.046, 10, 8);
  pupilGeo.scale(0.9, 1.05, 0.5);
  const whiteMat = new THREE.MeshBasicMaterial({ color: '#fffaf0' });
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#140c26' });
  const eyeList = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(s * 0.095, 0, 0);
    e.rotation.y = s * 0.28;
    const w = new THREE.Mesh(eyeWhite, whiteMat);
    const p = new THREE.Mesh(pupilGeo, pupilMat);
    p.position.z = 0.028;
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 4), whiteMat);
    glint.position.set(0.012, 0.016, 0.045);
    e.add(w, p, glint);
    eyes.add(e);
    eyeList.push({ e, p });
  }
  // feet
  const feet = [];
  for (const s of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 6), new THREE.MeshBasicMaterial({ color: '#1a1232' }));
    f.scale.set(1, 0.55, 1.3);
    f.position.set(s * 0.11, 0.035, 0.04);
    body.add(f);
    feet.push(f);
  }
  // waving arm nub
  const arm = new THREE.Group();
  arm.position.set(0.24, 0.27, 0.04);
  const nub = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), mat);
  nub.scale.set(0.8, 1.5, 0.8);
  nub.position.y = 0.07;
  arm.add(nub);
  arm.scale.setScalar(0.001);
  body.add(arm);
  // soft violet pool beneath (Dot has no shadow; it IS one)
  const poolTex = canvasTexture(64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshBasicMaterial({ color: '#6c5ad6', alphaMap: poolTex, transparent: true, opacity: 0.5, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.015;
  root.add(pool);

  const st = {
    root, body, blob, eyes, eyeList, feet, arm, pool, u,
    look: new THREE.Vector2(0, 0), lookTarget: new THREE.Vector2(0, 0),
    blinkT: 2, emote: null, emoteT: 0, hop: 0, walking: false, shiver: 0, squash: 0,
  };
  return st;
}

/** Per-frame Dot animation. `dt` seconds, `t` total time. */
export function animateDot(d, dt, t, reduced) {
  d.u.uTime.value = t;
  // eyes drift toward their target
  d.look.lerp(d.lookTarget, 1 - Math.exp(-dt * 8));
  for (const { p } of d.eyeList) p.position.set(d.look.x * 0.022, d.look.y * 0.026, 0.028);
  // blink
  d.blinkT -= dt;
  let blink = 1;
  if (d.blinkT < 0.12) blink = Math.abs(d.blinkT - 0.06) / 0.06;
  if (d.blinkT < 0) d.blinkT = 2 + Math.random() * 3;
  d.sleepyAmt = (d.sleepyAmt || 0) + (((d.sleepy ? 1 : 0) - (d.sleepyAmt || 0)) * (1 - Math.exp(-dt * 1.5)));
  d.eyes.scale.y = Math.max(0.08, blink) * (d.emote === 'shiver' ? 0.55 : 1) * (1 - 0.7 * d.sleepyAmt);
  // idle breathing / squash
  const breathe = reduced ? 0 : Math.sin(t * 2.2) * 0.025;
  d.squash *= Math.exp(-dt * 7);
  const sq = d.squash;
  let sx = 1 + breathe * 0.5 + sq * 0.25;
  let sy = 1 - breathe + -sq * 0.3;
  let rotZ = 0;
  let y = d.hop;
  // emotes
  if (d.emote) {
    d.emoteT += dt;
    const e = d.emoteT;
    switch (d.emote) {
      case 'hop': y += Math.max(0, Math.sin(Math.min(e, 0.5) * Math.PI * 2)) * 0.18; if (e > 0.5) d.emote = null; break;
      case 'shiver': rotZ = Math.sin(e * 60) * 0.06 * Math.max(0, 1 - e / 1.2); sx *= 0.94; sy *= 0.94; if (e > 1.2) d.emote = null; break;
      case 'hide': sy *= 1 - 0.45 * ease(clamp01(e * 3)); sx *= 1 + 0.2 * ease(clamp01(e * 3)); if (e > 1.6) d.emote = null; break;
      case 'lookUp': d.lookTarget.set(0, 1); if (e > 1.4) d.emote = null; break;
      case 'lookDown': d.lookTarget.set(0, -1); sy *= 0.96; if (e > 1.4) d.emote = null; break;
      case 'droop': sy *= 0.86; sx *= 1.06; d.lookTarget.set(0, -0.8); if (e > 1.8) d.emote = null; break;
      case 'wave': {
        const k = ease(clamp01(e * 4)) * (1 - ease(clamp01((e - 1.4) * 4)));
        d.arm.scale.setScalar(Math.max(0.001, k));
        d.arm.rotation.z = -0.5 + Math.sin(e * 14) * 0.5;
        if (e > 1.7) { d.emote = null; d.arm.scale.setScalar(0.001); }
        break;
      }
      case 'talk': sy *= 1 + Math.sin(e * 22) * 0.03; if (e > 0.6) d.emote = null; break;
      default: d.emote = null;
    }
  }
  if (d.shiver > 0) {
    d.shiver = Math.max(0, d.shiver - dt);
    rotZ += Math.sin(t * 70) * 0.05 * Math.min(1, d.shiver * 3);
  }
  d.body.scale.set(sx, sy, sx);
  d.body.position.y = y;
  d.body.rotation.z = rotZ;
  d.pool.material.opacity = 0.45 * (1 - Math.min(1, y * 3));
}

export function dotEmote(d, name) {
  d.emote = name;
  d.emoteT = 0;
  if (name === 'hop') d.squash = 0.8;
}

// ---------------------------------------------------------------- Horace the sundial

export function makeHorace() {
  const root = new THREE.Group();
  const bob = new THREE.Group();
  root.add(bob);
  const stone = toon('#dccfb3');
  const stoneDark = toon('#b9a989');
  const prof = [[0.0, 0], [0.4, 0], [0.4, 0.1], [0.33, 0.14], [0.3, 0.2], [0.23, 0.25], [0.21, 0.75], [0.27, 0.8], [0.3, 0.86], [0.42, 0.9], [0.42, 0.96], [0.0, 0.96]].map(([x, y]) => new THREE.Vector2(x, y));
  bob.add(mesh(new THREE.LatheGeometry(prof, 18), stone));
  // dial
  const dialTex = canvasTexture(256, 256, (ctx, w) => {
    ctx.fillStyle = '#e8ddc4';
    ctx.fillRect(0, 0, w, w);
    ctx.translate(128, 128);
    ctx.strokeStyle = '#8a7a5a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 112, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#6b5b3e';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const R = ['VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'I', 'II', 'III', 'IV', 'V', 'VI'];
    R.forEach((n, i) => {
      const a = Math.PI + (i / 12) * Math.PI;
      ctx.save();
      ctx.rotate(a + Math.PI / 2);
      ctx.fillText(n, 0, -92);
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 70, Math.sin(a) * 70);
      ctx.lineTo(Math.cos(a) * 78, Math.sin(a) * 78);
      ctx.stroke();
    });
  });
  const dial = new THREE.CylinderGeometry(0.42, 0.42, 0.05, 32);
  const dialMesh = new THREE.Mesh(dial, [toon('#cbbd9e'), new THREE.MeshToonMaterial({ map: dialTex }), toon('#cbbd9e')]);
  dialMesh.position.y = 0.985;
  dialMesh.receiveShadow = true;
  bob.add(dialMesh);
  const tri = new THREE.Shape();
  tri.moveTo(-0.3, 0);
  tri.lineTo(0.3, 0);
  tri.lineTo(-0.3, 0.34);
  tri.closePath();
  const gnomon = new THREE.ExtrudeGeometry(tri, { depth: 0.035, bevelEnabled: false });
  gnomon.translate(0, 0, -0.0175);
  gnomon.rotateY(Math.PI / 2);
  const gm = mesh(gnomon, toon('#b98a4a'));
  gm.position.y = 1.01;
  gm.castShadow = true;
  bob.add(gm);
  // face on the column, toward the camera
  const face = new THREE.Group();
  face.position.set(0, 0.55, 0.215);
  bob.add(face);
  const eyeW = new THREE.SphereGeometry(0.055, 12, 8);
  eyeW.scale(1, 1.15, 0.35);
  const brows = [];
  const pupils = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(eyeW, new THREE.MeshBasicMaterial({ color: '#fffaf0' }));
    w.position.set(s * 0.075, 0.07, 0);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), new THREE.MeshBasicMaterial({ color: '#2a2140' }));
    p.position.set(s * 0.075, 0.065, 0.02);
    const brow = mesh(new THREE.BoxGeometry(0.11, 0.03, 0.04), stoneDark);
    brow.position.set(s * 0.078, 0.145, 0.0);
    brow.rotation.z = s * -0.18;
    face.add(w, p, brow);
    brows.push(brow);
    pupils.push(p);
  }
  // handlebar moustache
  const stache = new THREE.Group();
  stache.position.set(0, -0.02, 0.02);
  face.add(stache);
  const stacheMat = toon('#8d8170');
  for (const s of [-1, 1]) {
    const curl = new THREE.TorusGeometry(0.06, 0.026, 6, 12, Math.PI * 1.3);
    const c = mesh(curl, stacheMat);
    c.position.set(s * 0.07, 0, 0);
    c.rotation.set(0, 0, s > 0 ? Math.PI * 0.85 : Math.PI * 1.15 - Math.PI * 1.3 + Math.PI);
    c.scale.x = s;
    stache.add(c);
  }
  const mid = mesh(new THREE.SphereGeometry(0.04, 8, 6), stacheMat);
  mid.scale.set(1.4, 0.8, 0.8);
  stache.add(mid);
  return { root, bob, face, brows, pupils, stache, talkT: 0, look: 0 };
}

export function animateHorace(h, dt, t, reduced) {
  h.talkT = Math.max(0, h.talkT - dt);
  const talking = h.talkT > 0 ? 1 : 0;
  h.bob.position.y = talking * Math.abs(Math.sin(t * 9)) * 0.025;
  h.bob.rotation.z = (reduced ? 0 : Math.sin(t * 0.7) * 0.01) + talking * Math.sin(t * 5) * 0.03;
  h.stache.position.y = -0.02 + talking * Math.sin(t * 18) * 0.008;
  h.brows.forEach((b, i) => { b.position.y = 0.145 + talking * (0.012 + Math.sin(t * 7 + i) * 0.01); });
  h.pupils.forEach((p) => { p.position.x = Math.sign(p.position.x) * 0.075 + h.look * 0.02; });
}

// ---------------------------------------------------------------- Gloria

export function makeGloria() {
  const sf = sunflower({ height: 1.6, headR: 0.62, petals: 22, lashes: true, seed: 7 });
  return { ...sf, root: sf.group, swoonT: 0, huffT: 0, leanAmt: 0, leanTarget: 0, leanDir: new THREE.Vector3(1, 0, 0), talkT: 0 };
}

/** Sunflower heads (Gloria and sprouts) follow the sun; Gloria has moods. */
export function animateFlower(f, dt, t, sunDir, reduced) {
  // face toward the sun (yaw + pitch), unless huffing or leaning
  const yaw = Math.atan2(sunDir.x, sunDir.z + 0.6);
  const pitch = -Math.asin(Math.min(0.9, sunDir.y)) * 0.6 + 0.25;
  let targetYaw = yaw;
  if (f.talkT > 0 || f.swoonT > 0) targetYaw = yaw * 0.25; // turn to face us while talking
  if (f.huffT > 0) { f.huffT -= dt; targetYaw = yaw + Math.PI * 0.7; }
  f.pivot.rotation.y += (targetYaw - f.pivot.rotation.y) * (1 - Math.exp(-dt * 4));
  f.pivot.rotation.x += (pitch - f.pivot.rotation.x) * (1 - Math.exp(-dt * 4));
  if (f.leanTarget !== undefined) {
    f.leanAmt += (f.leanTarget - f.leanAmt) * (1 - Math.exp(-dt * 2.5));
    const ax = new THREE.Vector3(f.leanDir.z, 0, -f.leanDir.x).normalize();
    f.group.quaternion.setFromAxisAngle(ax, f.leanAmt * 0.95);
  }
  let sway = reduced ? 0 : Math.sin(t * 1.3 + (f.seed || 0)) * 0.03;
  if (f.swoonT > 0) { f.swoonT -= dt; sway += Math.sin(t * 6) * 0.12 * Math.min(1, f.swoonT); }
  f.head.rotation.z = sway;
  if (f.talkT > 0) { f.talkT -= dt; f.mouth.scale.y = 1 + Math.abs(Math.sin(t * 16)) * 0.9; } else f.mouth.scale.y = 1;
}

// ---------------------------------------------------------------- Ambrose

export function makeAmbrose() {
  const root = new THREE.Group();
  const bodyG = new THREE.Group();
  root.add(bodyG);
  const shellGeo = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  shellGeo.scale(0.47, 0.62, 0.5);
  const nonIdx = shellGeo.toNonIndexed();
  const col = new Float32Array(nonIdx.attributes.position.count * 3);
  const a = new THREE.Color('#7a8b4a');
  const b = new THREE.Color('#a3a65d');
  for (let i = 0; i < col.length / 9; i++) {
    const c = (i * 7919) % 3 === 0 ? b : a;
    for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], i * 9 + k * 3);
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(col, 3));
  nonIdx.computeVertexNormals();
  const shellMat = new THREE.MeshToonMaterial({ vertexColors: true }); // non-indexed geometry → faceted normals
  const shell = mesh(nonIdx, shellMat);
  shell.position.y = 0.16;
  bodyG.add(shell);
  const rim = mesh(new THREE.TorusGeometry(0.48, 0.05, 6, 20), toon('#5f6b3a'));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.17;
  rim.scale.z = 1.06;
  bodyG.add(rim);
  const moss = mesh(new THREE.SphereGeometry(0.16, 8, 5), toon('#8fbf5a'));
  moss.scale.set(1, 0.35, 1);
  moss.position.set(0.05, 0.76, -0.05);
  bodyG.add(moss);
  // head + neck, facing local +z
  const head = new THREE.Group();
  head.position.set(0, 0.3, 0.46);
  bodyG.add(head);
  const skin = toon('#b9b07a');
  const neck = mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.2, 8), skin);
  neck.rotation.x = Math.PI / 2.6;
  head.add(neck);
  const skull = mesh(new THREE.SphereGeometry(0.15, 12, 10), skin);
  skull.scale.set(1, 0.9, 1.15);
  skull.position.set(0, 0.07, 0.12);
  head.add(skull);
  const lids = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: '#1d1430' }));
    e.position.set(s * 0.075, 0.12, 0.23);
    head.add(e);
    const lid = mesh(new THREE.SphereGeometry(0.042, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), skin);
    lid.position.copy(e.position);
    lid.rotation.x = -0.3;
    head.add(lid);
    lids.push(lid);
  }
  const smile = mesh(new THREE.TorusGeometry(0.05, 0.01, 4, 8, Math.PI), toon('#4a3a2a'));
  smile.rotation.z = Math.PI;
  smile.position.set(0, 0.04, 0.27);
  head.add(smile);
  const legs = [];
  for (const [x, z] of [[-0.3, 0.25], [0.3, 0.25], [-0.3, -0.25], [0.3, -0.25]]) {
    const l = mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.18, 7), skin);
    l.position.set(x, 0.09, z);
    bodyG.add(l);
    legs.push(l);
  }
  return { root, bodyG, head, lids, legs, walkT: 0, walking: false, sleepy: 0.55, sleep: false, talkT: 0, selected: false };
}

export function animateAmbrose(a, dt, t, reduced) {
  const lidClose = a.sleep ? 1 : a.sleepy + (Math.sin(t * 0.7) > 0.97 ? 0.45 : 0);
  a.lids.forEach((l) => { l.rotation.x = -0.3 + lidClose * 1.2; l.scale.y = 1; });
  if (a.walking) {
    a.walkT += dt * 6;
    a.legs.forEach((l, i) => { l.position.y = 0.09 + Math.max(0, Math.sin(a.walkT + (i % 2 ? Math.PI : 0))) * 0.05; });
    a.bodyG.position.y = Math.abs(Math.sin(a.walkT)) * 0.02;
  } else {
    a.bodyG.position.y = 0;
  }
  a.head.position.z = 0.46 + (reduced ? 0 : Math.sin(t * 0.9) * 0.015) + (a.talkT > 0 ? Math.sin(t * 10) * 0.02 : 0);
  if (a.talkT > 0) a.talkT -= dt;
  a.head.rotation.x = a.sleep ? 0.35 : 0;
}

// ---------------------------------------------------------------- sprouts (grown seeds)

export function makeSprout(seed) {
  const sf = sunflower({ height: 0.95, headR: 0.5, petals: 14, seed });
  return { ...sf, root: sf.group, grow: 0 };
}
