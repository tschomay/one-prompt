// The sun's path. Coordinates: +x = screen right, +y = up, +z = toward the camera.
// The sun rises on the LEFT and sets on the RIGHT (so dragging left→right reads as time passing,
// like any slider), and its arc leans away from the camera, so shadows fall toward the viewer
// and sideways — never hidden behind the object that casts them.

export const SUN_PRESETS = {
  // A summer day: low and long at the ends, short at noon.
  day: { tilt: 8, thetas: [14, 26, 55, 90, 125, 154, 166] },
  // The Frost Hollow: the sun "barely bothers"; even noon is low.
  winter: { tilt: 52, thetas: [15, 40, 65, 90, 115, 140, 165] },
};

const DEG = Math.PI / 180;

/** Direction *toward* the sun for an arc angle theta (degrees). Unit vector [x, y, z]. */
export function sunDirFromTheta(theta, tilt) {
  const t = theta * DEG;
  const k = tilt * DEG;
  const x = -Math.cos(t);
  const y = Math.sin(t) * Math.cos(k);
  const z = -Math.sin(t) * Math.sin(k);
  const n = Math.hypot(x, y, z);
  return [x / n, y / n, z / n];
}

export function presetOf(level) {
  return SUN_PRESETS[level.sun || 'day'];
}

/** Direction toward the sun at a logical stop index. */
export function sunDir(level, stop) {
  const p = presetOf(level);
  return sunDirFromTheta(p.thetas[stop], p.tilt);
}

/** Continuous position (fractional stop index) → theta, for rendering between stops. */
export function thetaAt(level, s) {
  const th = presetOf(level).thetas;
  const i = Math.max(0, Math.min(th.length - 1, Math.floor(s)));
  const j = Math.min(th.length - 1, i + 1);
  const f = Math.max(0, Math.min(1, s - i));
  return th[i] + (th[j] - th[i]) * f;
}

export function sunDirAt(level, s) {
  return sunDirFromTheta(thetaAt(level, s), presetOf(level).tilt);
}

export function stopCount(level) {
  return presetOf(level).thetas.length;
}

/** Elevation in degrees at a fractional stop. */
export function elevationAt(level, s) {
  const d = sunDirAt(level, s);
  return Math.asin(d[1]) / DEG;
}
