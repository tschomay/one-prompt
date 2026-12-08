import * as THREE from 'three';

// Matte, fingerprinted clay (docs/adr/0002-claymation-look.md). A procedural whorl field bumps the
// normal per pixel, using the screen-space bump method, so the clay needs no textures or UVs. Every
// output is clamped to 0..1, and nothing renders to a float target.

const WHORL = /* glsl */ `
float clayHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float clayNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = clayHash(i);
  float b = clayHash(i + vec2(1.0, 0.0));
  float c = clayHash(i + vec2(0.0, 1.0));
  float d = clayHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float clayWhorl(vec2 p) {
  vec2 q = p + 0.4 * vec2(clayNoise(p * 1.3), clayNoise(p * 1.3 + 7.7));
  return 0.5 + 0.5 * sin(length(q) * 18.0 + 2.5 * clayNoise(p * 4.0));
}
`;

const cache = new Map();

// A shared clay material for a colour and settings. Use makeClay when one object needs its own glow.
export function clayMaterial(color, opts = {}) {
  const key = `${color}|${opts.roughness ?? 0.92}|${opts.bump ?? 0.1}|${opts.emissive ?? ''}|${opts.emissiveIntensity ?? 0}`;
  if (!cache.has(key)) cache.set(key, makeClay(color, opts));
  return cache.get(key);
}

// A clay material that belongs to one object, so its emissive can change on its own.
export function makeClay(color, { roughness = 0.92, bump = 0.1, emissive = null, emissiveIntensity = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0,
    emissive: emissive ?? '#000000',
    emissiveIntensity,
  });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uBump = { value: bump };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vClayObj;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
#ifdef USE_INSTANCING
  vClayObj = position + instanceMatrix[3].xyz;
#else
  vClayObj = position;
#endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vClayObj;\nuniform float uBump;\n${WHORL}`)
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
  {
    float clayH = clayWhorl(vClayObj.xz * 2.4 + vClayObj.y * 0.7);
    vec3 clayPx = dFdx(-vViewPosition);
    vec3 clayPy = dFdy(-vViewPosition);
    vec3 clayTx = normalize(clayPx);
    vec3 clayTy = normalize(clayPy);
    vec3 clayR1 = cross(clayTy, normal);
    vec3 clayR2 = cross(normal, clayTx);
    float clayDet = dot(clayTx, clayR1);
    vec3 clayGrad = sign(clayDet) * (dFdx(clayH) * uBump * clayR1 + dFdy(clayH) * uBump * clayR2);
    normal = normalize(abs(clayDet) * normal - clayGrad);
  }`,
      )
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor = clamp(gl_FragColor, 0.0, 1.0);');
  };
  m.customProgramCacheKey = () => 'leather-hard-clay-whorl-1';
  return m;
}

// Glossy celadon glaze, for pools and wet tiles. Still clamped, still no float targets.
export function glazeMaterial(color = '#6fb3a2', opacity = 1) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.22,
    metalness: 0,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity >= 1,
  });
}
