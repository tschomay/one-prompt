// Goal objects and story places, built from primitives. Each prop is centred on its cell, standing on
// the terrace floor (y = 0 in the returned group). Every goal object looks like what the story calls it.
import * as THREE from 'three';
import { glaze, bisque, brass } from './materials.js';
import { azulejo, PAL } from './textures.js';
import { Z_BACK, Z_FRONT } from './layout.js';

const cyl = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
function mesh(geo, mat, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}
function sign(text, w = 0.9) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 72;
  const g = c.getContext('2d');
  g.fillStyle = '#f7f3ea';
  g.fillRect(0, 0, 256, 72);
  g.strokeStyle = PAL.cobalt;
  g.lineWidth = 6;
  g.strokeRect(5, 5, 246, 62);
  g.fillStyle = PAL.cobaltDeep;
  g.font = 'bold 34px Georgia, "Iowan Old Style", serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 38);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return mesh(new THREE.PlaneGeometry(w, w * 0.28), glaze('#ffffff', { map: t, gloss: 0.6 }), 0, 0, 0, false);
}

function boat(name, hull = '#f4f1ea') {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.9, 0.25);
  shape.quadraticCurveTo(-0.85, -0.25, -0.3, -0.3);
  shape.lineTo(0.5, -0.3);
  shape.quadraticCurveTo(1.0, -0.2, 1.05, 0.3);
  shape.lineTo(-0.9, 0.25);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.6, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
  geo.translate(0, 0, -0.3);
  const body = mesh(geo, glaze(hull));
  g.add(body);
  const stripe = mesh(new THREE.BoxGeometry(1.9, 0.07, 0.66), glaze(PAL.cobalt), 0.07, 0.16, 0);
  g.add(stripe);
  const mast = mesh(cyl(0.03, 0.04, 1.5, 8), bisque('#b98d5f'), 0.1, 0.95, 0);
  g.add(mast);
  const sail = new THREE.Shape();
  sail.moveTo(0, 0); sail.lineTo(0, 1.1); sail.lineTo(0.65, 0.1); sail.lineTo(0, 0);
  const sailM = mesh(new THREE.ShapeGeometry(sail), glaze('#f8f1e2', { side: THREE.DoubleSide, gloss: 0.3 }), 0.14, 0.38, 0);
  g.add(sailM);
  if (name) { const s = sign(name, 0.8); s.position.set(0.05, 0.02, 0.36); g.add(s); }
  return g;
}

export function makeProp(kind, ctx) {
  const g = new THREE.Group();
  const P = ctx.prop;
  switch (kind) {
    case 'ledger': {
      const wood = bisque('#9c6e43');
      g.add(mesh(cyl(0.04, 0.06, 0.62, 10), wood, 0, 0.31, -0.15));
      g.add(mesh(new THREE.BoxGeometry(0.34, 0.04, 0.24), wood, 0, 0.02, -0.15));
      const desk = new THREE.Group();
      desk.position.set(0, 0.68, -0.12);
      desk.rotation.x = 0.75;
      desk.add(mesh(new THREE.BoxGeometry(0.64, 0.05, 0.44), wood));
      const book = new THREE.Group();
      book.position.y = 0.05;
      desk.add(book);
      book.add(mesh(new THREE.BoxGeometry(0.62, 0.035, 0.42), glaze(PAL.cobalt)));
      for (const sd of [-1, 1]) {
        const page = mesh(new THREE.BoxGeometry(0.29, 0.04, 0.38), glaze('#fbf7ee', { gloss: 0.25 }), sd * 0.152, 0.03, 0);
        page.rotation.z = sd * -0.1;
        book.add(page);
        for (let k = 0; k < 4; k++) book.add(mesh(new THREE.BoxGeometry(0.2, 0.002, 0.012), glaze(PAL.cobaltSoft, { gloss: 0 }), sd * 0.15, 0.053 + (sd < 0 ? 0.01 : 0.01), -0.12 + k * 0.08));
      }
      g.add(desk);
      const s = sign('LEDGER', 0.62);
      s.position.set(0, 1.3, -0.35);
      g.add(s);
      break;
    }
    case 'chute': {
      const pipe = mesh(cyl(0.2, 0.2, 1.3, 20), brass(), 0, 0.85, Z_BACK + 0.25);
      g.add(pipe);
      const mouth = mesh(cyl(0.32, 0.2, 0.3, 20), brass(), 0, 0.42, Z_BACK + 0.25);
      g.add(mouth);
      const flap = mesh(new THREE.BoxGeometry(0.36, 0.26, 0.04), glaze(PAL.cobalt), 0, 0.75, Z_BACK + 0.46);
      flap.geometry.translate(0, -0.13, 0);
      flap.position.y += 0.13;
      g.add(flap);
      g.userData.celebrate = (t) => { flap.rotation.x = Math.sin(Math.min(1, t) * Math.PI) * 1.2; };
      const s = sign('POST', 0.6);
      s.position.set(0, 1.25, Z_BACK + 0.47);
      g.add(s);
      break;
    }
    case 'gate': {
      const iron = glaze('#26324f', { gloss: 0.8 });
      for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.12, 1.2, 0.12), glaze('#f4efe6'), s * 0.42, 0.6, -0.2));
      for (let k = -3; k <= 3; k++) g.add(mesh(cyl(0.015, 0.015, 0.95, 6), iron, k * 0.1, 0.5, -0.2));
      const arch = mesh(new THREE.TorusGeometry(0.4, 0.035, 8, 24, Math.PI), iron, 0, 1.0, -0.2);
      g.add(arch);
      // the gate leaf (bars + rails) swings open on success
      const leaf = new THREE.Group();
      leaf.position.set(-0.36, 0, -0.2);
      for (const ch of [...g.children]) if (ch.geometry && ch.geometry.type === 'CylinderGeometry') { g.remove(ch); ch.position.x += 0.36; ch.position.z = 0; leaf.add(ch); }
      leaf.add(mesh(new THREE.BoxGeometry(0.72, 0.04, 0.04), iron, 0.36, 0.12, 0));
      leaf.add(mesh(new THREE.BoxGeometry(0.72, 0.04, 0.04), iron, 0.36, 0.9, 0));
      g.add(leaf);
      g.userData.celebrate = (t) => { leaf.rotation.y = -Math.min(1, t * 1.5) * 1.9; };
      if (P && P.label) { const s = sign(P.label, 0.75); s.position.set(0, 1.55, -0.2); g.add(s); }
      break;
    }
    case 'stairs': {
      const stone = bisque('#e4d8c3');
      const tile = glaze('#ffffff', { map: azulejo('wave') });
      for (let k = 0; k < 5; k++) {
        g.add(mesh(new THREE.BoxGeometry(0.22, 0.14, 1.0), stone, -0.3 + k * 0.17, 0.62 - k * 0.14 - 0.07 + 0.0, -0.05));
        g.add(mesh(new THREE.BoxGeometry(0.22, 0.02, 0.02), tile, -0.3 + k * 0.17, 0.62 - k * 0.14 + 0.005, 0.46));
      }
      g.add(mesh(new THREE.BoxGeometry(0.05, 0.9, 0.05), brass(), -0.42, 0.95, 0.4));
      if (P && P.label) { const s = sign(P.label, 0.85); s.position.set(0, 1.45, -0.3); g.add(s); }
      break;
    }
    case 'bench': {
      const tile = glaze('#ffffff', { map: azulejo('wave') });
      g.add(mesh(new THREE.BoxGeometry(0.9, 0.3, 0.42), tile, 0, 0.15, -0.2));
      g.add(mesh(new THREE.BoxGeometry(0.9, 0.5, 0.1), tile, 0, 0.45, -0.38));
      g.add(mesh(new THREE.BoxGeometry(0.96, 0.05, 0.46), glaze(PAL.cobalt), 0, 0.32, -0.2));
      break;
    }
    case 'fishing_boat': case 'keel': {
      const b = boat(kind === 'keel' ? 'EVEN KEEL' : null, kind === 'keel' ? '#e8eef8' : '#f4f1ea');
      b.position.set(P && P.x === 0 ? -0.9 : 0.9, -0.6, 1.0);
      if (P && P.x === 0) b.scale.x = -1;
      g.add(b);
      const by = b.position.y;
      g.userData.idle = (t) => { b.position.y = by + Math.sin(t * 1.3) * 0.04; b.rotation.z = Math.sin(t * 0.9) * 0.03; };
      g.userData.celebrate = (t) => { b.position.y = by + Math.sin(t * 9) * 0.08 * Math.max(0, 1 - t); };
      // mooring post and a little gangplank to the cell
      g.add(mesh(cyl(0.07, 0.08, 0.6, 10), bisque('#8f6b48'), 0, 0.2, 0.42));
      break;
    }
    case 'pump': {
      const iron = glaze('#2f3d5c', { gloss: 0.9 });
      g.add(mesh(cyl(0.1, 0.13, 0.9, 12), iron, 0, 0.45, -0.25));
      const spout = mesh(cyl(0.035, 0.035, 0.35, 8), iron, 0.15, 0.7, -0.25);
      spout.rotation.z = Math.PI / 2;
      g.add(spout);
      const handle = mesh(new THREE.BoxGeometry(0.5, 0.04, 0.04), iron, -0.2, 0.98, -0.25);
      handle.rotation.z = 0.4;
      g.add(handle);
      g.add(mesh(cyl(0.22, 0.2, 0.12, 16), glaze(PAL.cobalt), 0.25, 0.06, -0.25));
      g.userData.celebrate = (t) => { handle.rotation.z = 0.4 + Math.sin(t * 14) * 0.3 * Math.max(0, 1 - t / 1.5); };
      break;
    }
    case 'washing': {
      const post = bisque('#b88a5a');
      g.add(mesh(new THREE.BoxGeometry(0.06, 1.4, 0.06), post, -0.45, 0.7, -0.3));
      g.add(mesh(new THREE.BoxGeometry(0.06, 1.4, 0.06), post, 0.45, 0.7, -0.3));
      g.add(mesh(new THREE.BoxGeometry(0.95, 0.015, 0.015), post, 0, 1.33, -0.3));
      const cols = ['#ffffff', '#cfe0f5', '#f3d9cf'];
      for (let k = 0; k < 3; k++) {
        const sheet = mesh(new THREE.PlaneGeometry(0.26, 0.42, 1, 4), glaze(cols[k], { side: THREE.DoubleSide, gloss: 0.15, map: k === 1 ? azulejo('quatrefoil') : null }), -0.3 + k * 0.3, 1.1, -0.28);
        sheet.userData.flutter = k;
        g.add(sheet);
      }
      g.userData.idle = (t) => { g.children.forEach((c) => { if (c.userData.flutter !== undefined) c.rotation.x = Math.sin(t * 2.2 + c.userData.flutter) * 0.18; }); };
      break;
    }
    case 'office': {
      const od = new THREE.Group();
      od.position.set(-0.31, 0, Z_BACK + 0.06);
      od.add(mesh(new THREE.BoxGeometry(0.62, 1.05, 0.06), glaze('#2a4f8f', { gloss: 0.8 }), 0.31, 0.53, 0));
      g.add(mesh(new THREE.BoxGeometry(0.64, 1.07, 0.02), bisque('#1b2440'), 0, 0.53, Z_BACK + 0.02));
      g.add(od);
      g.userData.celebrate = (t) => { od.rotation.y = -Math.min(1, t * 1.4) * 1.3; };
      g.add(mesh(new THREE.TorusGeometry(0.31, 0.05, 8, 20, Math.PI), glaze('#f4efe6'), 0, 1.05, Z_BACK + 0.07));
      g.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), brass(), 0.2, 0.52, Z_BACK + 0.12));
      const s = sign('CISTERN OFFICE', 0.9);
      s.position.set(0, 1.5, Z_BACK + 0.08);
      g.add(s);
      break;
    }
    case 'hatch': {
      g.add(mesh(new THREE.BoxGeometry(0.8, 0.6, 0.05), bisque('#3a2a1e'), 0, 0.85, Z_BACK + 0.05));
      g.add(mesh(new THREE.BoxGeometry(0.9, 0.08, 0.3), glaze('#f4efe6'), 0, 0.53, Z_BACK + 0.15));
      for (let k = 0; k < 5; k++) {
        const stripe = mesh(new THREE.BoxGeometry(0.19, 0.04, 0.45), glaze(k % 2 ? '#ffffff' : '#e46d6d', { gloss: 0.3 }), -0.38 + k * 0.19, 1.24 - 0.0, Z_BACK + 0.25);
        stripe.rotation.x = 0.45;
        g.add(stripe);
      }
      for (let k = 0; k < 3; k++) g.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), bisque('#d9a35e'), -0.2 + k * 0.2, 0.62, Z_BACK + 0.22));
      const s = sign('BAKERY', 0.7);
      s.position.set(0, 1.5, Z_BACK + 0.1);
      g.add(s);
      break;
    }
    case 'terrace': {
      for (const dx of [-0.3, 0.3]) {
        g.add(mesh(cyl(0.16, 0.12, 0.28, 12), bisque(PAL.terracotta), dx, 0.14, -0.25));
        g.add(mesh(cyl(0.025, 0.03, 0.4, 6), bisque('#7a5a3a'), dx, 0.45, -0.25));
        const crown = mesh(new THREE.SphereGeometry(0.26, 14, 10), glaze(PAL.leaf, { gloss: 0.5 }), dx, 0.78, -0.25);
        g.add(crown);
        for (let k = 0; k < 5; k++) g.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), glaze(PAL.lemon), dx + Math.cos(k * 1.3) * 0.2, 0.75 + Math.sin(k * 2.1) * 0.15, -0.05));
      }
      break;
    }
    case 'door': {
      const leafD = new THREE.Group();
      leafD.position.set(-0.3, 0, Z_BACK + 0.06);
      leafD.add(mesh(new THREE.BoxGeometry(0.6, 1.1, 0.06), glaze('#2f63b8', { gloss: 0.9 }), 0.3, 0.55, 0));
      g.add(mesh(new THREE.BoxGeometry(0.62, 1.12, 0.02), bisque('#1b2440'), 0, 0.55, Z_BACK + 0.02));
      g.add(leafD);
      g.userData.celebrate = (t) => { leafD.rotation.y = -Math.min(1, t * 1.4) * 1.4; };
      g.add(mesh(new THREE.TorusGeometry(0.16, 0.05, 8, 20), glaze(PAL.leaf, { gloss: 0.4 }), 0, 0.8, Z_BACK + 0.12));
      for (let k = 0; k < 6; k++) g.add(mesh(new THREE.SphereGeometry(0.035, 6, 5), glaze(PAL.lemon), Math.cos(k) * 0.16, 0.8 + Math.sin(k) * 0.16, Z_BACK + 0.15));
      g.add(mesh(new THREE.SphereGeometry(0.03, 8, 6), brass(), 0.2, 0.5, Z_BACK + 0.12));
      break;
    }
    case 'square': {
      const tile = glaze('#ffffff', { map: azulejo('star') });
      g.add(mesh(cyl(0.38, 0.42, 0.25, 20), tile, 0, 0.12, -0.2));
      g.add(mesh(cyl(0.05, 0.07, 0.6, 10), glaze('#f4efe6'), 0, 0.5, -0.2));
      g.add(mesh(new THREE.SphereGeometry(0.12, 12, 10), glaze(PAL.cobalt), 0, 0.85, -0.2));
      const s = sign('MIDDLE SQUARE', 0.95);
      s.position.set(0, 1.35, -0.4);
      g.add(s);
      break;
    }
    default: {
      const s = sign((P && (P.label || P.name)) || kind, 0.8);
      s.position.set(0, 0.9, -0.3);
      g.add(mesh(new THREE.BoxGeometry(0.05, 0.8, 0.05), bisque('#a77a4c'), 0, 0.4, -0.32));
      g.add(s);
    }
  }
  return g;
}
