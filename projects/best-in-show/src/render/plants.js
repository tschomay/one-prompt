// Appliquéd felt plants, built from primitives. Each plant is a Group whose parts show up as it
// grows: a sprout, then leaves, then the thing that makes it famous (pods, bloom, the marrow's
// stripes, the clover's flower). Geometry is shared; only materials are per colour.
import * as THREE from 'three';
import { COL } from './felt.js';

const geo = {};
function G(key, make) {
  if (!geo[key]) geo[key] = make();
  return geo[key];
}

function leafShape() {
  return G('leafShape', () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(0.5, 0.35, 1, 0);
    s.quadraticCurveTo(0.5, -0.35, 0, 0);
    return new THREE.ShapeGeometry(s, 8);
  });
}

// Each builder returns { group, parts, setStage(stage, ripe) }.
function base(mats) {
  const g = new THREE.Group();
  const sprout = new THREE.Mesh(G('sprout', () => new THREE.ConeGeometry(0.05, 0.22, 6)), mats.get(COL.sprout));
  sprout.position.y = 0.11;
  g.add(sprout);
  return { group: g, sprout };
}

function leafAt(mats, colour, x, y, z, rot, s = 0.22) {
  const m = new THREE.Mesh(leafShape(), mats.get(colour, { flat: true }));
  m.scale.set(s, s, s);
  m.position.set(x, y, z);
  m.rotation.set(-Math.PI / 2 + 0.35, 0, rot);
  m.material.side = THREE.DoubleSide;
  return m;
}

export function buildPlant(kind, mats) {
  if (kind === 'bean') return bean(mats);
  if (kind === 'marigold') return marigold(mats);
  if (kind === 'marrow') return marrow(mats);
  if (kind === 'clover') return clover(mats);
  throw new Error(`unknown plant ${kind}`);
}

function bean(mats) {
  const { group, sprout } = base(mats);
  const vine = new THREE.Group();
  // A spiral stem, rising up a little pole.
  const pts = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    pts.push(new THREE.Vector3(Math.cos(t * 7) * 0.06 * t, 0.05 + t * 0.9, Math.sin(t * 7) * 0.06 * t));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.05, 8, false), mats.get(COL.bean, { flat: true }));
  vine.add(stem);
  // A bamboo stake the vine climbs. It is part of the picture: it says "climber" at a glance.
  const stake = new THREE.Mesh(G('stake', () => new THREE.CylinderGeometry(0.035, 0.035, 1.12, 6)), mats.get('#8b6b43', { flat: true }));
  stake.position.set(0.1, 0.56, -0.05);
  stake.rotation.z = 0.04;
  vine.add(stake);
  const leaves = [];
  for (let i = 0; i < 7; i++) {
    const t = 0.16 + i * 0.12;
    const p = curve.getPoint(Math.min(t, 1));
    const l = leafAt(mats, i % 2 ? COL.leaf : COL.leafLight, p.x, p.y, p.z, i * 1.9 + 0.4, 0.34);
    leaves.push(l);
    vine.add(l);
  }
  const pods = [];
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(G('pod', () => new THREE.CapsuleGeometry(0.035, 0.13, 3, 6)), mats.get(COL.beanPod, { flat: true }));
    p.position.set(0.12 * (i - 1), 0.55 + i * 0.12, 0.1 - i * 0.05);
    p.rotation.z = 0.5 * (i - 1);
    pods.push(p);
    vine.add(p);
  }
  group.add(vine);
  return {
    group,
    parts: { sprout, vine, leaves, pods, bloom: null },
    setStage(stage, ripe) {
      sprout.visible = stage < 1;
      vine.visible = stage >= 1;
      leaves.forEach((l, i) => { l.visible = stage >= 1 + (i % 3 === 0 ? 0 : 1); });
      pods.forEach((p) => { p.visible = stage >= ripe; });
    },
  };
}

function marigold(mats) {
  const { group, sprout } = base(mats);
  const mound = new THREE.Mesh(G('mound', () => new THREE.SphereGeometry(0.3, 16, 10)), mats.get(COL.leaf, { flat: true }));
  mound.scale.set(1, 0.55, 1);
  mound.position.y = 0.12;
  group.add(mound);
  // Feathery leaves around the mound: the marigold reads as a plant before it blooms.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const l = leafAt(mats, i % 2 ? COL.leafLight : COL.leaf, Math.cos(a) * 0.2, 0.1, Math.sin(a) * 0.2, a, 0.2);
    group.add(l);
  }
  const bud = new THREE.Mesh(G('bud', () => new THREE.SphereGeometry(0.13, 12, 9)), mats.get(COL.marigold));
  bud.position.y = 0.4;
  group.add(bud);
  const bloom = new THREE.Group();
  bloom.position.y = 0.36;
  const petal = G('petal', () => new THREE.SphereGeometry(0.095, 8, 6));
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const p = new THREE.Mesh(petal, mats.get(i % 2 ? COL.marigold : '#f7b44a'));
    p.scale.set(1.1, 0.35, 0.7);
    p.position.set(Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17);
    p.rotation.y = -a;
    bloom.add(p);
  }
  const core = new THREE.Mesh(G('core', () => new THREE.SphereGeometry(0.075, 10, 8)), mats.get(COL.marigoldCore));
  core.position.y = 0.05;
  bloom.add(core);
  group.add(bloom);
  return {
    group,
    parts: { sprout, mound, bud, bloom },
    setStage(stage, ripe) {
      sprout.visible = stage < 1;
      mound.visible = stage >= 1;
      bud.visible = stage >= 1 && stage < ripe;
      bloom.visible = stage >= ripe;
    },
  };
}

function marrow(mats) {
  const { group, sprout } = base(mats);
  const body = new THREE.Group();
  const fruit = new THREE.Mesh(G('marrowBody', () => new THREE.SphereGeometry(0.34, 18, 12)), mats.get(COL.marrowBody));
  fruit.scale.set(1.25, 0.58, 0.95);
  fruit.position.y = 0.2;
  body.add(fruit);
  const cap = new THREE.Mesh(G('marrowCap', () => new THREE.SphereGeometry(0.12, 10, 8)), mats.get(COL.marrowTop));
  cap.position.set(0.3, 0.27, 0);
  body.add(cap);
  const stripes = [];
  for (let i = 0; i < 3; i++) {
    // Faint stripes that follow the fruit's curve. Thin and close in colour, so they read as markings, not hoops.
    const t = new THREE.Mesh(G('stripe', () => new THREE.TorusGeometry(0.34, 0.012, 4, 28)), mats.get(COL.marrowStripe, { flat: true }));
    t.rotation.set(Math.PI / 2, 0, 0);
    t.scale.set(1.25, 0.58, 0.95);
    t.position.set(-0.22 + i * 0.22, 0.2, 0);
    stripes.push(t);
    body.add(t);
  }
  group.add(body);
  const sprawl = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.5;
    const l = leafAt(mats, i % 2 ? COL.leaf : COL.leafLight, Math.cos(a) * 0.4, 0.04, Math.sin(a) * 0.4, a, 0.34);
    sprawl.push(l);
    group.add(l);
  }
  return {
    group,
    parts: { sprout, body, fruit, sprawl, stripes, cap },
    setStage(stage, ripe) {
      sprout.visible = stage < 1;
      body.visible = stage >= 2;
      fruit.scale.set(1.25, 0.58 * Math.min(1, 0.4 + 0.6 * stage / ripe), 0.95);
      cap.visible = stage >= ripe;
      stripes.forEach((s) => { s.visible = stage >= 2; });
      sprawl.forEach((l, i) => { l.visible = stage >= 1 + (i % 2); });
    },
  };
}

function clover(mats) {
  const { group, sprout } = base(mats);
  const leaves = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const l = new THREE.Mesh(G('cloverLeaf', () => new THREE.SphereGeometry(0.15, 10, 8)), mats.get(i ? COL.clover : COL.leafLight, { flat: true }));
    l.scale.set(1, 0.18, 1);
    l.position.set(Math.cos(a) * 0.15, 0.08, Math.sin(a) * 0.15);
    leaves.push(l);
    group.add(l);
  }
  const flowers = [];
  for (let i = 0; i < 2; i++) {
    const f = new THREE.Mesh(G('cloverFlower', () => new THREE.SphereGeometry(0.07, 10, 8)), mats.get(COL.cloverFlower, { emissive: COL.cloverFlower, emissiveIntensity: 0.12 }));
    f.position.set(i ? -0.08 : 0.08, 0.22, 0.02);
    flowers.push(f);
    group.add(f);
  }
  return {
    group,
    parts: { sprout, leaves, flowers },
    setStage(stage, ripe) {
      sprout.visible = stage < 1;
      leaves.forEach((l) => { l.visible = stage >= 1; });
      flowers.forEach((f) => { f.visible = stage >= ripe; });
    },
  };
}
