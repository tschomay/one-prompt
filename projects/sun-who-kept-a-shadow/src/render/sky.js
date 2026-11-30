// The sky is a screen-space backdrop drawn first: gradient, a sea of clouds below the island,
// stars, the moon, and the sun itself (the player's avatar), which bloom picks up.
import * as THREE from 'three';

const FRAG = /* glsl */ `
  uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uBottom; uniform vec3 uCloud; uniform vec3 uCloudShade;
  uniform vec2 uSunUv; uniform vec3 uSunColor; uniform float uSunSize; uniform float uSunAlpha; uniform float uAngry;
  uniform vec2 uMoonUv; uniform float uMoonAmt; uniform float uEclipse; uniform float uStars;
  uniform float uTime; uniform float uAspect; uniform float uShake;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }

  void main() {
    vec2 uv = vUv;
    vec3 col = mix(uBottom, uMid, smoothstep(0.0, 0.55, uv.y));
    col = mix(col, uTop, smoothstep(0.5, 1.0, uv.y));

    // stars (fixed field, twinkling) — the same field shines inside Dot
    if (uStars > 0.01) {
      vec2 g = uv * vec2(uAspect, 1.0) * 70.0;
      vec2 id = floor(g); vec2 f = fract(g) - 0.5;
      float h = hash(id);
      float star = step(0.93, h) * smoothstep(0.08 + 0.1 * fract(h * 13.0), 0.0, length(f + (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.6));
      star *= 0.6 + 0.4 * sin(uTime * (1.0 + 3.0 * fract(h * 7.0)) + h * 40.0);
      col += vec3(0.95, 0.92, 1.0) * star * uStars * smoothstep(0.25, 0.7, uv.y);
    }

    // sun
    vec2 sp = (uv - uSunUv) * vec2(uAspect, 1.0);
    sp += vec2(sin(uTime * 61.0), cos(uTime * 47.0)) * uShake * 0.006;
    float d = length(sp) / uSunSize;
    float ang = atan(sp.y, sp.x);
    vec3 sunCol = mix(uSunColor, vec3(1.0, 0.36, 0.3), uAngry);
    float rays = 0.5 + 0.5 * sin(ang * 12.0 + uTime * 0.6) * sin(ang * 7.0 - uTime * 0.4);
    float glow = exp(-d * 0.85) * 0.55 + exp(-d * 0.25) * 0.18 * (0.75 + 0.25 * rays);
    float disc = smoothstep(1.02, 0.96, d);
    float limb = 1.0 - 0.25 * pow(clamp(d, 0.0, 1.0), 3.0);
    float sunVis = uSunAlpha * (1.0 - uEclipse * 0.985);
    col += sunCol * glow * sunVis * (1.0 - 0.7 * uEclipse);
    col = mix(col, sunCol * 3.2 * limb, disc * sunVis);
    // corona during eclipse
    float corona = exp(-abs(d - 1.0) * 6.0) * (0.6 + 0.4 * rays) + exp(-max(d - 1.0, 0.0) * 1.5) * 0.35;
    col += vec3(1.0, 0.86, 0.6) * corona * uEclipse * 2.4 * uSunAlpha;

    // moon
    if (uMoonAmt > 0.001) {
      vec2 mp = (uv - uMoonUv) * vec2(uAspect, 1.0);
      float md = length(mp) / (uSunSize * 1.02);
      float mdisc = smoothstep(1.02, 0.97, md);
      float crater = fbm(mp * 60.0 + 4.0);
      vec3 moonDay = mix(vec3(0.78, 0.82, 0.95), vec3(0.62, 0.66, 0.82), smoothstep(0.45, 0.7, crater));
      vec3 moonCol = mix(moonDay, vec3(0.035, 0.03, 0.07), uEclipse);
      col = mix(col, moonCol, mdisc * uMoonAmt);
      col += vec3(0.7, 0.75, 1.0) * exp(-md * 1.2) * 0.12 * uMoonAmt * (1.0 - uEclipse);
    }

    // sea of clouds below the island + a few wisps
    float t = uTime * 0.012;
    vec2 cp = vec2(uv.x * uAspect * 2.2 + t, uv.y * 5.0);
    float sea = fbm(cp * vec2(1.0, 1.6) + vec2(0.0, -t));
    float band = smoothstep(0.42, 0.0, uv.y + (sea - 0.5) * 0.18);
    vec3 cloudCol = mix(uCloudShade, uCloud, smoothstep(0.35, 0.8, sea));
    col = mix(col, cloudCol, band * 0.92);
    float wisp = fbm(vec2(uv.x * uAspect * 1.5 - t * 1.4, uv.y * 7.0 + 3.0));
    float wispMask = smoothstep(0.6, 0.78, wisp) * smoothstep(0.45, 0.62, uv.y) * smoothstep(0.98, 0.7, uv.y);
    col = mix(col, uCloud, wispMask * 0.35);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }
`;

export class Sky {
  constructor() {
    this.u = {
      uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uBottom: { value: new THREE.Color() },
      uCloud: { value: new THREE.Color() }, uCloudShade: { value: new THREE.Color() },
      uSunUv: { value: new THREE.Vector2(0.2, 0.8) }, uSunColor: { value: new THREE.Color(1, 0.85, 0.6) }, uSunSize: { value: 0.04 },
      uSunAlpha: { value: 1 }, uAngry: { value: 0 }, uShake: { value: 0 },
      uMoonUv: { value: new THREE.Vector2(0.5, 0.85) }, uMoonAmt: { value: 0 }, uEclipse: { value: 0 }, uStars: { value: 0 },
      uTime: { value: 0 }, uAspect: { value: 0.5 },
    };
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, depthWrite: false, depthTest: false }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1000;
  }
}

// Palette keyframes for the sky by sun height h (0 = horizon, 1 = noon), plus night and eclipse.
const C = (hex) => new THREE.Color(hex);
export const SKY_KEYS = {
  dawn: { top: C('#5b4b9a'), mid: C('#f29fa0'), bottom: C('#ffd3a3'), cloud: C('#ffe6cf'), shade: C('#c9a0c8'), sun: C('#ffb26b') },
  day: { top: C('#5aa2ef'), mid: C('#9fd3ff'), bottom: C('#dff2ff'), cloud: C('#ffffff'), shade: C('#b7c6ee'), sun: C('#fff0c9') },
  dusk: { top: C('#3f3478'), mid: C('#e98a7c'), bottom: C('#ffc28f'), cloud: C('#ffd9bd'), shade: C('#a77fb0'), sun: C('#ff9a55') },
  night: { top: C('#0b0920'), mid: C('#1b1740'), bottom: C('#2b2757'), cloud: C('#3a3670'), shade: C('#211d48'), sun: C('#ff9a55') },
  eclipse: { top: C('#07061a'), mid: C('#151032'), bottom: C('#33284f'), cloud: C('#3c3263'), shade: C('#1d1838'), sun: C('#fff0c9') },
  winter: { top: C('#7d9fd6'), mid: C('#c9ddf5'), bottom: C('#eef5ff'), cloud: C('#ffffff'), shade: C('#c3cbe8'), sun: C('#fff4dc') },
};
