// Ray tests against the three caster primitives. All coordinates in tile units.
// A ray is o + t·d with t > EPS; d points toward the sun (d[1] > 0).

const EPS = 1e-5;

export function rayHitsBox(o, d, b) {
  let tmin = EPS;
  let tmax = Infinity;
  const lo = [b.x0, b.y0, b.z0];
  const hi = [b.x1, b.y1, b.z1];
  for (let a = 0; a < 3; a++) {
    if (Math.abs(d[a]) < 1e-12) {
      if (o[a] < lo[a] || o[a] > hi[a]) return false;
      continue;
    }
    let t1 = (lo[a] - o[a]) / d[a];
    let t2 = (hi[a] - o[a]) / d[a];
    if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return false;
  }
  return true;
}

export function rayHitsCylinder(o, d, c) {
  // vertical cylinder, axis (cx, cz), radius r, from y0 to y1
  const ox = o[0] - c.cx;
  const oz = o[2] - c.cz;
  let ty0 = -Infinity;
  let ty1 = Infinity;
  if (Math.abs(d[1]) > 1e-12) {
    ty0 = (c.y0 - o[1]) / d[1];
    ty1 = (c.y1 - o[1]) / d[1];
    if (ty0 > ty1) { const s = ty0; ty0 = ty1; ty1 = s; }
  } else if (o[1] < c.y0 || o[1] > c.y1) return false;
  const a = d[0] * d[0] + d[2] * d[2];
  let t1, t2;
  if (a < 1e-12) {
    if (ox * ox + oz * oz > c.r * c.r) return false;
    t1 = -Infinity; t2 = Infinity;
  } else {
    const b = 2 * (ox * d[0] + oz * d[2]);
    const cc = ox * ox + oz * oz - c.r * c.r;
    const disc = b * b - 4 * a * cc;
    if (disc < 0) return false;
    const s = Math.sqrt(disc);
    t1 = (-b - s) / (2 * a);
    t2 = (-b + s) / (2 * a);
  }
  const lo = Math.max(t1, ty0, EPS);
  const hi = Math.min(t2, ty1);
  return lo <= hi;
}

export function rayHitsEllipsoid(o, d, e) {
  const ox = (o[0] - e.cx) / e.rx;
  const oy = (o[1] - e.cy) / e.ry;
  const oz = (o[2] - e.cz) / e.rz;
  const dx = d[0] / e.rx;
  const dy = d[1] / e.ry;
  const dz = d[2] / e.rz;
  const a = dx * dx + dy * dy + dz * dz;
  const b = 2 * (ox * dx + oy * dy + oz * dz);
  const c = ox * ox + oy * oy + oz * oz - 1;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return false;
  const s = Math.sqrt(disc);
  const t2 = (-b + s) / (2 * a);
  return t2 > EPS;
}

export function rayHits(o, d, shape) {
  switch (shape.type) {
    case 'box': return rayHitsBox(o, d, shape);
    case 'cyl': return rayHitsCylinder(o, d, shape);
    case 'ell': return rayHitsEllipsoid(o, d, shape);
    default: throw new Error('unknown shape ' + shape.type);
  }
}

export function rayBlocked(o, d, shapes) {
  for (let i = 0; i < shapes.length; i++) if (rayHits(o, d, shapes[i])) return true;
  return false;
}
