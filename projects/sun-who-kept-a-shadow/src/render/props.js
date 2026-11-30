// Procedural props. Everything here is built from primitives at runtime; nothing is loaded.
// Visible meshes never cast shadows — the logic-exact proxies do (ADR 0002) — but they receive them.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { toon, rng, canvasTexture } from './materials.js';

export function mesh(geo, mat, { cast = false, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

/** Jitter vertices a little for a hand-made look (deterministic). */
export function wobble(geo, amount, seed = 1, keepBottom = true) {
  const r = rng(seed);
  const p = geo.attributes.position;
  const map = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!map.has(k)) map.set(k, [(r() - 0.5) * amount, (r() - 0.5) * amount, (r() - 0.5) * amount]);
    const d = map.get(k);
    const yScale = keepBottom && p.getY(i) <= geo.boundingBox?.min.y + 0.001 ? 0 : 1;
    p.setXYZ(i, p.getX(i) + d[0], p.getY(i) + d[1] * yScale, p.getZ(i) + d[2]);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Vertical colour gradient baked into vertex colours. */
export function gradient(geo, bottom, top) {
  geo.computeBoundingBox();
  const a = new THREE.Color(bottom);
  const b = new THREE.Color(top);
  const p = geo.attributes.position;
  const col = new Float32Array(p.count * 3);
  const y0 = geo.boundingBox.min.y;
  const y1 = geo.boundingBox.max.y;
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) - y0) / Math.max(1e-6, y1 - y0);
    c.copy(a).lerp(b, t);
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

const white = '#ffffff';

// ---------------------------------------------------------------- blocks (map digits, per theme)

export function block(theme, h, seed) {
  const g = new THREE.Group();
  const r = rng(seed);
  switch (theme.block) {
    case 'hedge': {
      const geo = new RoundedBoxGeometry(0.98, h, 0.98, 3, 0.16);
      geo.translate(0, h / 2, 0);
      geo.computeBoundingBox();
      wobble(geo, 0.05, seed);
      gradient(geo, '#2f6e40', theme.blockColor);
      g.add(mesh(geo, toon(white, { vertexColors: true })));
      // leafy tufts on top
      for (let i = 0; i < 4; i++) {
        const s = new THREE.IcosahedronGeometry(0.2 + r() * 0.08, 0);
        s.translate((r() - 0.5) * 0.55, h - 0.02, (r() - 0.5) * 0.55);
        g.add(mesh(s, toon(theme.blockColor2)));
      }
      if (r() < 0.35) {
        for (let i = 0; i < 3; i++) {
          const f = new THREE.SphereGeometry(0.05, 6, 4);
          f.translate((r() - 0.5) * 0.8, 0.25 + r() * (h - 0.4), 0.5);
          g.add(mesh(f, toon(theme.flowers[i % theme.flowers.length])));
        }
      }
      break;
    }
    case 'hay': {
      const geo = new RoundedBoxGeometry(0.96, h, 0.96, 2, 0.12);
      geo.translate(0, h / 2, 0);
      geo.computeBoundingBox();
      wobble(geo, 0.03, seed);
      gradient(geo, '#c99a3b', theme.blockColor);
      g.add(mesh(geo, toon(white, { vertexColors: true })));
      for (const y of [0.3, h - 0.3]) {
        const band = new THREE.BoxGeometry(0.985, 0.05, 0.985);
        band.translate(0, y, 0);
        g.add(mesh(band, toon('#9c6b3a')));
      }
      break;
    }
    case 'rock': {
      const geo = new RoundedBoxGeometry(0.96, h, 0.96, 2, 0.18);
      geo.translate(0, h / 2, 0);
      geo.computeBoundingBox();
      wobble(geo, 0.12, seed);
      gradient(geo, '#626892', theme.blockColor);
      g.add(mesh(geo, toon(white, { vertexColors: true })));
      const cap = new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
      cap.scale(0.98, 0.35, 0.98);
      cap.translate(0, h - 0.06, 0);
      g.add(mesh(cap, toon('#f4f8ff')));
      break;
    }
    case 'wall': {
      const rows = Math.max(2, Math.round(h / 0.25));
      const bh = h / rows;
      for (let i = 0; i < rows; i++) {
        const n = 2 + (i % 2);
        const w = 0.98 / n;
        for (let j = 0; j < n; j++) {
          const b = new RoundedBoxGeometry(w - 0.02, bh - 0.02, 0.96, 1, 0.04);
          b.translate(-0.49 + w * (j + 0.5), bh * (i + 0.5), 0);
          const shade = new THREE.Color(theme.blockColor).offsetHSL(0, 0, (r() - 0.5) * 0.08);
          g.add(mesh(b, toon('#' + shade.getHexString())));
        }
      }
      const cap = new RoundedBoxGeometry(1.0, 0.08, 1.0, 1, 0.03);
      cap.translate(0, h + 0.03, 0);
      g.add(mesh(cap, toon('#e0c7a4')));
      for (let i = 0; i < 3; i++) {
        const m = new THREE.SphereGeometry(0.09 + r() * 0.05, 7, 5);
        m.scale(1, 0.45, 1);
        m.translate((r() - 0.5) * 0.7, h + 0.08, (r() - 0.5) * 0.7);
        g.add(mesh(m, toon('#86b35e')));
      }
      break;
    }
    default: { // standing stone
      const geo = new THREE.CylinderGeometry(0.36, 0.46, h, 6, 3);
      geo.translate(0, h / 2, 0);
      geo.computeBoundingBox();
      wobble(geo, 0.1, seed);
      gradient(geo, '#6d6885', theme.blockColor);
      const m = mesh(geo, toon(white, { vertexColors: true }));
      m.rotation.y = r() * Math.PI;
      g.add(m);
      const moss = new THREE.SphereGeometry(0.28, 7, 5);
      moss.scale(1, 0.4, 1);
      moss.translate(0.1, h * 0.35, 0.3);
      g.add(mesh(moss, toon('#7fa863')));
    }
  }
  return g;
}

// ---------------------------------------------------------------- trees

export function tree(theme, seed) {
  const g = new THREE.Group();
  const r = rng(seed);
  const trunk = new THREE.CylinderGeometry(0.1, 0.16, 1.05, 7);
  trunk.translate(0, 0.52, 0);
  g.add(mesh(trunk, toon(theme.trunk)));
  if (theme.name === 'hollow') {
    for (let i = 0; i < 3; i++) {
      const c = new THREE.ConeGeometry(0.62 - i * 0.14, 0.55, 8);
      c.translate(0, 1.0 + i * 0.3, 0);
      g.add(mesh(c, toon(i % 2 ? '#3f6f73' : '#4d8285')));
      const snow = new THREE.ConeGeometry(0.5 - i * 0.13, 0.22, 8);
      snow.translate(0, 1.2 + i * 0.3, 0);
      g.add(mesh(snow, toon('#f4f8ff')));
    }
    return g;
  }
  const blobs = [[0, 1.4, 0, 0.5], [0.3, 1.3, 0.1, 0.36], [-0.28, 1.32, -0.08, 0.38], [0.05, 1.62, -0.05, 0.34], [-0.05, 1.25, 0.32, 0.3]];
  for (const [x, y, z, s] of blobs) {
    const b = new THREE.IcosahedronGeometry(s, 1);
    wobble(b, 0.06, seed + x * 10);
    b.translate(x, y, z);
    const c = new THREE.Color(theme.tree).offsetHSL((r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.08);
    g.add(mesh(b, toon('#' + c.getHexString())));
  }
  if (theme.name === 'orchard') {
    for (let i = 0; i < 6; i++) {
      const a = new THREE.SphereGeometry(0.06, 6, 4);
      const ang = r() * Math.PI * 2;
      a.translate(Math.cos(ang) * 0.5, 1.15 + r() * 0.4, Math.sin(ang) * 0.5);
      g.add(mesh(a, toon('#e8463c')));
    }
  }
  return g;
}

// ---------------------------------------------------------------- parasol, bench, goal, seed, sunflower, ice

export function parasol(seed) {
  const g = new THREE.Group();
  const pole = new THREE.CylinderGeometry(0.025, 0.03, 1.05, 6);
  pole.translate(0, 0.52, 0);
  g.add(mesh(pole, toon('#e9dcc4')));
  const base = new THREE.CylinderGeometry(0.16, 0.2, 0.06, 10);
  base.translate(0, 0.03, 0);
  g.add(mesh(base, toon('#c8b89c')));
  const canopy = new THREE.ConeGeometry(0.62, 0.22, 16, 1, true);
  canopy.translate(0, 1.04, 0);
  // stripes via vertex colours
  const p = canopy.attributes.position;
  const col = new Float32Array(p.count * 3);
  const a = new THREE.Color(seed % 2 ? '#ff8fa3' : '#ff9f5a');
  const b = new THREE.Color('#fff6e3');
  for (let i = 0; i < p.count; i++) {
    const ang = Math.atan2(p.getZ(i), p.getX(i));
    const c = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 8) % 2 ? a : b;
    col.set([c.r, c.g, c.b], i * 3);
  }
  canopy.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.add(mesh(canopy, toon(white, { vertexColors: true, side: THREE.DoubleSide })));
  const fin = new THREE.SphereGeometry(0.05, 8, 6);
  fin.translate(0, 1.17, 0);
  g.add(mesh(fin, toon('#ffcf4a')));
  return g;
}

export function bench() {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const s = new RoundedBoxGeometry(0.86, 0.04, 0.2, 1, 0.015);
    s.translate(0, 0.38, -0.24 + i * 0.24);
    g.add(mesh(s, toon('#c98d5a')));
  }
  for (const x of [-0.36, 0.36]) for (const z of [-0.28, 0.28]) {
    const l = new THREE.BoxGeometry(0.05, 0.36, 0.05);
    l.translate(x, 0.18, z);
    g.add(mesh(l, toon('#4a4a5a')));
  }
  return g;
}

export function goalStone() {
  const g = new THREE.Group();
  const s = new THREE.CylinderGeometry(0.4, 0.44, 0.08, 20);
  s.translate(0, 0.04, 0);
  g.add(mesh(s, toon('#d9d2e9')));
  const tex = canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(64, 64, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(80, 54, 34, 0, Math.PI * 2);
    ctx.fill();
  });
  const inlay = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), new THREE.MeshBasicMaterial({ color: '#b9a7ff', alphaMap: tex, transparent: true, depthWrite: false, toneMapped: false }));
  inlay.rotation.x = -Math.PI / 2;
  inlay.position.y = 0.085;
  inlay.name = 'inlay';
  g.add(inlay);
  return g;
}

export function seedMound() {
  const g = new THREE.Group();
  const m = new THREE.SphereGeometry(0.3, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  m.scale(1.15, 0.42, 1.15);
  g.add(mesh(m, toon('#b47a52')));
  for (let i = 0; i < 5; i++) {
    const peb = new THREE.SphereGeometry(0.03, 5, 4);
    const a = i * 1.3;
    peb.translate(Math.cos(a) * 0.2, 0.07, Math.sin(a) * 0.2);
    g.add(mesh(peb, toon('#8a5a3c')));
  }
  const tip = new THREE.Group();
  for (const s of [-1, 1]) {
    const leaf = new THREE.SphereGeometry(0.09, 8, 5);
    leaf.scale(1.7, 0.45, 0.9);
    leaf.rotateZ(s * 0.35);
    leaf.translate(s * 0.1, 0.24, 0);
    tip.add(mesh(leaf, toon('#8fd66f')));
  }
  const stalk = new THREE.CylinderGeometry(0.018, 0.018, 0.2, 5);
  stalk.translate(0, 0.14, 0);
  tip.add(mesh(stalk, toon('#5aa04e')));
  tip.name = 'tip';
  g.add(tip);
  return g;
}

/** A sunflower with a face. Returns { group, head, face } so the head can track the sun. */
export function sunflower({ height = 1.15, headR = 0.5, petals = 16, color = '#ffcf4a', lashes = false, seed = 1 } = {}) {
  const group = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.04, height * 0.35, 0.02), new THREE.Vector3(-0.03, height * 0.7, -0.02), new THREE.Vector3(0, height, 0),
  ]);
  group.add(mesh(new THREE.TubeGeometry(curve, 10, 0.045, 6), toon('#5aa04e')));
  for (const [y, s] of [[0.35, 1], [0.6, -1]]) {
    const leaf = new THREE.SphereGeometry(0.16, 8, 5);
    leaf.scale(1.5, 0.25, 0.75);
    leaf.rotateZ(s * 0.5);
    leaf.translate(s * 0.18, height * y, 0);
    group.add(mesh(leaf, toon('#6cb85a')));
  }
  const head = new THREE.Group();
  head.position.y = height;
  group.add(head);
  const pivot = new THREE.Group(); // faces +z, rotated toward the sun
  head.add(pivot);
  const disc = new THREE.CylinderGeometry(headR * 0.55, headR * 0.6, 0.1, 20);
  disc.rotateX(Math.PI / 2);
  pivot.add(mesh(disc, toon('#7a4a2a')));
  const pet = new THREE.SphereGeometry(headR * 0.26, 6, 4);
  pet.scale(0.55, 1.25, 0.2);
  const petMat = toon(color);
  for (let i = 0; i < petals; i++) {
    const p = mesh(pet.clone(), petMat);
    const a = (i / petals) * Math.PI * 2;
    p.position.set(Math.cos(a) * headR * 0.78, Math.sin(a) * headR * 0.78, -0.01);
    p.rotation.z = a - Math.PI / 2;
    pivot.add(p);
  }
  const face = new THREE.Group();
  face.position.z = 0.06;
  pivot.add(face);
  const eyeGeo = new THREE.SphereGeometry(headR * 0.1, 8, 6);
  eyeGeo.scale(1, 1.25, 0.4);
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = mesh(eyeGeo, toon('#1d1430'));
    e.position.set(s * headR * 0.2, headR * 0.08, 0);
    face.add(e);
    eyes.push(e);
    const glint = new THREE.Mesh(new THREE.CircleGeometry(headR * 0.035, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    glint.position.set(s * headR * 0.2 + headR * 0.03, headR * 0.13, headR * 0.045);
    face.add(glint);
    if (lashes) {
      for (let k = -1; k <= 1; k++) {
        const l = new THREE.BoxGeometry(headR * 0.02, headR * 0.1, 0.01);
        l.translate(0, headR * 0.05, 0);
        const lm = mesh(l, toon('#1d1430'));
        lm.position.set(s * headR * 0.2 + k * headR * 0.06, headR * 0.2, 0);
        lm.rotation.z = -k * 0.4;
        face.add(lm);
      }
    }
  }
  const mouth = new THREE.TorusGeometry(headR * 0.12, headR * 0.022, 4, 10, Math.PI);
  mouth.rotateZ(Math.PI);
  const mouthMesh = mesh(mouth, toon('#1d1430'));
  mouthMesh.position.y = -headR * 0.12;
  face.add(mouthMesh);
  const cheeks = new THREE.CircleGeometry(headR * 0.07, 10);
  for (const s of [-1, 1]) {
    const c = new THREE.Mesh(cheeks, new THREE.MeshBasicMaterial({ color: '#ff8f8f', transparent: true, opacity: 0.55 }));
    c.position.set(s * headR * 0.33, -headR * 0.05, 0.01);
    face.add(c);
  }
  return { group, head, pivot, face, eyes, mouth: mouthMesh, seed };
}

export function iceBlock(h, seed) {
  const g = new THREE.Group();
  const geo = new RoundedBoxGeometry(0.9, h * 0.98, 0.9, 2, 0.1);
  geo.translate(0, h * 0.49, 0);
  geo.computeBoundingBox();
  wobble(geo, 0.04, seed);
  const m = new THREE.MeshToonMaterial({ color: '#cdeeff', transparent: true, opacity: 0.9, emissive: '#5aa6e8', emissiveIntensity: 0.55 });
  g.add(mesh(geo, m));
  const core = new RoundedBoxGeometry(0.62, h * 0.7, 0.62, 1, 0.08);
  core.translate(0, h * 0.42, 0);
  g.add(mesh(core, new THREE.MeshBasicMaterial({ color: '#e9f7ff', transparent: true, opacity: 0.35, depthWrite: false })));
  if (h < 0.6) {
    // snow drift: soft mound on top
    const s = new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    s.scale(0.95, 0.5, 0.95);
    s.translate(0, h * 0.6, 0);
    g.add(mesh(s, toon('#f4f8ff')));
  }
  return g;
}

export function flowers(theme, seed) {
  const g = new THREE.Group();
  const r = rng(seed);
  for (let i = 0; i < 5; i++) {
    const x = (r() - 0.5) * 0.7;
    const z = (r() - 0.5) * 0.7;
    const st = new THREE.CylinderGeometry(0.01, 0.01, 0.16, 3);
    st.translate(x, 0.08, z);
    g.add(mesh(st, toon('#5aa04e')));
    const b = new THREE.SphereGeometry(0.05, 6, 4);
    b.translate(x, 0.17, z);
    g.add(mesh(b, toon(theme.flowers[i % theme.flowers.length])));
  }
  return g;
}

export function grassTuft(color, seed) {
  const r = rng(seed);
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const c = new THREE.ConeGeometry(0.025, 0.16 + r() * 0.08, 3);
    c.translate((r() - 0.5) * 0.12, 0.08, (r() - 0.5) * 0.12);
    c.rotateZ((r() - 0.5) * 0.5);
    g.add(mesh(c, toon(color)));
  }
  return g;
}

export function pathStone(seed) {
  const r = rng(seed);
  const s = new THREE.CylinderGeometry(0.26 + r() * 0.06, 0.28 + r() * 0.06, 0.05, 9);
  s.translate((r() - 0.5) * 0.1, 0.025, (r() - 0.5) * 0.1);
  return mesh(s, toon('#e9dfcf'));
}
