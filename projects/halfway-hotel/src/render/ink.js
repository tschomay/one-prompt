// The linocut look: one material that turns light into ink. Base colour comes from vertex
// colours (so whole static scenes merge into one mesh); moonlight + up to 9 room lamps light it;
// darkness becomes screen-space hatching in indigo ink on warm paper. No post-processing, no
// float targets; output is clamped. Every quality tier uses the same material.
import * as THREE from 'three';

export const PALETTE = {
  ink: new THREE.Color('#1b1f3b'),
  paper: new THREE.Color('#f4ead3'),
  amber: new THREE.Color('#ffb54d'),
  moon: new THREE.Color('#8fa3d9'),
  red: new THREE.Color('#c8402f'),
};

export const shared = {
  uMoonDir: { value: new THREE.Vector3(-0.45, 0.6, 0.66).normalize() },
  uLampPos: { value: Array.from({ length: 9 }, () => new THREE.Vector3()) },
  uLampOn: { value: new Array(9).fill(1) },
  uLampColor: { value: PALETTE.amber.clone() },
  uInk: { value: PALETTE.ink.clone() },
  uPaper: { value: PALETTE.paper.clone() },
  uHatch: { value: 6.0 }, // hatch spacing in device pixels
  uTime: { value: 0 },
  uNight: { value: 1.0 },
};

const vert = /* glsl */ `
  attribute vec3 color;
  varying vec3 vColor;
  varying vec3 vN;
  varying vec3 vW;
  uniform float uOutline;
  void main() {
    vColor = color;
    vec3 p = position + normal * uOutline;
    vec4 w = modelMatrix * vec4(p, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const frag = /* glsl */ `
  precision highp float;
  varying vec3 vColor;
  varying vec3 vN;
  varying vec3 vW;
  uniform vec3 uMoonDir;
  uniform vec3 uLampPos[9];
  uniform float uLampOn[9];
  uniform vec3 uLampColor;
  uniform vec3 uInk;
  uniform vec3 uPaper;
  uniform float uHatch;
  uniform float uEmissive;
  uniform float uTint;
  uniform vec3 uTintColor;
  uniform float uNight;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  // anti-aliased line pattern: 1 on the line, 0 off it
  float lines(float coord, float width) {
    float f = abs(fract(coord) - 0.5);
    float w = fwidth(coord) * 0.75 + 1e-4;
    return (1.0 - smoothstep(width - w, width + w, 0.5 - f)) * smoothstep(0.0, 0.03, width);
  }
  void main() {
    vec3 N = normalize(vN);
    if (!gl_FrontFacing) N = -N;
    float moon = max(dot(N, uMoonDir), 0.0);
    float up = max(N.y, 0.0);
    float light = 0.2 + 0.5 * moon * uNight + 0.18 * up + (1.0 - uNight) * 0.6;
    vec3 warm = vec3(0.0);
    float lampSum = 0.0;
    for (int i = 0; i < 9; i++) {
      vec3 d = uLampPos[i] - vW;
      float d2 = max(dot(d, d), 1e-3);
      float facing = max(dot(N, d * inversesqrt(d2)) * 0.6 + 0.4, 0.0);
      float a = uLampOn[i] * facing / (1.0 + d2 * 0.55);
      lampSum += a;
    }
    // rooms with their lamp off (power cuts) read clearly dark: dim anything inside that room's box
    float darkRoom = 0.0;
    for (int i = 0; i < 9; i++) {
      vec3 q = vW - uLampPos[i];
      float inside = step(abs(q.x), 1.45) * step(-1.8, q.y) * step(q.y, 0.7) * step(q.z, 0.75);
      darkRoom = max(darkRoom, (1.0 - uLampOn[i]) * inside);
    }
    lampSum = min(lampSum, 1.6) * (1.0 - 0.85 * darkRoom);
    light = light * (1.0 - 0.45 * darkRoom) + lampSum * 0.95;
    float warmth = clamp(lampSum * 1.1, 0.0, 1.0);
    vec3 tint = mix(vec3(0.62, 0.68, 0.92), uLampColor * 1.05, warmth);
    vec3 base = mix(vColor, uTintColor, uTint) * tint * (0.55 + 0.75 * min(light, 1.25));
    base = mix(base, vColor * 1.1 + 0.15, uEmissive);
    // ink hatching from darkness, in screen space
    float L = clamp(light, 0.0, 1.2) + uEmissive;
    vec2 fc = gl_FragCoord.xy / uHatch;
    float h1 = lines(fc.x + fc.y, mix(0.0, 0.34, smoothstep(0.7, 0.22, L)));
    float h2 = lines(fc.x - fc.y, mix(0.0, 0.30, smoothstep(0.42, 0.1, L)));
    float h3 = lines(fc.y * 0.5, mix(0.0, 0.26, smoothstep(0.2, 0.03, L)));
    float ink = max(max(h1, h2), h3) * (1.0 - uEmissive);
    // paper grain lifts the highlights
    float grain = hash(floor(gl_FragCoord.xy * 0.5)) * 0.06;
    vec3 col = mix(base, uPaper, smoothstep(1.05, 1.5, L) * 0.35) + grain * (1.0 - ink);
    col = mix(col, uInk, ink * 0.88);
    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

const outlineFrag = /* glsl */ `
  precision mediump float;
  uniform vec3 uInk;
  void main() { gl_FragColor = vec4(uInk, 1.0); }
`;

export function inkMaterial(opts = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    uniforms: {
      ...shared,
      uOutline: { value: 0 },
      uEmissive: { value: opts.emissive || 0 },
      uTint: { value: 0 },
      uTintColor: { value: new THREE.Color('#ffffff') },
    },
    side: opts.side ?? THREE.FrontSide,
  });
}

export function outlineMaterial(width = 0.03) {
  return new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: outlineFrag,
    uniforms: { uInk: shared.uInk, uOutline: { value: width } },
    side: THREE.BackSide,
  });
}

// A mesh plus its carved outline (inverted hull).
export function inked(geo, { outline = 0.03, emissive = 0, mat } = {}) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(geo, mat || inkMaterial({ emissive }));
  g.add(m);
  if (outline > 0) {
    const o = new THREE.Mesh(geo, outlineMaterial(outline));
    o.renderOrder = -1;
    g.add(o);
  }
  g.userData.mesh = m;
  return g;
}

// Emissive glow (windows, fire, lamp bulbs): plain, unlit, clamped colours.
export function glowMaterial(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
}
