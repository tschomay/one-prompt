// One glaze shader carries the art direction on every quality tier (ADR 0001):
// Lambert diffuse (so real shadows still work) + an additive "studio window" highlight looked up from
// a painted matcap by the view-space normal + a fresnel glaze rim + a gentle in-material grade.
// The output is clamped (no NaN/Inf can leave a fragment).
import * as THREE from 'three';
import { glazeMatcap, brassMatcap } from './textures.js';

export const shared = {
  uGrade: { value: 1 }, // 0..1 how strong the in-material grade is (reduced on Low? kept at 1)
  uTime: { value: 0 },
  uDim: { value: 0 }, // dims the world behind dialogue (0..0.5)
};

const cache = new Map();

function inject(mat, { gloss = 1, rim = 0.35, rimColor = new THREE.Color('#cfe0ff'), matcap = glazeMatcap(), metal = false }) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uMatcap = { value: matcap };
    sh.uniforms.uGloss = { value: gloss };
    sh.uniforms.uRim = { value: rim };
    sh.uniforms.uRimColor = { value: rimColor };
    sh.uniforms.uGrade = shared.uGrade;
    sh.uniforms.uDim = shared.uDim;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uMatcap; uniform float uGloss; uniform float uRim; uniform vec3 uRimColor; uniform float uGrade; uniform float uDim;`)
      .replace('#include <opaque_fragment>', `
{
  vec3 nV = normal;
  float nl = length(nV);
  nV = nl > 1e-4 ? nV / nl : vec3(0.0, 0.0, 1.0);
  vec3 vd = length(vViewPosition) > 1e-4 ? normalize(vViewPosition) : vec3(0.0, 0.0, 1.0);
  vec2 muv = nV.xy * 0.48 + 0.5;
  vec3 mc = texture2D(uMatcap, muv).rgb;
  float fres = 1.0 - clamp(dot(nV, vd), 0.0, 1.0);
  fres = fres * fres * fres;
  ${metal ? 'outgoingLight = outgoingLight * 0.35 + mc * (0.75 + 0.5 * diffuseColor.rgb);' : 'outgoingLight += mc * uGloss;'}
  outgoingLight += uRimColor * fres * uRim;
  // gentle grade: lift shadows toward cobalt, warm the highlights a touch
  float lum = dot(outgoingLight, vec3(0.299, 0.587, 0.114));
  outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.93, 0.97, 1.08) + vec3(0.0, 0.01, 0.035), uGrade * (1.0 - smoothstep(0.15, 0.7, lum)));
  outgoingLight = mix(outgoingLight, outgoingLight * vec3(1.03, 1.0, 0.96), uGrade * smoothstep(0.6, 1.0, lum));
  outgoingLight *= 1.0 - uDim;
  outgoingLight = clamp(outgoingLight, 0.0, 4.0);
}
#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `glaze-${gloss}-${rim}-${metal}`;
  return mat;
}

// Glazed porcelain. color: hex, map: painted texture (optional).
export function glaze(color = '#f6f3ec', { map = null, gloss = 1, rim = 0.35, vertexColors = false, side = THREE.FrontSide, transparent = false, opacity = 1 } = {}) {
  const key = `g-${color}-${map ? map.uuid : ''}-${gloss}-${rim}-${vertexColors}-${side}-${transparent}-${opacity}`;
  if (cache.has(key)) return cache.get(key);
  const m = inject(new THREE.MeshLambertMaterial({ color, map, vertexColors, side, transparent, opacity }), { gloss, rim });
  cache.set(key, m);
  return m;
}

// Unglazed: terracotta, limestone, wood. Barely any highlight.
export function bisque(color = '#c9694b', { map = null, vertexColors = false } = {}) {
  const key = `b-${color}-${map ? map.uuid : ''}-${vertexColors}`;
  if (cache.has(key)) return cache.get(key);
  const m = inject(new THREE.MeshLambertMaterial({ color, map, vertexColors }), { gloss: 0.12, rim: 0.12, rimColor: new THREE.Color('#fff1dc') });
  cache.set(key, m);
  return m;
}

export function brass(color = '#d8b25a') {
  const key = `m-${color}`;
  if (cache.has(key)) return cache.get(key);
  const m = inject(new THREE.MeshLambertMaterial({ color }), { gloss: 1, rim: 0.25, rimColor: new THREE.Color('#ffe6a8'), matcap: brassMatcap(), metal: true });
  cache.set(key, m);
  return m;
}

// Unlit helpers for overlays (glows, highlights) — additive, depth-tested but not depth-writing.
export function glowMaterial(color = '#ffffff', map = null, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
}
